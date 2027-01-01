import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { logAudit } from "@/lib/audit";
import { buildAdmissionAlertText, dispatchWhatsAppNotification } from "@/lib/whatsapp";

const MAX_MEDIA_URL_LEN = 5_000_000; // supports Vercel base64 data URLs up to ~3 MB files

const admissionSchema = z.object({
  studentName: z.string().trim().min(2, "Student full name is required.").max(120),
  fatherName: z.string().trim().min(2, "Father's name is required.").max(120),
  dateOfBirth: z.string().max(30).optional().nullable(),
  age: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.coerce.number().int().min(3).max(95).nullable().optional()
  ),
  gender: z.enum(["Male", "Female"]).optional().default("Male"),
  phone: z.string().trim().min(6, "Valid contact number is required.").max(40),
  whatsappNumber: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v === null ? undefined : v),
    z.string().min(6, "Valid WhatsApp number is required.").max(40).optional()
  ),
  email: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || undefined : v === null ? undefined : v),
    z.string().email("Please enter a valid email address.").max(160).optional()
  ),
  address: z.string().max(400).optional().nullable(),
  previousEducation: z.string().max(300).optional().nullable(),
  courseId: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.coerce.number().int().positive().nullable().optional()
  ),
  courseName: z.string().trim().min(2, "Please enter the course name.").max(160).optional().nullable(),
  department: z.string().max(120).optional().nullable(),
  guardianInfo: z.string().max(300).optional().nullable(),
  photoUrl: z.string().max(MAX_MEDIA_URL_LEN, "Uploaded photo is too large.").optional().nullable(),
  documentsUrl: z.string().max(MAX_MEDIA_URL_LEN, "Uploaded document is too large.").optional().nullable(),
  preferredTime: z.string().max(80).optional().nullable(),
  preferredLang: z.enum(["en", "ur", "ar"]).optional().default("en"),
  country: z.string().max(80).optional().nullable(),
  notes: z.string().max(1200).optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = admissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please fill in all required fields accurately." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = await getDb();
    let matchedCourse: { id: number; title_en: string; department: string } | undefined;

    if (d.courseId) {
      matchedCourse = (await db
        .prepare("SELECT id, title_en, department FROM courses WHERE id = ? AND is_active = 1 AND status = 'published'")
        .get(d.courseId)) as { id: number; title_en: string; department: string } | undefined;
    }

    const typedCourseName = d.courseName?.trim() || "";
    if (!typedCourseName && !matchedCourse) {
      return NextResponse.json({ error: "Please enter the course you want to apply for." }, { status: 400 });
    }

    if (!matchedCourse && typedCourseName) {
      matchedCourse = (await db
        .prepare(
          "SELECT id, title_en, department FROM courses WHERE (LOWER(title_en) = LOWER(?) OR title_ur = ? OR title_ar = ?) AND is_active = 1 AND status = 'published' LIMIT 1"
        )
        .get(typedCourseName, typedCourseName, typedCourseName)) as
        | { id: number; title_en: string; department: string }
        | undefined;
    }

    const finalCourseName = typedCourseName || matchedCourse?.title_en || "";
    const year = new Date().getUTCFullYear();
    const maxRow = (await db
      .prepare("SELECT COALESCE(MAX(id), 0) as maxId FROM admissions")
      .get()) as { maxId: number };
    let seq = (maxRow?.maxId || 0) + 1001;
    let appNo = `ADM-${year}-${String(seq).padStart(4, "0")}`;
    while (await db.prepare("SELECT id FROM admissions WHERE application_no = ?").get(appNo)) {
      seq += 1;
      appNo = `ADM-${year}-${String(seq).padStart(4, "0")}`;
    }
    const deptName = d.department?.trim() || matchedCourse?.department || "Quran Studies";
    const submissionDate = new Date().toISOString().slice(0, 10);

    const res = await db
      .prepare(
        `INSERT INTO admissions (
          application_no, student_name, father_name, date_of_birth, age, gender, parent_name,
          email, phone, whatsapp_number, address, previous_education, country,
          course_id, desired_course, department, guardian_info, photo_url, documents_url,
          preferred_time, preferred_lang, notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_REVIEW')`
      )
      .run(
        appNo,
        d.studentName.trim(),
        d.fatherName.trim(),
        d.dateOfBirth?.trim() || null,
        d.age ?? null,
        d.gender,
        d.fatherName.trim(),
        d.email?.trim() || null,
        d.phone.trim(),
        d.whatsappNumber?.trim() || d.phone.trim(),
        d.address?.trim() || null,
        d.previousEducation?.trim() || null,
        d.country?.trim() || null,
        matchedCourse?.id ?? null,
        finalCourseName,
        deptName,
        d.guardianInfo?.trim() || null,
        d.photoUrl?.trim() || null,
        d.documentsUrl?.trim() || null,
        d.preferredTime?.trim() || null,
        d.preferredLang,
        d.notes?.trim() || null
      );

    const admissionId = Number(res.lastInsertRowid);

    await db.prepare(
      "INSERT INTO admission_history (admission_id, actor_id, actor_email, status, notes) VALUES (?, NULL, ?, 'PENDING_REVIEW', ?)"
    ).run(admissionId, d.email?.trim() || d.phone.trim(), "Online admission application submitted.");

    await logAudit(
      null,
      "ADMISSION_SUBMITTED",
      "admission",
      appNo,
      `Admission application ${appNo} submitted for ${d.studentName} (${finalCourseName}).`
    );

    // Trigger WhatsApp Business Cloud API notification to Admin (honest status logged!)
    const alertText = buildAdmissionAlertText({
      applicationId: appNo,
      studentName: d.studentName.trim(),
      fatherName: d.fatherName.trim(),
      phoneNumber: d.phone.trim(),
      courseName: finalCourseName,
      departmentName: deptName,
      submissionDate,
    });

    const waAdminResult = await dispatchWhatsAppNotification({
      dedupeKey: `admission:${appNo}:admin_alert`,
      admissionId,
      notificationType: "admin_alert",
      bodyText: alertText,
      templateVariables: [
        appNo,
        d.studentName.trim(),
        d.fatherName.trim(),
        d.phone.trim(),
        finalCourseName,
        deptName,
        submissionDate,
      ],
    });

    revalidatePath("/portal/super-admin");
    return NextResponse.json(
      {
        ok: true,
        id: admissionId,
        applicationNo: appNo,
        status: "PENDING_REVIEW",
        whatsappNotificationStatus: waAdminResult.status,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Admission submit error:", err);
    return NextResponse.json({ error: "Could not submit application." }, { status: 500 });
  }
}

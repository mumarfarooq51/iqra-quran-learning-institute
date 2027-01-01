"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardCheck, ShieldCheck, Clock, Upload } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { useLanguage } from "@/lib/i18n/context";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency, pickLang } from "@/lib/utils";
import type { Course, InstitutionSettings, SessionUser } from "@/types";

export function AdmissionsClient({
  user,
  settings,
  courses,
  defaultCourseId,
}: {
  user: SessionUser | null;
  settings: InstitutionSettings;
  courses: Course[];
  defaultCourseId?: number;
}) {
  const { lang, t } = useLanguage();
  const { toast } = useToast();

  const prefilledCourse = defaultCourseId
    ? courses.find((c) => c.id === defaultCourseId)
    : undefined;
  const [form, setForm] = useState({
    studentName: "",
    fatherName: "",
    dateOfBirth: "",
    gender: "Male",
    phone: "",
    whatsappNumber: "",
    email: "",
    address: "",
    previousEducation: "",
    courseId: prefilledCourse ? String(prefilledCourse.id) : "",
    courseName: prefilledCourse
      ? pickLang(lang, {
          en: prefilledCourse.title_en,
          ur: prefilledCourse.title_ur,
          ar: prefilledCourse.title_ar,
        })
      : "",
    department: prefilledCourse?.department || "Quran Studies",
    guardianInfo: "",
    photoUrl: "",
    documentsUrl: "",
    country: "",
    preferredTime: "Evening (Flexible)",
    preferredLang: lang,
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{ appNo: string; waStatus: string } | null>(null);

  const uploadFile = async (file: File, field: "photoUrl" | "documentsUrl") => {
    const fd = new FormData();
    fd.append("file", file);
    if (field === "photoUrl") setUploadingPhoto(true);
    else setUploadingDoc(true);
    try {
      const res = await fetch("/api/public/admissions/upload", { method: "POST", body: fd });
      const out = await res.json();
      if (!res.ok) {
        toast(out.error || "Upload failed.", "error");
        return;
      }
      setForm((f) => ({ ...f, [field]: out.url }));
      toast("File uploaded!", "success");
    } finally {
      if (field === "photoUrl") setUploadingPhoto(false);
      else setUploadingDoc(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Could not submit application.", "error");
        return;
      }
      setSubmittedInfo({ appNo: data.applicationNo, waStatus: data.whatsappNotificationStatus || "failed" });
      toast("Admission application submitted!", "success");
    } catch {
      toast("Network error. Please try again.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader user={user} />

      <section className="islamic-pattern text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#e2b955]">
            {settings.academic_term}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">{t("applyNow")}</h1>
          <p className="text-white/80 max-w-2xl mt-2">
            Complete the official student admission form. Applications are reviewed separately from portal user account activation.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {submittedInfo ? (
          <div className="max-w-xl mx-auto card-elevated p-10 text-center space-y-4">
            <div className="mx-auto h-16 w-16 rounded-full bg-[#e7f3ee] text-[#0f513c] flex items-center justify-center">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h2 className="text-2xl font-bold text-[#0b3d2e]">Application Submitted!</h2>
            <p className="text-sm text-[#53665e]">
              Your admission application is saved with status <strong>PENDING_REVIEW</strong>. Reference ID:
            </p>
            <div className="inline-block px-5 py-2.5 rounded-xl bg-[#faf3e1] border border-[#ebd49c] font-mono text-lg font-bold text-[#0b3d2e]">
              {submittedInfo.appNo}
            </div>
            <p className="text-xs text-[#53665e]">
              Admin WhatsApp Alert Status:{" "}
              <strong className={submittedInfo.waStatus === "sent" ? "text-emerald-700" : "text-amber-700"}>
                {submittedInfo.waStatus === "sent"
                  ? "Confirmed sent via WhatsApp Cloud API"
                  : "Pending configuration / logged for Admin retry"}
              </strong>
            </p>
            <div className="pt-4 flex flex-wrap justify-center gap-3">
              <Link href="/" className="btn-primary">Return Home</Link>
              <button
                type="button"
                onClick={() => {
                  setSubmittedInfo(null);
                  setForm({
                    studentName: "",
                    fatherName: "",
                    dateOfBirth: "",
                    gender: "Male",
                    phone: "",
                    whatsappNumber: "",
                    email: "",
                    address: "",
                    previousEducation: "",
                    courseId: "",
                    courseName: "",
                    department: "Quran Studies",
                    guardianInfo: "",
                    photoUrl: "",
                    documentsUrl: "",
                    country: "",
                    preferredTime: "Evening (Flexible)",
                    preferredLang: lang,
                    notes: "",
                  });
                }}
                className="btn-outline"
              >
                Submit Another Application
              </button>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 card-elevated p-6 sm:p-8">
              <h2 className="text-xl font-bold text-[#0b3d2e] mb-6">
                Official Student Admission Application
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Student Full Name *</label>
                    <input required className="input-field" value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Father&apos;s Name *</label>
                    <input required className="input-field" value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Date of Birth</label>
                    <input type="date" className="input-field" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Gender *</label>
                    <select className="input-field" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Email Address (Optional)</label>
                    <input type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Contact Number *</label>
                    <input required className="input-field" placeholder="+92 300 0000000" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">WhatsApp Number *</label>
                    <input required className="input-field" placeholder="+92 300 0000000" value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Residential Address</label>
                  <input className="input-field" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#42554d]">
                      {lang === "ur"
                        ? "مطلوبہ کورس (منتخب کریں یا خود لکھیں) *"
                        : lang === "ar"
                          ? "الدورة المطلوبة (اختر أو اكتب) *"
                          : "Desired Course (Select or Type) *"}
                    </label>
                    {courses.length > 0 && (
                      <select
                        className="input-field"
                        value={form.courseId || (form.courseName ? "__custom__" : "")}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "__custom__") {
                            setForm((f) => ({ ...f, courseId: "" }));
                            return;
                          }
                          if (!val) {
                            setForm((f) => ({ ...f, courseId: "", courseName: "" }));
                            return;
                          }
                          const c = courses.find((x) => String(x.id) === val);
                          if (c) {
                            setForm((f) => ({
                              ...f,
                              courseId: String(c.id),
                              courseName: pickLang(lang, {
                                en: c.title_en,
                                ur: c.title_ur,
                                ar: c.title_ar,
                              }),
                              department: c.department || f.department,
                            }));
                          }
                        }}
                      >
                        <option value="">
                          {lang === "ur"
                            ? "-- کورس منتخب کریں --"
                            : lang === "ar"
                              ? "-- اختر دورة --"
                              : "-- Select a course --"}
                        </option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {pickLang(lang, { en: c.title_en, ur: c.title_ur, ar: c.title_ar })} ({c.is_free ? "Free" : `${formatCurrency(c.monthly_fee, settings.currency_symbol)}/mo`})
                          </option>
                        ))}
                        <option value="__custom__">
                          {lang === "ur"
                            ? "دیگر (خود نام لکھیں)"
                            : lang === "ar"
                              ? "أخرى (اكتب اسم الدورة)"
                              : "Other (Type custom course)"}
                        </option>
                      </select>
                    )}
                    <input
                      type="text"
                      required
                      minLength={2}
                      className="input-field"
                      placeholder={
                        lang === "ur"
                          ? "یا کورس کا نام خود لکھیں (مثال: حفظ القرآن، تجوید، نورانی قاعدہ)"
                          : lang === "ar"
                            ? "أو اكتب اسم الدورة المطلوبة"
                            : "Or type course name (e.g. Noorani Qaida, Nazra, Hifz, Tajweed)"
                      }
                      value={form.courseName}
                      onChange={(e) => {
                        const typed = e.target.value;
                        const matched = courses.find(
                          (c) =>
                            c.title_en.toLowerCase() === typed.trim().toLowerCase() ||
                            c.title_ur === typed.trim() ||
                            c.title_ar === typed.trim()
                        );
                        setForm((f) => ({
                          ...f,
                          courseName: typed,
                          courseId: matched ? String(matched.id) : "",
                          department: matched?.department || f.department,
                        }));
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Academic Department</label>
                    <input className="input-field" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Previous Education / Quran Background</label>
                    <input className="input-field" value={form.previousEducation} onChange={(e) => setForm({ ...form, previousEducation: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#42554d] mb-1">Guardian Information</label>
                    <input className="input-field" placeholder="Name, relation & emergency phone" value={form.guardianInfo} onChange={(e) => setForm({ ...form, guardianInfo: e.target.value })} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-dashed border-[#9bb1a7] bg-[#f4f7f5] p-3 space-y-2">
                    <label className="block text-xs font-semibold text-[#0b3d2e]">Student Photograph (JPG/PNG)</label>
                    <label className="btn-outline !py-1.5 !px-3 !text-xs cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingPhoto ? "Uploading..." : form.photoUrl ? "Photo Uploaded ✓" : "Upload Photo"}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile(f, "photoUrl"); }} />
                    </label>
                  </div>
                  <div className="rounded-xl border border-dashed border-[#9bb1a7] bg-[#f4f7f5] p-3 space-y-2">
                    <label className="block text-xs font-semibold text-[#0b3d2e]">Supporting Documents (PDF/JPG)</label>
                    <label className="btn-outline !py-1.5 !px-3 !text-xs cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingDoc ? "Uploading..." : form.documentsUrl ? "Document Uploaded ✓" : "Upload Document"}</span>
                      <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile(f, "documentsUrl"); }} />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#42554d] mb-1">Additional Information</label>
                  <textarea rows={3} className="input-field" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>

                <button type="submit" disabled={submitting} className="btn-primary !px-8 !py-3 w-full sm:w-auto">
                  {submitting ? "Submitting..." : "Submit Admission Application"}
                </button>
              </form>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <div className="card-elevated p-6 space-y-4">
                <h3 className="text-base font-bold text-[#0b3d2e]">Separate Approval Process</h3>
                <div className="space-y-4 text-sm text-[#53665e]">
                  <div className="flex gap-3">
                    <ClipboardCheck className="h-5 w-5 text-[#c9972c] shrink-0" />
                    <div>
                      <p className="font-semibold text-[#0b3d2e]">1. Admission Review</p>
                      <p className="text-xs mt-0.5">Saved as PENDING_REVIEW and notified to Admin WhatsApp.</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Clock className="h-5 w-5 text-[#0f513c] shrink-0" />
                    <div>
                      <p className="font-semibold text-[#0b3d2e]">2. Academic Evaluation</p>
                      <p className="text-xs mt-0.5">Approve, reject, or request additional documents.</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <ShieldCheck className="h-5 w-5 text-[#c9972c] shrink-0" />
                    <div>
                      <p className="font-semibold text-[#0b3d2e]">3. Portal Account Policy</p>
                      <p className="text-xs mt-0.5">Student account creation & activation follow Super Admin approval policy.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <PublicFooter settings={settings} />
    </div>
  );
}

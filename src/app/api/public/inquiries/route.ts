import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";

const inquirySchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().max(40).optional().nullable(),
  subject: z.string().min(3).max(160),
  message: z.string().min(10).max(2000),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = inquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide a valid name, email, subject, and message (10+ characters)." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const res = await db
      .prepare(
        "INSERT INTO inquiries (name, email, phone, subject, message, status) VALUES (?, ?, ?, ?, ?, 'new')"
      )
      .run(
        parsed.data.name.trim(),
        parsed.data.email.trim(),
        parsed.data.phone?.trim() || null,
        parsed.data.subject.trim(),
        parsed.data.message.trim()
      );

    return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 });
  } catch (err) {
    console.error("Inquiry error:", err);
    return NextResponse.json({ error: "Unable to send inquiry." }, { status: 500 });
  }
}

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "video/mp4",
  "video/webm",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const EXT_MAP: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(req: Request) {
  const auth = await requireApiAuth(["admin", "super_admin", "department_head", "teacher"]);
  if ("error" in auth) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: `Unsupported file type (${file.type}). Allowed: images, PDF, audio, video, DOC/DOCX.` },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File exceeds maximum allowed size of 15 MB." }, { status: 400 });
    }

    const isVercel = Boolean(process.env.VERCEL);
    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = EXT_MAP[file.type] || ".bin";
    const filename = `course-${crypto.randomBytes(8).toString("hex")}${ext}`;

    // On Vercel serverless, persist small images/files directly as data URLs so they survive across instances
    if (isVercel) {
      if (file.size <= 3 * 1024 * 1024) {
        const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
        return NextResponse.json({
          ok: true,
          url: dataUrl,
          filename,
          size: file.size,
          type: file.type,
        });
      }
      return NextResponse.json(
        { error: "On Vercel, files over 3 MB require external object storage (e.g. Vercel Blob / S3)." },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "courses");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    const dest = path.join(uploadDir, filename);
    fs.writeFileSync(dest, buffer);

    return NextResponse.json({
      ok: true,
      url: `/uploads/courses/${filename}`,
      filename,
      size: file.size,
      type: file.type,
    });
  } catch (err) {
    console.error("File upload error:", err);
    return NextResponse.json({ error: "Failed to upload file." }, { status: 500 });
  }
}

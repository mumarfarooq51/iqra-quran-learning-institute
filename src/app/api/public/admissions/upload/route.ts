import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const EXT_MAP: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file selected." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WEBP images and PDF documents are allowed." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File exceeds maximum 5 MB limit." }, { status: 400 });
    }

    const isVercel = Boolean(process.env.VERCEL);
    const dir = isVercel
      ? path.join("/tmp/data", "uploads", "admissions")
      : path.join(process.cwd(), "public", "uploads", "admissions");
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    } catch (err) {
      console.error("Admission upload directory creation failed:", err);
      return NextResponse.json(
        { error: "Storage directory is not writable on this deployment." },
        { status: 500 }
      );
    }

    const filename = `adm-${crypto.randomBytes(10).toString("hex")}${EXT_MAP[file.type] || ".bin"}`;
    const buf = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(path.join(dir, filename), buf);

    return NextResponse.json({
      ok: true,
      url: isVercel ? `/api/uploads/admissions/${filename}` : `/uploads/admissions/${filename}`,
    });
  } catch (err) {
    console.error("Admission upload error:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}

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
    const buf = Buffer.from(await file.arrayBuffer());
    const filename = `adm-${crypto.randomBytes(10).toString("hex")}${EXT_MAP[file.type] || ".bin"}`;

    if (isVercel) {
      if (file.size <= 3 * 1024 * 1024) {
        return NextResponse.json({
          ok: true,
          url: `data:${file.type};base64,${buf.toString("base64")}`,
        });
      }
      return NextResponse.json(
        { error: "Please upload a file smaller than 3 MB." },
        { status: 400 }
      );
    }

    const dir = path.join(process.cwd(), "public", "uploads", "admissions");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), buf);

    return NextResponse.json({
      ok: true,
      url: `/uploads/admissions/${filename}`,
    });
  } catch (err) {
    console.error("Admission upload error:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}

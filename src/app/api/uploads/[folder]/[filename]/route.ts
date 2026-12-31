import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const ALLOWED_FOLDERS = new Set(["courses", "admissions"]);
const SAFE_FILENAME = /^[a-zA-Z0-9._-]+$/;

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ folder: string; filename: string }> }
) {
  const { folder, filename } = await context.params;
  if (!ALLOWED_FOLDERS.has(folder) || !SAFE_FILENAME.test(filename) || filename.includes("..")) {
    return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
  }

  const baseDir = process.env.VERCEL
    ? path.join("/tmp/data", "uploads", folder)
    : path.join(process.cwd(), "public", "uploads", folder);
  const fullPath = path.join(baseDir, filename);

  try {
    if (!fs.existsSync(fullPath)) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }
    const data = fs.readFileSync(fullPath);
    const ext = path.extname(filename).toLowerCase();
    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": MIME_BY_EXT[ext] || "application/octet-stream",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    console.error("Error reading uploaded file:", err);
    return NextResponse.json({ error: "Unable to read file." }, { status: 500 });
  }
}

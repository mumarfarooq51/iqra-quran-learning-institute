import { getDb } from "@/db";
import type { InstitutionSettings } from "@/types";

export async function getInstitutionSettings(): Promise<InstitutionSettings> {
  const db = await getDb();
  const rows = await db
    .prepare("SELECT key, value FROM settings")
    .all<{ key: string; value: string }>();
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;

  return {
    institute_name_en: map.institute_name_en || "IQRA QURAN LEARNING INSTITUTE",
    institute_name_ur: map.institute_name_ur || "اقرا قرآن لرننگ انسٹیٹیوٹ",
    institute_name_ar: map.institute_name_ar || "معهد إقرأ لتعليم القرآن",
    tagline_en:
      map.tagline_en || "Authentic Quranic & Islamic Education Worldwide",
    tagline_ur:
      map.tagline_ur || "دنیا بھر میں مستند قرآنی اور اسلامی تعلیم",
    tagline_ar:
      map.tagline_ar || "تعليم قرآني وإسلامي أصيل حول العالم",
    contact_email: map.contact_email || "admissions@iqraquran.edu",
    contact_phone: map.contact_phone || "+92 300 482 1950",
    whatsapp: map.whatsapp || "+923004821950",
    address_en:
      map.address_en || "Global Online Campus & Lahore Academic Center",
    address_ur:
      map.address_ur || "گلوبل آن لائن کیمپس اور لاہور اکیڈمک سینٹر",
    address_ar:
      map.address_ar || "الحرم الإلكتروني العالمي ومركز لاهور الأكاديمي",
    academic_term: map.academic_term || "Spring–Summer 2026–2027",
    currency: map.currency || "PKR",
    currency_symbol: map.currency_symbol || "Rs",
    admissions_open: map.admissions_open || "true",
    timezone: map.timezone || "PKT (UTC+5)",
    founded_year: map.founded_year || "2016",
  };
}

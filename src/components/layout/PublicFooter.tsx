"use client";

import Link from "next/link";
import { Mail, Phone, MapPin, Globe } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useLanguage } from "@/lib/i18n/context";
import { pickLang } from "@/lib/utils";
import type { InstitutionSettings } from "@/types";

export function PublicFooter({ settings }: { settings: InstitutionSettings }) {
  const { lang, t } = useLanguage();
  const address = pickLang(lang, {
    en: settings.address_en,
    ur: settings.address_ur,
    ar: settings.address_ar,
  });

  return (
    <footer className="islamic-pattern text-white mt-auto no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <BrandLogo variant="light" />
            <p className="text-sm text-white/75 leading-relaxed">
              {pickLang(lang, {
                en: settings.tagline_en,
                ur: settings.tagline_ur,
                ar: settings.tagline_ar,
              })}
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-[#e2b955] bg-white/10 px-3 py-1.5 rounded-full">
              <Globe className="h-3.5 w-3.5" />
              <span>English • اردو • العربية</span>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-[#e2b955] uppercase tracking-wider mb-4">
              {t("navCourses")}
            </h4>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li><Link href="/courses" className="hover:text-white transition-colors">Noorani Qaida Foundation</Link></li>
              <li><Link href="/courses" className="hover:text-white transition-colors">Nazra Quran Reading</Link></li>
              <li><Link href="/courses" className="hover:text-white transition-colors">Hifz-ul-Quran Memorization</Link></li>
              <li><Link href="/courses" className="hover:text-white transition-colors">Applied Tajweed & Makharij</Link></li>
              <li><Link href="/courses" className="hover:text-white transition-colors">Quranic Arabic & Tafseer</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-[#e2b955] uppercase tracking-wider mb-4">
              {lang === "ur" ? "داخلہ اور لنکس" : lang === "ar" ? "القبول والروابط" : "Admissions & Links"}
            </h4>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li><Link href="/admissions" className="hover:text-white transition-colors">{t("navAdmissions")}</Link></li>
              <li><Link href="/courses" className="hover:text-white transition-colors">{t("navCourses")}</Link></li>
              <li><Link href="/about" className="hover:text-white transition-colors">{t("navAbout")}</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">{t("navContact")}</Link></li>
              <li><Link href="/login" className="hover:text-white transition-colors">Super Admin Panel</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-[#e2b955] uppercase tracking-wider mb-4">
              {t("navContact")}
            </h4>
            <ul className="space-y-3 text-sm text-white/80">
              <li className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-[#e2b955] shrink-0 mt-0.5" />
                <span>{settings.contact_email}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 text-[#e2b955] shrink-0 mt-0.5" />
                <span dir="ltr">{settings.contact_phone}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#e2b955] shrink-0 mt-0.5" />
                <span>{address}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/65">
          <p>
            © {settings.academic_term.match(/\d{4}/)?.[0] || "2026"} {t("brandName")} (اقرا قرآن لرننگ انسٹیٹیوٹ).{" "}
            {t("footerRights")}
          </p>
          <p>{lang === "ur" ? "قیام" : lang === "ar" ? "تأسس" : "Established"} {settings.founded_year} • {settings.academic_term}</p>
        </div>
      </div>
    </footer>
  );
}

import type { Metadata } from "next";
import "./globals.css";
import { getLanguageCookie } from "@/lib/auth";
import { LanguageProvider } from "@/lib/i18n/context";
import { ToastProvider } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: "IQRA QURAN LEARNING INSTITUTE | اقرا قرآن لرننگ انسٹیٹیوٹ",
  description:
    "Web-based Islamic Educational Learning Management System (LMS) offering Noorani Qaida, Nazra, Hifz-ul-Quran, Applied Tajweed, Quranic Arabic, and Tafseer with dedicated Student, Teacher, Parent, Accountant, Admin, and Super Admin portals.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = await getLanguageCookie();
  const dir = lang === "en" ? "ltr" : "rtl";

  return (
    <html lang={lang} dir={dir} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cairo:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=Noto+Nastaliq+Urdu:wght@400;600;700&family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      {/* Only suppress browser-extension-injected attributes on <body>; app markup is strictly hydration-safe */}
      <body className="min-h-screen bg-[#fafaf7] text-[#13211b] antialiased overflow-x-hidden" suppressHydrationWarning>
        <LanguageProvider initialLang={lang}>
          <ToastProvider>{children}</ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

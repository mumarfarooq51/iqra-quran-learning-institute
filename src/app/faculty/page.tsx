import { MapPin, Award, Mail } from "lucide-react";
import { getDb } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";

export const dynamic = "force-dynamic";

export default async function FacultyPage() {
  const db = await getDb();
  const user = await getSessionUser();
  const settings = await getInstitutionSettings();

  const teachers = (
    await db
      .prepare(
        `SELECT id, full_name, email, bio, specialization, country, avatar_initials, gender
         FROM users WHERE role = 'teacher' AND is_active = 1 ORDER BY id ASC`
      )
      .all()
  ).map((r) => ({ ...r })) as Array<{
    id: number;
    full_name: string;
    email: string;
    bio: string | null;
    specialization: string | null;
    country: string | null;
    avatar_initials: string;
    gender: string | null;
  }>;

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader user={user} />

      <section className="islamic-pattern text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#e2b955]">
            Certified Scholars & Qaris
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">Our Distinguished Faculty</h1>
          <p className="text-white/80 max-w-2xl mt-2">
            Dedicated male and female educators guiding students in Qaida, Nazra, Hifz, Tajweed, Arabic, and Tafseer.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teachers.map((tch) => (
            <div key={tch.id} className="card-elevated p-7 flex flex-col">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-16 w-16 rounded-2xl bg-[#0b3d2e] text-[#f3d27a] font-bold text-xl flex items-center justify-center shrink-0">
                  {tch.avatar_initials}
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-[#0b3d2e] truncate">{tch.full_name}</h2>
                  <p className="text-xs font-semibold text-[#c9972c]">
                    {tch.specialization || "Quran Instructor"}
                  </p>
                </div>
              </div>
              <p className="text-sm text-[#53665e] leading-relaxed flex-1">
                {tch.bio || "Experienced Quran and Islamic Studies instructor committed to student excellence."}
              </p>
              <div className="mt-5 pt-4 border-t border-[#eef3f0] space-y-2 text-xs text-[#53665e]">
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-[#0f513c]" />
                  <span>{tch.country || "Global Online Campus"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Award className="h-3.5 w-3.5 text-[#c9972c]" />
                  <span>Verified Institute Faculty</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-[#0f513c]" />
                  <span className="truncate">{tch.email}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      <PublicFooter settings={settings} />
    </div>
  );
}

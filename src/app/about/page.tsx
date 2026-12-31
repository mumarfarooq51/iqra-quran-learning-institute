import Link from "next/link";
import { Target, Eye, ShieldCheck, Globe2, BookOpen, HeartHandshake } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const user = await getSessionUser();
  const settings = await getInstitutionSettings();

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader user={user} />

      <section className="islamic-pattern text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#e2b955]">
            Established {settings.founded_year}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mt-2">
            About IQRA QURAN LEARNING INSTITUTE
          </h1>
          <p className="font-quranic text-xl text-[#f3d27a] mt-2">
            اقرا قرآن لرننگ انسٹیٹیوٹ • معهد إقرأ لتعليم القرآن
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="card-elevated p-8">
            <div className="h-11 w-11 rounded-xl bg-[#e7f3ee] text-[#0f513c] flex items-center justify-center mb-4">
              <Target className="h-5 w-5" />
            </div>
            <h2 className="text-xl font-bold text-[#0b3d2e]">Our Mission</h2>
            <p className="text-sm text-[#53665e] mt-3 leading-relaxed">
              To make authentic, structured Quranic and Islamic education accessible to families in every corner of the globe through a unified, web-based learning management system staffed by certified Qaris, Huffaz, and scholars.
            </p>
          </div>
          <div className="card-elevated p-8">
            <div className="h-11 w-11 rounded-xl bg-[#faf3e1] text-[#8a6510] flex items-center justify-center mb-4">
              <Eye className="h-5 w-5" />
            </div>
            <h2 className="text-xl font-bold text-[#0b3d2e]">Our Vision</h2>
            <p className="text-sm text-[#53665e] mt-3 leading-relaxed">
              To nurture a confident generation grounded in the recitation, memorization, understanding, and character of the Holy Quran — supported transparently by teachers, parents, and modern institutional governance.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: BookOpen, title: "Authentic Sanad", desc: "Curriculum supervised by Ijazah-holding scholars in Tajweed and Qira'at." },
            { icon: Globe2, title: "Trilingual RTL/LTR", desc: "Complete experience in English, Urdu, and Arabic from any modern browser." },
            { icon: ShieldCheck, title: "Accountable LMS", desc: "Every lesson, attendance mark, and tuition receipt tracked in a centralized database." },
            { icon: HeartHandshake, title: "Parent Partnership", desc: "Dedicated Parent Portal connecting households directly with student milestones." },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-[#dde5e1] bg-white p-6">
                <Icon className="h-6 w-6 text-[#c9972c] mb-3" />
                <h3 className="font-bold text-[#0b3d2e]">{item.title}</h3>
                <p className="text-xs text-[#53665e] mt-2 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="card-elevated p-8 flex flex-col sm:flex-row items-center justify-between gap-6 bg-[#e7f3ee]/60">
          <div>
            <h3 className="text-xl font-bold text-[#0b3d2e]">Ready to join our learning community?</h3>
            <p className="text-sm text-[#53665e] mt-1">
              Submit your application online and our academic director will arrange an evaluation session.
            </p>
          </div>
          <Link href="/admissions" className="btn-primary shrink-0">
            Apply for Admission
          </Link>
        </div>
      </main>

      <PublicFooter settings={settings} />
    </div>
  );
}

import { getSessionUser } from "@/lib/auth";
import { getInstitutionSettings } from "@/lib/settings";
import { ContactClient } from "@/components/public/ContactClient";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const user = await getSessionUser();
  const settings = await getInstitutionSettings();
  return <ContactClient user={user} settings={settings} />;
}

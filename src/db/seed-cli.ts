import { getDb } from "./index";

async function main() {
  const db = await getDb();
  const users = await db.prepare("SELECT COUNT(*) as c FROM users").get<{ c: number }>();
  const courses = await db.prepare("SELECT COUNT(*) as c FROM courses").get<{ c: number }>();
  console.log(`Database ready (${db.storageDescription}): ${users?.c || 0} users, ${courses?.c || 0} courses.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

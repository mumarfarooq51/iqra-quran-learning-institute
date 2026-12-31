import { getDb } from "./index";

const db = getDb();
const users = (db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
const courses = (db.prepare("SELECT COUNT(*) as c FROM courses").get() as { c: number }).c;
console.log(`Database ready: ${users} users, ${courses} courses.`);

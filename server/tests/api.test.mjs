/**
 * ทดสอบเซิร์ฟเวอร์แบบองค์กร (สิทธิ์และขั้นตอนงาน) กับฐานข้อมูลใหม่เปล่าทุกครั้ง
 *
 *   npm run test:server
 *
 * ต้องมี server/pocketbase.exe (Windows) หรือ server/pocketbase (Linux) หรือกำหนด PB_BIN
 * เปิด PocketBase ชั่วคราวที่ 127.0.0.1:${PB_TEST_PORT:-8095} โฟลเดอร์ข้อมูลชั่วคราว แล้วลบทิ้งเมื่อจบ
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bin = process.env.PB_BIN || ["pocketbase.exe", "pocketbase"].map(f => path.join(serverDir, f)).find(fs.existsSync);
if (!bin) { console.error("ไม่พบ pocketbase ใน server/ (หรือกำหนด PB_BIN)"); process.exit(2); }
const port = Number(process.env.PB_TEST_PORT || 8095);
const B = `http://127.0.0.1:${port}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "saraban-test-"));
fs.mkdirSync(path.join(serverDir, "pb_public"), { recursive: true });
const pb = spawn(bin, ["serve", "--http", `127.0.0.1:${port}`, "--dir", dataDir,
  "--hooksDir", path.join(serverDir, "pb_hooks"), "--migrationsDir", path.join(serverDir, "pb_migrations"), "--publicDir", path.join(serverDir, "pb_public")], { stdio: ["ignore", "pipe", "pipe"] });
let pbLog = "";
pb.stdout.on("data", d => { pbLog += d; });
pb.stderr.on("data", d => { pbLog += d; });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const finish = (code) => {
  pb.kill();
  setTimeout(() => { try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch { /* ไฟล์อาจยังถูกเปิดอยู่ */ } process.exit(code); }, 500);
};

let fails = 0, passes = 0;
let section = "";
const group = (name) => { section = name; console.log(`\n# ${name}`); };
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passes++; else fails++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}  [${section}]`}`);
};
const req = async (method, p, token, body) => {
  const isForm = body instanceof FormData;
  const r = await fetch(B + p, { method, headers: { ...(isForm ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: token } : {}) }, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  let j = null;
  try { j = await r.json(); } catch { /* ไม่มีเนื้อหา */ }
  return { status: r.status, j };
};
const q = (filter) => encodeURIComponent(filter);

try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(B + "/api/health")).ok) break; } catch { /* ยังไม่พร้อม */ }
    await sleep(250);
  }

  // ---------- ตั้งค่าครั้งแรก ----------
  group("ตั้งค่าครั้งแรก");
  let r = await req("GET", "/api/org/setup");
  check("ต้องตั้งค่า และมาจากเครื่องนี้", [r.j?.needed, r.j?.local, r.j?.departments?.length, r.j?.unitName], [true, true, 9, "กองการศึกษา"]);
  const deps = r.j.departments;
  const ADMIN = { email: "admin@example.test", password: "adminpass123" };
  check("รหัสผ่านสั้นถูกปฏิเสธ", (await req("POST", "/api/org/setup", null, { ...ADMIN, password: "short", name: "ก", department: deps[0].id })).status, 400);
  r = await req("POST", "/api/org/setup", null, { ...ADMIN, name: "ผู้ดูแล ระบบ", rank: "ร.อ.", position: "นายทหารสารบรรณ", department: deps[0].id, unitPrefix: "กห 0483.12" });
  check("ตั้งค่าสำเร็จ", r.status, 200);
  check("ตั้งค่าซ้ำไม่ได้", (await req("POST", "/api/org/setup", null, { ...ADMIN, email: "x@example.test", name: "x", department: deps[0].id })).status, 400);
  check("ไม่ต้องตั้งค่าแล้ว", (await req("GET", "/api/org/setup")).j?.needed, false);
  const su = (await req("POST", "/api/collections/_superusers/auth-with-password", null, { identity: ADMIN.email, password: ADMIN.password })).j?.token;
  check("ผู้ดูแลเป็น superuser", !!su, true);
  check("ลบบัญชีติดตั้งชั่วคราวแล้ว", (await req("GET", "/api/collections/_superusers/records", su)).j?.items?.map(x => x.email), [ADMIN.email]);
  check("สำรองข้อมูลทุกคืน", (await req("GET", "/api/settings", su)).j?.backups?.cron, "0 2 * * *");

  // ---------- ผู้ใช้ทดสอบ ----------
  const PW = "testpass123";
  const login = async (email, password = PW) => (await req("POST", "/api/collections/users/auth-with-password", null, { identity: email, password })).j;
  const mk = async (email, role, dep, name, position) => {
    const res = await req("POST", "/api/collections/users/records", su, { email, password: PW, passwordConfirm: PW, role, department: deps[dep].id, name, rank: "ร.ท.", position, verified: true });
    if (res.status !== 200) throw new Error(`สร้างผู้ใช้ ${email} ไม่ได้: ${JSON.stringify(res.j)}`);
    return login(email);
  };
  const admin = await login(ADMIN.email, ADMIN.password);
  const staff = await mk("staff@example.test", "staff", 1, "สมชาย ใจดี", "อจ.แผนกวิชา ส.วิทยุ");
  const head = await mk("head@example.test", "head", 1, "สมศักดิ์ เก่ง", "หน.แผนกวิชา ส.วิทยุ");
  const other = await mk("other@example.test", "staff", 2, "สมปอง ดี", "อจ.แผนกวิชา ส.สาย");
  const head2 = await mk("head2@example.test", "head", 2, "สมหมาย ตั้งใจ", "หน.แผนกวิชา ส.สาย");
  const outsider = await mk("out@example.test", "staff", 3, "สมใจ นอก", "อจ.แผนกวิชาทหารสื่อสาร");
  const clerk = await mk("clerk@example.test", "clerk", 0, "สมหญิง รักงาน", "เสมียน กบ.กศ.");
  const cmdr = await mk("cmdr@example.test", "commander", 0, "สมเกียรติ ผู้นำ", "หน.กศ.");
  const T = (u) => u.token;

  // ---------- หนังสือออก ----------
  group("หนังสือออก");
  check("แก้บทบาทตัวเองไม่ได้", (await req("PATCH", `/api/collections/users/records/${staff.record.id}`, T(staff), { role: "commander" })).status, 404);
  check("บทบาทยังเหมือนเดิม", (await login("staff@example.test")).record.role, "staff");
  const memo = { docType: "internal", subject: "ขอส่งรายชื่อนักเรียน", salutation: "หน.กศ.", signerPosition: "หน.กศ.", classification: "" };
  r = await req("POST", "/api/collections/documents/records", T(staff), { title: memo.subject, memo, status: "draft", owner: staff.record.id, department: deps[1].id });
  check("ร่างหนังสือ", r.status, 200);
  const id = r.j.id;
  check("หนังสือลับถูกปฏิเสธ", (await req("POST", "/api/collections/documents/records", T(staff), { memo: { ...memo, classification: "ลับ" }, status: "draft", owner: staff.record.id, department: deps[1].id })).status, 400);
  check("ร่างในนามแผนกอื่นไม่ได้", (await req("POST", "/api/collections/documents/records", T(staff), { memo, status: "draft", owner: staff.record.id, department: deps[2].id })).status, 400);
  check("เปลี่ยนสถานะเองไม่ได้", (await req("PATCH", `/api/collections/documents/records/${id}`, T(staff), { status: "issued" })).status, 404);
  check("ผู้ร่างแก้ร่างได้", (await req("PATCH", `/api/collections/documents/records/${id}`, T(staff), { memo: { ...memo, reason: "ตามที่..." } })).status, 200);
  check("แผนกอื่นมองไม่เห็น", (await req("GET", `/api/collections/documents/records/${id}`, T(other))).status, 404);
  check("หัวหน้าแผนกเห็น", (await req("GET", `/api/collections/documents/records/${id}`, T(head))).status, 200);
  const act = (u, action, extra = {}) => req("POST", `/api/org/documents/${id}/action`, T(u), { action, ...extra });
  check("หัวหน้าตรวจร่างที่ยังไม่ส่งไม่ได้", (await act(head, "approve")).status, 403);
  r = await act(staff, "submit"); check("ส่งตรวจ", r.j?.status, "review_head");
  check("ระหว่างตรวจผู้ร่างแก้ไม่ได้", (await req("PATCH", `/api/collections/documents/records/${id}`, T(staff), { memo })).status, 404);
  check("ส่งกลับต้องมีเหตุผล", (await act(head, "return")).status, 400);
  r = await act(head, "return", { note: "แก้ชื่อเรื่อง" }); check("หัวหน้าส่งกลับ", r.j?.status, "returned");
  r = await act(staff, "submit"); check("ส่งตรวจอีกครั้ง", r.j?.status, "review_head");
  r = await act(head, "approve");
  check("หัวหน้าตรวจผ่าน บันทึกผู้ตรวจ", [r.j?.status, r.j?.memo?.checkers], ["review_clerk", "หน.แผนกวิชา ส.วิทยุ"]);
  check("บันทึกผู้ร่าง", r.j?.memo?.drafterTitle, "อจ.แผนกวิชา ส.วิทยุ");
  check("เจ้าหน้าที่ตรวจผ่านไม่ได้", (await act(staff, "approve")).status, 403);
  r = await act(clerk, "approve"); check("สารบรรณกลางตรวจผ่าน", r.j?.status, "sign");
  check("สารบรรณกลางลงนามไม่ได้", (await act(clerk, "sign")).status, 403);
  r = await act(cmdr, "sign"); check("ผู้บังคับบัญชาลงนาม", r.j?.status, "signed");
  const st = (await req("GET", "/api/collections/org_settings/records", T(clerk))).j.items[0];
  check("รหัสหน่วยจากหน้าตั้งค่าเป็นเลขไทย", st.unitPrefix, "กห ๐๔๘๓.๑๒");
  check("เจ้าหน้าที่ตั้งรหัสหน่วยไม่ได้", (await req("PATCH", `/api/collections/org_settings/records/${st.id}`, T(staff), { unitPrefix: "x" })).status, 404);
  r = await act(clerk, "issue");
  check("ออกเลข", [r.j?.status, r.j?.refNo, r.j?.registerNo, r.j?.memo?.referenceNumber], ["issued", "กห ๐๔๘๓.๑๒/๑", 1, "กห ๐๔๘๓.๑๒/๑"]);
  check("ประวัติครบ", r.j?.history?.length, 7);
  const regs = (await req("GET", "/api/collections/register_entries/records", T(staff))).j.items;
  check("ทะเบียนส่งของแผนก", regs.map(x => [x.kind, x.no, x.subject]), [["send", 1, "ขอส่งรายชื่อนักเรียน"]]);
  check("แผนกอื่นไม่เห็นทะเบียน", (await req("GET", "/api/collections/register_entries/records", T(other))).j.items.length, 0);
  check("ออกเลขซ้ำไม่ได้", (await act(clerk, "issue")).status, 403);

  // ---------- หนังสือเข้า ----------
  group("หนังสือเข้า");
  const incomingForm = (extra = {}) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ refNo: "กห 0401/555", docDate: "5 ธ.ค. 69", fromText: "สบ.ทบ.", subject: "ขอรายชื่อผู้เข้ารับการอบรม", urgency: "ด่วน", ...extra })) fd.append(k, v);
    fd.append("files", new Blob(["%PDF-1.4\n%test\n"], { type: "application/pdf" }), "scan.pdf");
    return fd;
  };
  check("เจ้าหน้าที่ลงทะเบียนรับไม่ได้", (await req("POST", "/api/collections/incoming/records", T(staff), incomingForm())).status, 400);
  r = await req("POST", "/api/collections/incoming/records", T(clerk), incomingForm());
  check("สารบรรณกลางลงทะเบียนรับ", [r.status, r.j?.status, r.j?.no, r.j?.toText, r.j?.files?.length], [200, "await_order", 1, "กองการศึกษา", 1]);
  const inc = r.j;
  const reg = (await req("GET", `/api/collections/register_entries/records?filter=${q(`incoming="${inc.id}"`)}`, T(clerk))).j.items[0];
  check("ทะเบียนรับ", [reg?.kind, reg?.no, reg?.action], ["receive", 1, "เสนอผู้บังคับบัญชา"]);
  check("ก่อนสั่งการแผนกยังไม่เห็น", (await req("GET", `/api/collections/incoming/records/${inc.id}`, T(staff))).status, 404);
  const iact = (u, action, extra = {}) => req("POST", `/api/org/incoming/${inc.id}/action`, T(u), { action, ...extra });
  check("สารบรรณกลางสั่งการไม่ได้", (await iact(clerk, "order", { order: "x", departments: [deps[1].id] })).status, 403);
  check("สั่งการต้องเลือกแผนก", (await iact(cmdr, "order", { order: "ดำเนินการ" })).status, 400);
  r = await iact(cmdr, "order", { order: "ดำเนินการ", departments: [deps[1].id, deps[2].id], dueDate: "2026-12-15 00:00:00.000Z" });
  check("ผู้บังคับบัญชาสั่งการ ๒ แผนก", [r.j?.status, r.j?.departments?.length], ["in_progress", 2]);
  check("สั่งการซ้ำไม่ได้", (await iact(cmdr, "note")).status, 400);
  check("แผนกที่ได้รับเห็น", (await req("GET", `/api/collections/incoming/records/${inc.id}`, T(staff))).status, 200);
  check("แผนกอื่นไม่เห็น", (await req("GET", `/api/collections/incoming/records/${inc.id}`, T(outsider))).status, 404);
  const asg = (await req("GET", `/api/collections/assignments/records?filter=${q(`incoming="${inc.id}"`)}`, T(clerk))).j.items;
  const a1 = asg.find(a => a.department === deps[1].id), a2 = asg.find(a => a.department === deps[2].id);
  check("หัวหน้าเห็นเฉพาะงานแผนกตัวเอง", (await req("GET", `/api/collections/assignments/records?filter=${q(`incoming="${inc.id}"`)}`, T(head))).j.items.length, 1);
  const aact = (u, aid, action, extra = {}) => req("POST", `/api/org/assignments/${aid}/action`, T(u), { action, ...extra });
  check("หัวหน้าแผนกอื่นมอบหมายไม่ได้", (await aact(head2, a1.id, "assign", { assignee: staff.record.id })).status, 403);
  check("มอบหมายข้ามแผนกไม่ได้", (await aact(head, a1.id, "assign", { assignee: other.record.id })).status, 400);
  check("หัวหน้ามอบหมาย", (await aact(head, a1.id, "assign", { assignee: staff.record.id })).j?.status, "assigned");
  check("คนอื่นรายงานแทนไม่ได้", (await aact(other, a2.id, "report", { result: "x" })).status, 403);
  check("รายงานต้องมีผล", (await aact(staff, a1.id, "report", {})).status, 400);
  check("ผู้รับผิดชอบรายงานผล", (await aact(staff, a1.id, "report", { result: "ส่งรายชื่อแล้ว" })).j?.status, "done");
  check("ยังไม่ครบทุกแผนก", (await req("GET", `/api/collections/incoming/records/${inc.id}`, T(clerk))).j.status, "in_progress");
  check("หัวหน้ารายงานเอง", (await aact(head2, a2.id, "report", { result: "ไม่มีผู้เข้ารับการอบรม" })).j?.status, "done");
  const done = (await req("GET", `/api/collections/incoming/records/${inc.id}`, T(clerk))).j;
  check("ครบแล้วปิดเรื่อง", [done.status, done.history.length], ["done", 5]);
  check("ทะเบียนรับอัปเดตการปฏิบัติ", (await req("GET", `/api/collections/register_entries/records/${reg.id}`, T(clerk))).j.action.endsWith("(ดำเนินการแล้ว)"), true);
  const fileUrl = `/api/files/incoming/${inc.id}/${inc.files[0]}`;
  check("ไฟล์สแกนเปิดไม่ได้ถ้าไม่มี token", (await fetch(B + fileUrl)).status, 404);
  const ft = (await req("POST", "/api/files/token", T(staff))).j.token;
  check("ไฟล์สแกนเปิดได้ด้วย token", (await fetch(B + fileUrl + "?token=" + ft)).status, 200);
  const inc2 = (await req("POST", "/api/collections/incoming/records", T(clerk), incomingForm({ subject: "แจ้งเพื่อทราบ" }))).j;
  check("เลขรับถัดไป", inc2.no, 2);
  r = await req("POST", `/api/org/incoming/${inc2.id}/action`, T(cmdr), { action: "note" });
  check("ทราบ ไม่ต้องปฏิบัติ", [r.j?.status, r.j?.order], ["noted", "ทราบ"]);

  // ---------- ผู้ใช้ ต้นแบบ หนังสือภายใน ----------
  group("ผู้ใช้ ต้นแบบ หนังสือภายใน");
  r = await req("POST", "/api/collections/users/records", T(admin), { email: "new@example.test", password: "firstpass123", passwordConfirm: "firstpass123", name: "ทดสอบ ใหม่", department: deps[4].id, role: "staff", verified: true });
  check("ผู้ดูแลเพิ่มผู้ใช้", r.status, 200);
  const nu = r.j;
  check("เจ้าหน้าที่เพิ่มผู้ใช้ไม่ได้", (await req("POST", "/api/collections/users/records", T(staff), { email: "y@example.test", password: "firstpass123", passwordConfirm: "firstpass123", role: "admin" })).status, 400);
  r = await req("PATCH", `/api/collections/users/records/${nu.id}`, T(admin), { role: "head", password: "secondpass123", passwordConfirm: "secondpass123" });
  check("ผู้ดูแลเปลี่ยนบทบาทและรหัสผ่าน", [r.status, r.j?.role], [200, "head"]);
  check("ใช้รหัสผ่านใหม่ได้", !!(await login("new@example.test", "secondpass123"))?.token, true);
  check("เจ้าหน้าที่ตั้งรหัสผ่านคนอื่นไม่ได้", (await req("PATCH", `/api/collections/users/records/${nu.id}`, T(staff), { password: "hackpass123", passwordConfirm: "hackpass123" })).status, 404);
  r = await req("POST", "/api/collections/templates/records", T(staff), { name: "ขออนุมัติเดินทาง", memo: { subject: "ขออนุมัติเดินทางไปราชการ" }, createdBy: staff.record.id });
  check("ต้นแบบใช้ทุกแผนก", r.status, 200);
  const tShared = r.j;
  r = await req("POST", "/api/collections/templates/records", T(staff), { name: "เฉพาะแผนก", memo: {}, department: deps[1].id, createdBy: staff.record.id });
  check("ต้นแบบเฉพาะแผนก", r.status, 200);
  const tDept = r.j;
  check("สร้างต้นแบบแทนแผนกอื่นไม่ได้", (await req("POST", "/api/collections/templates/records", T(other), { name: "y", memo: {}, department: deps[1].id, createdBy: other.record.id })).status, 400);
  check("แอบอ้างผู้สร้างไม่ได้", (await req("POST", "/api/collections/templates/records", T(other), { name: "y", memo: {}, createdBy: staff.record.id })).status, 400);
  check("แผนกอื่นเห็นต้นแบบทุกแผนก", (await req("GET", `/api/collections/templates/records/${tShared.id}`, T(other))).status, 200);
  check("แผนกอื่นไม่เห็นต้นแบบเฉพาะแผนก", (await req("GET", `/api/collections/templates/records/${tDept.id}`, T(other))).status, 404);
  check("คนอื่นลบต้นแบบไม่ได้", (await req("DELETE", `/api/collections/templates/records/${tShared.id}`, T(other))).status, 404);
  check("สารบรรณกลางลบต้นแบบได้", (await req("DELETE", `/api/collections/templates/records/${tDept.id}`, T(clerk))).status, 204);
  r = await req("POST", "/api/collections/documents/records", T(staff), { title: "ขอให้ส่งรายชื่อ", memo: { subject: "ขอให้ส่งรายชื่อครู" }, status: "draft", owner: staff.record.id, department: deps[1].id });
  const doc = r.j;
  for (const [u, a] of [[staff, "submit"], [head, "approve"], [clerk, "approve"], [cmdr, "sign"]]) await req("POST", `/api/org/documents/${doc.id}/action`, T(u), { action: a });
  r = await req("POST", `/api/org/documents/${doc.id}/action`, T(clerk), { action: "issue", toDepartments: [deps[2].id] });
  check("ออกเลขพร้อมส่งถึงแผนกภายใน", [r.status, r.j?.refNo], [200, "กห ๐๔๘๓.๑๒/๒"]);
  const ii = (await req("GET", `/api/collections/incoming/records?filter=${q(`document="${doc.id}"`)}`, T(clerk))).j.items[0];
  check("แผนกปลายทางได้หนังสือเข้า", [ii?.status, ii?.no, ii?.departments], ["in_progress", 3, [deps[2].id]]);
  check("แผนกปลายทางเปิดต้นฉบับได้", (await req("GET", `/api/collections/documents/records/${doc.id}`, T(other))).status, 200);
  check("แผนกปลายทางแก้ต้นฉบับไม่ได้", (await req("PATCH", `/api/collections/documents/records/${doc.id}`, T(other), { title: "x" })).status, 404);
  check("แผนกอื่นยังเปิดไม่ได้", (await req("GET", `/api/collections/documents/records/${doc.id}`, T(outsider))).status, 404);
} catch (err) {
  fails++;
  console.error("\nเกิดข้อผิดพลาดระหว่างทดสอบ:", err);
  console.error(pbLog.slice(-2000));
}
console.log(`\n${passes} ผ่าน, ${fails} ไม่ผ่าน`);
finish(fails ? 1 : 0);

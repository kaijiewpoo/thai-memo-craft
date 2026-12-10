/**
 * ทดสอบแบบองค์กรในเบราว์เซอร์ กับ PocketBase ฐานข้อมูลใหม่เปล่า (ใช้ผลจาก npm run build:org ใน server/pb_public)
 * ตั้งค่าครั้งแรก → หนังสือออกครบขั้นตอนพร้อมส่งถึงแผนกภายใน → หนังสือเข้าครบขั้นตอน → ทะเบียน งานค้าง ผู้ใช้
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { serverDir, startPocketBase } from "../../server/tests/pb.mjs";
import { createChecks, launchBrowser, sleep } from "./browser.mjs";

if (!fs.existsSync(path.join(serverDir, "pb_public/index.html"))) { console.error("ยังไม่มี server/pb_public ให้รัน npm run build:org ก่อน"); process.exit(2); }
const server = await startPocketBase(Number(process.env.E2E_PB_PORT || 8096));
const U = server.url;
const { group, check, fail, summary } = createChecks();
const b = await launchBrowser(Number(process.env.E2E_DEBUG_PORT || 9402));
const PW = "testpass123";
const api = async (method, p, token, body) => {
  const r = await fetch(U + p, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, j: await r.json().catch(() => null) };
};
const login = async (email, password = PW) => {
  await b.goto(U + "/", 1500);
  await b.js(`localStorage.clear(); 1`);
  await b.goto(U + "/", 2000);
  await b.fillSel("input[type=email]", email);
  await b.fillSel("input[type=password]", password);
  await b.click("เข้าสู่ระบบ", { wait: 2000 });
  await b.autoAnswer("แก้ชื่อเรื่องให้ชัด");
};
const status = () => b.js(`document.querySelector('[data-org-panel] span')?.textContent`);
const badge = () => b.js(`document.querySelector('h1')?.parentElement?.querySelector('span:last-child')?.textContent`);

try {
  // ---------- ตั้งค่าครั้งแรก ----------
  group("ตั้งค่าครั้งแรก");
  await b.goto(U + "/", 2500);
  check("หน้าตั้งค่าครั้งแรก", await b.has("ตั้งค่าระบบครั้งแรก"), true);
  await b.fill("unitPrefix", "กห 0483.12");
  await b.fill("rank", "ร.อ.");
  await b.fill("name", "ผู้ดูแล ระบบ");
  await b.fill("email", "admin@example.test");
  await b.fill("password", "adminpass123");
  await b.fill("password2", "adminpass123");
  await b.click("เริ่มใช้งาน", { wait: 2500 });
  check("เข้าระบบเป็นผู้ดูแล", await b.has("ผู้ดูแล ระบบ · ผู้ดูแลระบบ"), true);

  // ผู้ใช้ทดสอบ: สร้างผ่าน API ด้วยบัญชีผู้ดูแล (หน้า "ผู้ใช้" ตรวจแยกด้านล่าง)
  const adminTok = (await api("POST", "/api/collections/users/auth-with-password", null, { identity: "admin@example.test", password: "adminpass123" })).j.token;
  const deps = (await api("GET", "/api/collections/departments/records?sort=sort", adminTok)).j.items;
  const users = {};
  for (const [key, role, dep, name, position] of [
    ["staff", "staff", 1, "สมชาย ใจดี", "อจ.แผนกวิชา ส.วิทยุ"],
    ["head", "head", 1, "สมศักดิ์ เก่ง", "หน.แผนกวิชา ส.วิทยุ"],
    ["head2", "head", 2, "สมหมาย ตั้งใจ", "หน.แผนกวิชา ส.สาย"],
    ["clerk", "clerk", 0, "สมหญิง รักงาน", "เสมียน กบ.กศ."],
    ["cmdr", "commander", 0, "สมเกียรติ ผู้นำ", "หน.กศ."],
  ]) {
    const r = await api("POST", "/api/collections/users/records", adminTok, { email: `${key}@example.test`, password: PW, passwordConfirm: PW, role, department: deps[dep].id, name, rank: "ร.ท.", position, verified: true });
    if (r.status !== 200) throw new Error(`สร้างผู้ใช้ ${key} ไม่ได้: ${JSON.stringify(r.j)}`);
    users[key] = r.j;
  }

  // ---------- หนังสือออก ----------
  group("หนังสือออก");
  await login("staff@example.test", "x-wrong-pass");
  check("รหัสผ่านผิดมีข้อความแจ้ง", await b.has("อีเมลหรือรหัสผ่านไม่ถูกต้อง"), true);
  await login("staff@example.test");
  check("เข้าระบบ", await b.has("สมชาย ใจดี"), true);
  await b.click("+ ร่างหนังสือใหม่", { wait: 2500 });
  const docPath = await b.js(`location.pathname`);
  check("เปิดหน้าร่าง", [docPath.startsWith("/doc/"), await status()], [true, "ร่าง"]);
  check("ไม่มีช่องชั้นความลับ", await b.exists('[name="classification"]'), false);
  await b.fill("subject", "ขอให้ส่งรายชื่อครูฝึก 2569");
  await b.fill("salutation", "หน.กศ.");
  await sleep(2000);
  check("บันทึกอัตโนมัติ", await b.has("บันทึกอัตโนมัติแล้ว"), true);
  await b.click("ส่งตรวจ");
  check("ส่งตรวจแล้ว", await status(), "รอหัวหน้าแผนกตรวจ");
  check("ผู้ร่างแก้ไม่ได้ระหว่างตรวจ", await b.has("อ่านอย่างเดียว"), true);
  await login("head@example.test");
  await b.goto(U + docPath);
  await b.click("ส่งกลับให้แก้");
  check("หัวหน้าส่งกลับ", await status(), "ส่งกลับให้แก้");
  await login("staff@example.test");
  await b.goto(U + docPath);
  check("ผู้ร่างเห็นเหตุผล", await b.has("แก้ชื่อเรื่องให้ชัด"), true);
  await b.click("ส่งตรวจ");
  await login("head@example.test");
  await b.goto(U + docPath);
  await b.click("ตรวจผ่าน");
  check("หัวหน้าตรวจผ่าน", await status(), "รอสารบรรณกลางตรวจ");
  await login("clerk@example.test");
  await b.goto(U + docPath);
  await b.click("ตรวจผ่าน");
  await login("cmdr@example.test");
  await b.goto(U + docPath);
  await b.click("ลงนามแล้ว");
  check("ลงนามแล้ว", await status(), "ลงนามแล้ว รอออกเลข");
  await login("clerk@example.test");
  await b.goto(U + docPath);
  check("มีตัวเลือกส่งถึงแผนกภายใน", await b.exists("[data-to-depts]"), true);
  await b.js(`[...document.querySelectorAll('[data-to-depts] label')].find(l => l.textContent.includes('สาย')).querySelector('input').click(); 1`);
  await b.click("ออกเลขหนังสือ", { wait: 2000 });
  check("ออกเลขแล้ว", [await status(), await b.value('[name="referenceNumber"]')], ["ออกเลขแล้ว", "กห ๐๔๘๓.๑๒/๑"]);
  await b.select('[name="duplicateCopy"]', "1");
  await sleep(400);
  check("ลงชื่อผู้ร่างและผู้ตรวจในสำเนาคู่ฉบับ", [await b.value('[name="drafterTitle"]'), await b.value('[name="checkers"]')], ["อจ.แผนกวิชา ส.วิทยุ", "หน.แผนกวิชา ส.วิทยุ"]);
  await b.goto(U + "/register");
  check("ทะเบียนส่ง", await b.has("ขอให้ส่งรายชื่อครูฝึก ๒๕๖๙"), true);
  await login("head2@example.test");
  await b.goto(U + "/incoming");
  check("แผนกปลายทางได้หนังสือภายใน", await b.has("ขอให้ส่งรายชื่อครูฝึก ๒๕๖๙"), true);

  // ---------- หนังสือเข้า ----------
  group("หนังสือเข้า");
  const scan = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "saraban-scan-")), "scan.pdf");
  fs.writeFileSync(scan, "%PDF-1.4\n%test scan\n");
  await login("clerk@example.test");
  await b.goto(U + "/incoming");
  await b.click("+ ลงทะเบียนรับหนังสือ", { wait: 600 });
  await b.fill("refNo", "กห 0401/777");
  await b.fill("fromText", "กรมการทหารสื่อสาร");
  await b.fill("subject", "ขอข้อมูลครูฝึก");
  await b.setFiles('input[name="files"]', [scan]);
  await b.click("ลงทะเบียนรับ", { wait: 2000 });
  check("ลงทะเบียนรับแล้ว", [await b.has("ขอข้อมูลครูฝึก"), await b.has("กห ๐๔๐๑/๗๗๗")], [true, true]);
  await login("cmdr@example.test");
  await b.goto(U + "/incoming");
  check("ผู้บังคับบัญชามีงานรอ", await b.has("ขอข้อมูลครูฝึก"), true);
  await b.clickLink("ขอข้อมูลครูฝึก");
  await b.click("สั่งการ", { wait: 600 });
  check("สั่งการต้องเลือกแผนก", await b.has("ยังสั่งการไม่ได้"), true);
  await b.js(`[...document.querySelectorAll('[data-order-form] label')].find(l => l.textContent.includes('ประเภทวิทยุ')).querySelector('input').click(); 1`);
  await b.click("ดำเนินการและรายงานผล", { wait: 200 });
  await b.click("สั่งการ", { wait: 2000 });
  check("สั่งการแล้ว", await badge(), "กำลังปฏิบัติ");
  await login("head@example.test");
  await b.goto(U + "/incoming");
  await b.clickLink("ขอข้อมูลครูฝึก");
  await b.select('select[aria-label="ผู้รับผิดชอบ"]', users.staff.id);
  await b.click("มอบหมาย");
  check("มอบหมายแล้ว", await b.has("มอบหมายแล้ว"), true);
  await login("staff@example.test");
  await b.goto(U + "/incoming");
  await b.clickLink("ขอข้อมูลครูฝึก");
  await b.fillSel('input[aria-label="ผลการปฏิบัติ"]', "ส่งรายชื่อครูฝึก 3 นาย แล้ว");
  await b.click("รายงานผล");
  check("รายงานผลแล้ว ปิดเรื่อง", await badge(), "ปฏิบัติเสร็จแล้ว");
  const fileHref = await b.js(`[...document.querySelectorAll('dd a')].find(a => a.href.includes('/api/files/'))?.href`);
  check("เปิดไฟล์สแกนได้", await b.js(`fetch(${JSON.stringify(fileHref ?? "")}).then(r => r.status)`), 200);

  // ---------- ทะเบียน งานค้าง ผู้ใช้ ----------
  group("ทะเบียน งานค้าง ผู้ใช้");
  await login("clerk@example.test");
  await b.goto(U + "/register");
  await b.click("ทะเบียนหนังสือรับ");
  check("ทะเบียนรับมีทั้งหนังสือเข้าและหนังสือภายใน", [await b.has("ขอข้อมูลครูฝึก"), await b.has("ขอให้ส่งรายชื่อครูฝึก ๒๕๖๙")], [true, true]);
  await login("cmdr@example.test");
  await b.goto(U + "/reports");
  check("งานค้าง: หนังสือภายในที่ยังไม่รายงาน", await b.js(`document.querySelector('[data-report-in]')?.textContent.includes('ขอให้ส่งรายชื่อครูฝึก')`), true);
  await login("admin@example.test", "adminpass123");
  await b.goto(U + "/users");
  await b.click("+ เพิ่มผู้ใช้", { wait: 500 });
  await b.fill("email", "new@example.test");
  await b.fill("name", "ทดสอบ ใหม่");
  await b.fill("password", "newpass12345");
  await b.click("บันทึก");
  check("ผู้ดูแลเพิ่มผู้ใช้ในแอป", await b.exists('[data-user="new@example.test"]'), true);
  await login("new@example.test", "newpass12345");
  check("ผู้ใช้ใหม่เข้าระบบได้", await b.has("ทดสอบ ใหม่"), true);
  check("ไม่มีข้อผิดพลาดในหน้า", b.errors, []);
} catch (err) {
  fail();
  console.error("\nเกิดข้อผิดพลาดระหว่างทดสอบ:", err);
  console.error(server.log().slice(-1500));
}
await b.close();
await server.stop();
process.exit(summary() ? 1 : 0);

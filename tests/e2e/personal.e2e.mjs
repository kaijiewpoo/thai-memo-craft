/**
 * ทดสอบแบบบุคคลในเบราว์เซอร์ (ใช้ผลจาก npm run build ใน dist/)
 * กรอกหนังสือ บันทึกร่าง ออกเลขส่ง สำเนาคู่ฉบับ และจำนวนหน้าตอนพิมพ์ PDF
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createChecks, launchBrowser, sleep } from "./browser.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
if (!fs.existsSync(path.join(root, "dist/index.html"))) { console.error("ยังไม่มี dist/ ให้รัน npm run build ก่อน"); process.exit(2); }
const port = Number(process.env.E2E_PORT || 4173);
const URL = `http://127.0.0.1:${port}/`;
const preview = spawn(process.execPath, [path.join(root, "node_modules/vite/bin/vite.js"), "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: root, stdio: "ignore" });
for (let i = 0; i < 80; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* ยังไม่พร้อม */ } await sleep(250); }

const { group, check, fail, summary } = createChecks();
const b = await launchBrowser(Number(process.env.E2E_DEBUG_PORT || 9401));
try {
  group("กรอกและบันทึกร่าง");
  await b.goto(URL, 3000);
  await b.fill("subject", "ขอส่งแผนการฝึก 2569");
  await b.fill("salutation", "ผบ.ทบ.");
  await b.fill("signerPosition", "ผอ.กสบ.สบ.ทบ.");
  await sleep(1200);
  await b.goto(URL, 3000);
  check("ร่างยังอยู่หลังเปิดใหม่ และเป็นเลขไทย", await b.value('[name="subject"]'), "ขอส่งแผนการฝึก ๒๕๖๙");
  check("ไม่มีข้อผิดพลาดในหน้า", b.errors.length, 0);

  group("พิมพ์ PDF");
  check("หนังสือสั้นพิมพ์ ๑ หน้า", (await b.pdf()).pages, 1);

  group("ออกเลขหนังสือส่ง");
  await b.autoAnswer("กห 0421");
  check("มีปุ่มออกเลข", await b.click("ออกเลขหนังสือส่ง", { prefix: true, wait: 600 }), true);
  check("เลขที่หนังสือ", await b.value('[name="referenceNumber"]'), "กห ๐๔๒๑/๑");
  check("ลงทะเบียนส่ง", await b.js(`JSON.parse(localStorage.getItem('thai-memo-registers') || '[]').map(e => e.kind + e.no + ':' + e.refNo).join('|')`), "send1:กห ๐๔๒๑/๑");

  group("สำเนาคู่ฉบับ");
  await b.select('[name="duplicateCopy"]', "1");
  await sleep(400);
  check("ขึ้นคำว่าสำเนาคู่ฉบับ", await b.has("- สำเนาคู่ฉบับ -"), true);
  await b.fill("drafterTitle", "ร.ท. ผู้ร่าง");
  await b.fill("checkers", "หน.แผนก");
  await sleep(300);
  check("ลงชื่อด้านหน้า: ๑ หน้า", (await b.pdf()).pages, 1);
  await b.select('[name="reviewSide"]', "back");
  await sleep(400);
  check("ลงชื่อด้านหลัง: เพิ่มอีก ๑ หน้า", (await b.pdf()).pages, 2);
  check("มีหน้าด้านหลังสำหรับพิมพ์", await b.exists("[data-review-back]"), true);
  check("ไม่มีข้อผิดพลาดในหน้า", b.errors, []);
} catch (err) {
  fail();
  console.error("\nเกิดข้อผิดพลาดระหว่างทดสอบ:", err);
}
await b.close();
preview.kill();
process.exit(summary() ? 1 : 0);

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
  await b.fill("drafterTitle", "พ.ต.ผู้ร่าง ทดสอบ");
  await b.fill("typistTitle", "จ.ส.ต.ผู้พิมพ์ ทดสอบ");
  await b.fill("checkers", "พ.ต.ผู้ร่าง ทดสอบ");
  await sleep(300);
  // ชื่อ หน้าที่ (คนเดียวกันรวมเป็น ร่าง/ตรวจ) แล้วเดือนปีแบบย่อ
  check("ลงชื่อกำกับ: ชื่อ หน้าที่ เดือนปี", await b.js(`[...document.querySelectorAll('[data-review-lines] > span')].map(s => s.textContent.trim()).join("|")`),
    "พ.ต.ผู้ร่าง ทดสอบ|ร่าง/ตรวจ|" + await b.js(`document.querySelector('[data-review-lines] > span:nth-child(3)').textContent.trim()`) + "|จ.ส.ต.ผู้พิมพ์ ทดสอบ|พิมพ์/ทาน|" + await b.js(`document.querySelector('[data-review-lines] > span:nth-child(6)').textContent.trim()`));
  check("เดือนปีแบบย่อติดกัน เช่น ธ.ค.๖๙", /^\S+\.[๐-๙]{2}$/.test(await b.js(`document.querySelector('[data-review-lines] > span:nth-child(3)').textContent.trim()`)), true);
  check("ลงชื่อด้านหน้า: ๑ หน้า", (await b.pdf()).pages, 1);
  await b.select('[name="reviewSide"]', "back");
  await sleep(400);
  check("ลงชื่อด้านหลัง: เพิ่มอีก ๑ หน้า", (await b.pdf()).pages, 2);
  check("มีหน้าด้านหลังสำหรับพิมพ์", await b.exists("[data-review-back]"), true);

  group("ย่อหน้าเนื้อความ");
  const para = (i) => `[data-paragraphs="reason"] textarea:nth-child(${i + 1})`;
  const reason = () => b.value('textarea[name="reason"]');
  await b.focus(para(0));
  await b.type("กำลังพล จำนวน 2 นาย ดังนี้");
  await b.enter();
  await b.type("๑. จ.ส.อ. วรากร");
  await b.enter();
  check("Enter ขึ้นข้อถัดไปให้", await b.value(para(2)), "๒. ");
  await b.type("จ.ส.ท. ศุภกิตติ์");
  await b.enter();
  await b.enter();
  await b.type("รายละเอียดตามสิ่งที่ส่งมาด้วย");
  check("เนื้อความเป็นย่อหน้า และเลขไทย", await reason(), "กำลังพล จำนวน ๒ นาย ดังนี้\n๑. จ.ส.อ. วรากร\n๒. จ.ส.ท. ศุภกิตติ์\nรายละเอียดตามสิ่งที่ส่งมาด้วย");
  const indents = () => b.js(`(() => {
    const screen = [...document.querySelectorAll('[data-paragraphs="reason"] textarea')].map(t => Math.round(parseFloat(getComputedStyle(t).textIndent)));
    const print = [...document.querySelector('[data-paragraphs="reason"]').nextElementSibling.querySelectorAll('p')].map(p => p.style.textIndent);
    return { screen, print };
  })()`);
  const ind = await indents();
  check("ทุกย่อหน้าบนจอย่อหน้าเหมือนตอนพิมพ์ (2.5 ซม. = 94px)", [ind.screen, ind.print], [[94, 94, 94, 94], ["2.5cm", "2.5cm", "2.5cm", "2.5cm"]]);
  await b.js(`document.querySelector(${JSON.stringify(para(3))}).setSelectionRange(0, 0); 1`);
  await b.focus(para(3));
  await b.js(`document.activeElement.setSelectionRange(0, 0); 1`);
  await b.key("Backspace");
  check("Backspace ต้นย่อหน้ารวมกับย่อหน้าก่อน", (await reason()).split("\n").length, 3);
  await b.enter();
  check("Enter แยกกลับเป็นย่อหน้าเดิม", (await reason()).split("\n")[3], "รายละเอียดตามสิ่งที่ส่งมาด้วย");
  await b.js(`document.activeElement.setSelectionRange(0, 0); 1`);
  await b.key("Tab");
  check("Tab ใส่ระยะ ไม่ออกจากช่อง", [(await reason()).split("\n")[3].startsWith("\t"), await b.js(`document.activeElement.matches(${JSON.stringify(para(3))})`)], [true, true]);
  await sleep(1200);
  await b.goto(URL, 3000);
  check("ย่อหน้ายังอยู่หลังเปิดใหม่", (await reason()).split("\n").length, 4);

  group("เว้นเลขวัน");
  await b.js(`document.getElementById("date").click(); 1`);
  await sleep(500);
  await b.js(`[...document.querySelectorAll('[role="dialog"] button, [data-radix-popper-content-wrapper] button')].find(x => x.textContent.trim() === "15").click(); 1`);
  await sleep(400);
  check("มีวันที่ครบ", await b.js(`document.getElementById("date").textContent.trim().startsWith("๑๕")`), true);
  await b.js(`document.querySelector('input[name="leaveDayBlankPicker"]').click(); 1`);
  await sleep(400);
  check("เว้นเลขวัน: ช่องวันว่างตอนพิมพ์", await b.js(`(() => { const s = document.querySelector('#date [data-blank-day]'); return !!s && getComputedStyle(s).width !== "0px"; })()`), true);
  check("เดือนและปียังพิมพ์อยู่", await b.js(`document.getElementById("date").textContent.replace("วัน", "").trim().startsWith("๑๕")`), false);
  check("ไม่มีข้อผิดพลาดในหน้า", b.errors, []);
} catch (err) {
  fail();
  console.error("\nเกิดข้อผิดพลาดระหว่างทดสอบ:", err);
}
await b.close();
preview.kill();
process.exit(summary() ? 1 : 0);

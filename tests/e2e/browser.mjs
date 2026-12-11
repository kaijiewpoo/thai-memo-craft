/**
 * เครื่องมือทดสอบหน้าเว็บด้วย Chrome/Edge แบบไม่มีหน้าต่าง ผ่าน DevTools protocol (ไม่ต้องติดตั้งแพ็กเกจเพิ่ม)
 * กำหนดเบราว์เซอร์เองได้ด้วย BROWSER=<path>
 * ต้องใช้ Node 22 ขึ้นไป (มี WebSocket ในตัว)
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CANDIDATES = [
  process.env.BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/** ผลการตรวจ: นับผ่าน/ไม่ผ่าน และแสดงเป็นบรรทัด */
export const createChecks = () => {
  let passes = 0, fails = 0, section = "";
  return {
    group: (name) => { section = name; console.log(`\n# ${name}`); },
    check: (name, got, want) => {
      const ok = JSON.stringify(got) === JSON.stringify(want);
      if (ok) passes++; else fails++;
      console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}  [${section}]`}`);
    },
    fail: () => { fails++; },
    summary: () => { console.log(`\n${passes} ผ่าน, ${fails} ไม่ผ่าน`); return fails; },
  };
};

export const launchBrowser = async (debugPort) => {
  const bin = CANDIDATES.find(p => p && fs.existsSync(p));
  if (!bin) throw new Error("ไม่พบ Chrome หรือ Edge (กำหนด BROWSER=<path>)");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "saraban-browser-"));
  const proc = spawn(bin, ["--headless=new", "--no-sandbox", "--disable-gpu", "--no-first-run", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, "--window-size=1100,1400", "about:blank"], { stdio: "ignore" });
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    await sleep(250);
    try { target = (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find(t => t.type === "page"); } catch { /* ยังไม่พร้อม */ }
  }
  if (!target) throw new Error("เปิดเบราว์เซอร์ไม่ได้");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) pending.get(m.id)?.(m);
    else if (m.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 400));
  };
  const send = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send("Runtime.enable");
  await send("Page.enable");

  const js = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error(`JS: ${r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text}\n${expression.slice(0, 200)}`);
    return r.result?.result?.value;
  };
  const q = JSON.stringify;
  let promptAnswer = "";
  const b = {
    errors, send, js,
    /** เปิดหน้า และตั้ง confirm/prompt ให้ตอบเอง (prompt ตอบค่าล่าสุดที่ตั้งด้วย autoAnswer) */
    goto: async (url, wait = 2500) => { await send("Page.navigate", { url }); await sleep(wait); await b.autoAnswer(); },
    autoAnswer: (prompt) => { if (prompt !== undefined) promptAnswer = prompt; return js(`window.confirm = () => true; window.prompt = () => ${q(promptAnswer)}; 1`); },
    type: (text) => send("Input.insertText", { text }),
    focus: (sel) => js(`document.querySelector(${q(sel)}).focus(); 1`),
    /** พิมพ์ต่อท้ายช่องที่มี name นี้ (เหมือนผู้ใช้พิมพ์ ให้ React รับรู้) */
    fill: async (name, text) => { await b.focus(`[name="${name}"]`); await b.type(text); },
    fillSel: async (sel, text) => { await b.focus(sel); await b.type(text); },
    /** กดปุ่ม เช่น Backspace Delete Tab ArrowUp */
    key: async (key) => {
      const codes = { Backspace: 8, Tab: 9, Delete: 46, ArrowUp: 38, ArrowDown: 40 };
      await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code: key, windowsVirtualKeyCode: codes[key] });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode: codes[key] });
      await sleep(150);
    },
    enter: async () => {
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await sleep(100);
    },
    /** เลือกค่าใน select ที่ React ควบคุม */
    select: (sel, value) => js(`(() => { const s = document.querySelector(${q(sel)}); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${q(value)}); s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`),
    value: (sel) => js(`document.querySelector(${q(sel)})?.value`),
    /** กดปุ่มที่ข้อความตรงกัน (หรือขึ้นต้นด้วย เมื่อ prefix) คืน false ถ้าไม่พบ */
    click: async (text, { prefix = false, wait = 1500 } = {}) => {
      const ok = await js(`(() => { const t = ${q(text)}; const el = [...document.querySelectorAll('button')].find(x => ${prefix ? "x.textContent.trim().startsWith(t)" : "x.textContent.trim() === t"}); if (!el) return false; el.click(); return true; })()`);
      await sleep(wait);
      return ok;
    },
    clickLink: async (text, wait = 2000) => {
      const ok = await js(`(() => { const a = [...document.querySelectorAll('a')].find(x => x.textContent.includes(${q(text)})); if (!a) return false; a.click(); return true; })()`);
      await sleep(wait);
      return ok;
    },
    has: (text) => js(`document.body.innerText.includes(${q(text)})`),
    exists: (sel) => js(`!!document.querySelector(${q(sel)})`),
    setFiles: async (sel, files) => {
      const { root } = (await send("DOM.getDocument", { depth: -1, pierce: true })).result;
      const { nodeId } = (await send("DOM.querySelector", { nodeId: root.nodeId, selector: sel })).result;
      await send("DOM.setFileInputFiles", { nodeId, files });
    },
    /** พิมพ์เป็น PDF คืนจำนวนหน้าและ bytes */
    pdf: async () => {
      const r = await send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true });
      const buf = Buffer.from(r.result.data, "base64");
      const counts = [...buf.toString("latin1").matchAll(/\/Type\s*\/Pages\b[\s\S]*?\/Count\s+(\d+)/g)].map(m => Number(m[1]));
      return { pages: counts.length ? Math.max(...counts) : 0, buf };
    },
    screenshot: async (file) => { const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }); fs.writeFileSync(file, Buffer.from(r.result.data, "base64")); },
    close: async () => {
      try { ws.close(); } catch { /* ปิดแล้ว */ }
      // สั่งเบราว์เซอร์ปิดทั้งชุดผ่าน DevTools (บน Windows Edge แยกตัวจากโปรเซสที่เปิด จึง kill ตรง ๆ ไม่หมด)
      try {
        const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json();
        const bws = new WebSocket(webSocketDebuggerUrl);
        await new Promise((resolve, reject) => { bws.onopen = resolve; bws.onerror = reject; });
        bws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
        await sleep(800);
      } catch { /* ปิดไปแล้ว */ }
      proc.kill();
      await sleep(300); try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* ยังถูกใช้อยู่ */ } },
  };
  return b;
};

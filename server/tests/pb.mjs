/** เปิด PocketBase ชั่วคราวกับฐานข้อมูลใหม่เปล่า ใช้ในการทดสอบ */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const startPocketBase = async (port) => {
  const bin = process.env.PB_BIN || ["pocketbase.exe", "pocketbase"].map(f => path.join(serverDir, f)).find(fs.existsSync);
  if (!bin) throw new Error("ไม่พบ pocketbase ใน server/ (หรือกำหนด PB_BIN)");
  const url = `http://127.0.0.1:${port}`;
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "saraban-test-"));
  fs.mkdirSync(path.join(serverDir, "pb_public"), { recursive: true });
  const proc = spawn(bin, ["serve", "--http", `127.0.0.1:${port}`, "--dir", dataDir,
    "--hooksDir", path.join(serverDir, "pb_hooks"), "--migrationsDir", path.join(serverDir, "pb_migrations"), "--publicDir", path.join(serverDir, "pb_public")], { stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  proc.stdout.on("data", d => { log += d; });
  proc.stderr.on("data", d => { log += d; });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(url + "/api/health")).ok) break; } catch { /* ยังไม่พร้อม */ }
    await new Promise(r => setTimeout(r, 250));
  }
  const stop = async () => {
    proc.kill();
    await new Promise(r => setTimeout(r, 500));
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch { /* ไฟล์อาจยังถูกเปิดอยู่ */ }
  };
  return { url, stop, log: () => log };
};

/// <reference path="../pb_data/types.d.ts" />

/**
 * ตั้งค่าครั้งแรก: ยังไม่มีผู้ใช้ในระบบ ให้สร้างผู้ดูแลระบบคนแรกจากหน้าเว็บได้
 * ทำได้เฉพาะจากเครื่องแม่ข่ายเอง (http://localhost:8090) และทำได้ครั้งเดียว
 * ผู้ดูแลคนแรกได้บัญชี superuser ของ PocketBase ด้วยอีเมลและรหัสผ่านเดียวกัน (ใช้เปิดหน้า /_/)
 *
 * GET  /api/org/setup  { needed, local, departments, unitName }
 * POST /api/org/setup  { email, password, name, rank, position, department, unitName, unitPrefix }
 */

// ไม่ใช้หน้าติดตั้งของ PocketBase (หน้าสร้าง superuser ที่เด้งขึ้นมาเองตอนเปิดครั้งแรก)
// เพราะหน้าตั้งค่าครั้งแรกของแอปสร้าง superuser ให้อยู่แล้ว
$app.onServe().bindFunc((e) => {
  e.installerFunc = null;
  if ($app.countRecords("users") === 0) {
    console.log("ยังไม่ได้ตั้งค่าระบบ: เปิด http://localhost:8090 ที่เครื่องนี้เพื่อตั้งค่าครั้งแรก");
  }
  e.next();
});

routerAdd("GET", "/api/org/setup", (e) => {
  // เครื่องเดียวกัน: 127.x.x.x หรือ ::1 (PocketBase ส่ง IPv6 มาแบบเต็ม เช่น 0000:...:0001)
  const isLoopback = (ip) => /^127\./.test(ip) || /^(0*:)+0*1$/.test(ip) || /^(0*:)+ffff:(127\.|7f)/i.test(ip);
  const local = isLoopback(e.realIP());
  const needed = $app.countRecords("users") === 0;
  const out = { needed, local, departments: [], unitName: "" };
  if (needed) {
    out.departments = $app.findRecordsByFilter("departments", "id != ''", "sort", 100, 0).map((d) => ({ id: d.id, name: d.getString("name") }));
    const s = $app.findRecordsByFilter("org_settings", "id != ''", "", 1, 0)[0];
    out.unitName = s ? s.getString("unitName") : "";
  }
  return e.json(200, out);
});

routerAdd("POST", "/api/org/setup", (e) => {
  const THAI = "๐๑๒๓๔๕๖๗๘๙";
  const thai = (s) => String(s).replace(/[0-9]/g, (d) => THAI[Number(d)]);
  // เครื่องเดียวกัน: 127.x.x.x หรือ ::1 (PocketBase ส่ง IPv6 มาแบบเต็ม เช่น 0000:...:0001)
  const isLoopback = (ip) => /^127\./.test(ip) || /^(0*:)+0*1$/.test(ip) || /^(0*:)+ffff:(127\.|7f)/i.test(ip);
  if (!isLoopback(e.realIP())) throw new ForbiddenError("ตั้งค่าครั้งแรกได้เฉพาะที่เครื่องแม่ข่าย (เปิด http://localhost:8090 ที่เครื่องนั้น)");
  const body = e.requestInfo().body || {};
  const email = String(body.email || "").trim();
  const password = String(body.password || "");
  const name = String(body.name || "").trim();
  if (!email || !name) throw new BadRequestError("กรอกอีเมลและชื่อ สกุล");
  if (password.length < 8) throw new BadRequestError("รหัสผ่านต้องยาวอย่างน้อย ๘ ตัวอักษร");

  $app.runInTransaction((txApp) => {
    if (txApp.countRecords("users") > 0) throw new BadRequestError("ตั้งค่าครั้งแรกไปแล้ว");
    const dept = txApp.findRecordById("departments", String(body.department || ""));
    const u = new Record(txApp.findCollectionByNameOrId("users"));
    u.set("email", email);
    u.setPassword(password);
    u.set("verified", true);
    u.set("name", name);
    u.set("rank", String(body.rank || "").trim());
    u.set("position", String(body.position || "").trim());
    u.set("department", dept.id);
    u.set("role", "admin");
    txApp.save(u);

    // ยังไม่มี superuser จริง (มีแต่บัญชีชั่วคราว __pbinstaller... จากรุ่นก่อนที่ยังเปิดหน้าติดตั้งของ PocketBase หรือไม่มีเลย)
    const supers = txApp.findRecordsByFilter("_superusers", "id != ''", "", 100, 0);
    if (supers.every((r) => r.getString("email").indexOf("__pbinstaller") === 0)) {
      const su = new Record(txApp.findCollectionByNameOrId("_superusers"));
      su.set("email", email);
      su.setPassword(password);
      txApp.save(su);
    }

    const s = txApp.findRecordsByFilter("org_settings", "id != ''", "", 1, 0)[0];
    if (s) {
      if (String(body.unitName || "").trim()) s.set("unitName", String(body.unitName).trim());
      if (String(body.unitPrefix || "").trim()) s.set("unitPrefix", thai(String(body.unitPrefix).trim()));
      txApp.save(s);
    }
  });
  // หลังบันทึกแล้วจึงลบได้ (PocketBase ไม่ให้ลบ superuser คนสุดท้าย)
  for (const r of $app.findRecordsByFilter("_superusers", "email ~ '__pbinstaller'", "", 100, 0)) {
    if ($app.countRecords("_superusers") > 1) $app.delete(r);
  }
  return e.json(200, { ok: true });
});

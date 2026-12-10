/// <reference path="../pb_data/types.d.ts" />

/**
 * หนังสือเข้า (ระยะที่ ๒)
 *
 * ลงทะเบียนรับ: สารบรรณกลางสร้าง incoming (แนบไฟล์สแกนได้) ระบบให้เลขทะเบียนรับถัดไปของปีปฏิทิน
 *   และลงทะเบียนรับกลางให้ในคราวเดียว
 *
 * POST /api/org/incoming/{id}/action
 *   order  ผู้บังคับบัญชาสั่งการ  { order, departments: [id], dueDate? }  await_order → in_progress
 *   note   ผู้บังคับบัญชา "ทราบ"  { order? }                              await_order → noted
 *
 * POST /api/org/assignments/{id}/action
 *   assign  หัวหน้าแผนกมอบหมายผู้รับผิดชอบในแผนก  { assignee }   pending|assigned → assigned
 *   report  ผู้รับผิดชอบหรือหัวหน้าแผนกรายงานผล   { result }     pending|assigned → done
 *           ทุกแผนกรายงานแล้ว หนังสือเข้าเป็น done
 *
 * ช่อง "การปฏิบัติ" ในทะเบียนรับอัปเดตตามการสั่งการและผลการปฏิบัติ
 */

onRecordCreateRequest((e) => {
  const THAI = "๐๑๒๓๔๕๖๗๘๙";
  const thai = (s) => String(s).replace(/[0-9]/g, (d) => THAI[Number(d)]);
  const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const user = e.auth;
  const now = new Date();
  const year = now.getFullYear() + 543;
  const last = $app.findRecordsByFilter("incoming", "year = {:year}", "-no", 1, 0, { year });
  const lastReg = $app.findRecordsByFilter("register_entries", "kind = 'receive' && year = {:year}", "-no", 1, 0, { year });
  const no = Math.max(last.length ? last[0].getInt("no") : 0, lastReg.length ? lastReg[0].getInt("no") : 0) + 1;
  const r = e.record;
  const name = [user.getString("rank"), user.getString("name")].filter(Boolean).join(" ");
  r.set("year", year);
  r.set("no", no);
  r.set("status", "await_order");
  r.set("createdBy", user.id);
  r.set("departments", []);
  r.set("order", "");
  r.set("history", [{ at: now.toISOString(), by: user.id, name, action: "register", note: "" }]);
  if (!r.getString("toText")) {
    const s = $app.findRecordsByFilter("org_settings", "id != ''", "", 1, 0)[0];
    r.set("toText", s ? s.getString("unitName") : "");
  }
  e.next();

  const t = new Date(now.getTime() + 7 * 3600 * 1000);
  const entry = new Record($app.findCollectionByNameOrId("register_entries"));
  entry.set("kind", "receive");
  entry.set("year", year);
  entry.set("no", no);
  entry.set("refNo", r.getString("refNo"));
  entry.set("docDate", r.getString("docDate") || thai(`${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${String(t.getUTCFullYear() + 543).slice(-2)}`));
  entry.set("fromText", r.getString("fromText"));
  entry.set("toText", r.getString("toText"));
  entry.set("subject", r.getString("subject"));
  entry.set("action", "เสนอผู้บังคับบัญชา");
  entry.set("incoming", r.id);
  entry.set("createdBy", user.id);
  $app.save(entry);
}, "incoming");

routerAdd("POST", "/api/org/incoming/{id}/action", (e) => {
  const readJson = (record, key, fallback) => {
    const raw = record.getString(key);
    if (!raw || raw === "null") return fallback;
    try { return JSON.parse(raw); } catch (_) { return fallback; }
  };
  const user = e.auth;
  if (user.getString("role") !== "commander") throw new ForbiddenError("สั่งการได้เฉพาะผู้บังคับบัญชา");
  const body = e.requestInfo().body || {};
  const action = String(body.action || "");
  const order = String(body.order || "").trim();
  const name = [user.getString("rank"), user.getString("name")].filter(Boolean).join(" ");

  let result;
  $app.runInTransaction((txApp) => {
    const inc = txApp.findRecordById("incoming", e.request.pathValue("id"));
    if (inc.getString("status") !== "await_order") throw new BadRequestError("หนังสือนี้สั่งการแล้ว");
    const now = new Date();
    let actionText = "";
    if (action === "order") {
      const deptIds = Array.isArray(body.departments) ? body.departments.map(String) : [];
      if (!deptIds.length) throw new BadRequestError("เลือกแผนกที่ให้ปฏิบัติอย่างน้อย ๑ แผนก");
      if (!order) throw new BadRequestError("ระบุข้อความสั่งการ");
      const names = [];
      const assignments = txApp.findCollectionByNameOrId("assignments");
      for (const id of deptIds) {
        const dept = txApp.findRecordById("departments", id);
        names.push(dept.getString("short") || dept.getString("name"));
        const a = new Record(assignments);
        a.set("incoming", inc.id);
        a.set("department", dept.id);
        a.set("status", "pending");
        txApp.save(a);
      }
      inc.set("departments", deptIds);
      inc.set("status", "in_progress");
      if (body.dueDate) inc.set("dueDate", String(body.dueDate));
      actionText = `${order} → ${names.join(", ")}`;
    } else if (action === "note") {
      inc.set("status", "noted");
      actionText = order || "ทราบ";
    } else {
      throw new BadRequestError("ไม่รู้จักคำสั่ง " + action);
    }
    inc.set("order", actionText);
    inc.set("orderBy", user.id);
    inc.set("orderedAt", now.toISOString());
    const history = readJson(inc, "history", []);
    history.push({ at: now.toISOString(), by: user.id, name, action, note: actionText });
    inc.set("history", history);
    txApp.save(inc);
    const entry = txApp.findRecordsByFilter("register_entries", "incoming = {:id}", "", 1, 0, { id: inc.id })[0];
    if (entry) {
      entry.set("action", actionText);
      txApp.save(entry);
    }
    result = inc;
  });
  return e.json(200, result);
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/org/assignments/{id}/action", (e) => {
  const readJson = (record, key, fallback) => {
    const raw = record.getString(key);
    if (!raw || raw === "null") return fallback;
    try { return JSON.parse(raw); } catch (_) { return fallback; }
  };
  const user = e.auth;
  const role = user.getString("role");
  const body = e.requestInfo().body || {};
  const action = String(body.action || "");
  const name = [user.getString("rank"), user.getString("name")].filter(Boolean).join(" ");

  let result;
  $app.runInTransaction((txApp) => {
    const a = txApp.findRecordById("assignments", e.request.pathValue("id"));
    const status = a.getString("status");
    const isHead = role === "head" && a.getString("department") === user.getString("department");
    if (status === "done") throw new BadRequestError("งานนี้รายงานผลแล้ว");
    const inc = txApp.findRecordById("incoming", a.getString("incoming"));
    const history = readJson(inc, "history", []);
    const dept = txApp.findRecordById("departments", a.getString("department"));
    const deptName = dept.getString("short") || dept.getString("name");
    const now = new Date();

    if (action === "assign") {
      if (!isHead) throw new ForbiddenError("มอบหมายได้เฉพาะหัวหน้าแผนกนั้น");
      const assignee = txApp.findRecordById("users", String(body.assignee || ""));
      if (assignee.getString("department") !== a.getString("department")) throw new BadRequestError("ผู้รับผิดชอบต้องอยู่ในแผนกเดียวกัน");
      a.set("assignee", assignee.id);
      a.set("status", "assigned");
      const who = [assignee.getString("rank"), assignee.getString("name")].filter(Boolean).join(" ");
      history.push({ at: now.toISOString(), by: user.id, name, action: "assign", note: `${deptName}: มอบหมาย ${who}` });
    } else if (action === "report") {
      const isAssignee = a.getString("assignee") === user.id;
      if (!isHead && !isAssignee) throw new ForbiddenError("รายงานผลได้เฉพาะผู้รับผิดชอบหรือหัวหน้าแผนกนั้น");
      const res = String(body.result || "").trim();
      if (!res) throw new BadRequestError("ระบุผลการปฏิบัติ");
      a.set("status", "done");
      a.set("result", res);
      a.set("doneBy", user.id);
      a.set("doneAt", now.toISOString());
      history.push({ at: now.toISOString(), by: user.id, name, action: "report", note: `${deptName}: ${res}` });
    } else {
      throw new BadRequestError("ไม่รู้จักคำสั่ง " + action);
    }
    txApp.save(a);

    // ทุกแผนกรายงานแล้ว ปิดเรื่อง
    const open = txApp.findRecordsByFilter("assignments", "incoming = {:id} && status != 'done'", "", 1, 0, { id: inc.id });
    if (!open.length) {
      inc.set("status", "done");
      const entry = txApp.findRecordsByFilter("register_entries", "incoming = {:id}", "", 1, 0, { id: inc.id })[0];
      if (entry) {
        entry.set("action", `${inc.getString("order")} (ดำเนินการแล้ว)`);
        txApp.save(entry);
      }
    }
    inc.set("history", history);
    txApp.save(inc);
    result = a;
  });
  return e.json(200, result);
}, $apis.requireAuth("users"));

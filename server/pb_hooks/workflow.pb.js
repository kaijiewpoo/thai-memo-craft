/// <reference path="../pb_data/types.d.ts" />

/**
 * ขั้นตอนหนังสือออก: POST /api/org/documents/{id}/action  body { action, note }
 *
 *   submit   ผู้ร่างส่งตรวจ        draft|returned → review_head (หัวหน้าแผนกร่างเอง → review_clerk, สารบรรณร่างเอง → sign)
 *   approve  หัวหน้าแผนกผ่าน       review_head → review_clerk (ลงชื่อเป็นผู้ตรวจในสำเนาคู่ฉบับ)
 *            สารบรรณกลางผ่าน      review_clerk → sign
 *   return   ผู้ที่ถือเรื่องส่งกลับให้แก้ (ต้องมีเหตุผล) → returned
 *   sign     ผู้บังคับบัญชาลงนาม   sign → signed
 *   issue    สารบรรณกลางออกเลข    signed → issued ลงทะเบียนส่งกลางด้วยเลขถัดไปของปีปฏิทิน
 *
 * ทุกขั้นบันทึกลงประวัติ (history) ว่าใครทำอะไรเมื่อไร
 * หมายเหตุ: ใน pb_hooks ตัวแปรนอก handler ใช้ข้างในไม่ได้ จึงเขียนฟังก์ชันช่วยไว้ใน handler
 */
routerAdd("POST", "/api/org/documents/{id}/action", (e) => {
  const THAI = "๐๑๒๓๔๕๖๗๘๙";
  const thai = (s) => String(s).replace(/[0-9]/g, (d) => THAI[Number(d)]);
  const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  // วันที่แบบย่อ เช่น ๑๐ ธ.ค. ๖๙ (ตามเวลาประเทศไทย)
  const shortDate = (d) => {
    const t = new Date(d.getTime() + 7 * 3600 * 1000);
    return thai(`${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${String(t.getUTCFullYear() + 543).slice(-2)}`);
  };
  const readJson = (record, key, fallback) => {
    const raw = record.getString(key);
    if (!raw || raw === "null") return fallback;
    try { return JSON.parse(raw); } catch (_) { return fallback; }
  };

  const id = e.request.pathValue("id");
  const body = e.requestInfo().body || {};
  const action = String(body.action || "");
  const note = String(body.note || "").trim();
  const user = e.auth;
  const role = user.getString("role");
  const userDept = user.getString("department");
  const userName = [user.getString("rank"), user.getString("name")].filter(Boolean).join(" ");
  // ชื่อในช่องลงชื่อกำกับสำเนาคู่ฉบับ: ยศติดชื่อ เช่น ร.ท.สมชาย ใจดี
  const reviewName = user.getString("rank") + user.getString("name");

  let result;
  $app.runInTransaction((txApp) => {
    const doc = txApp.findRecordById("documents", id);
    const status = doc.getString("status");
    const isOwner = doc.getString("owner") === user.id;
    const sameDept = doc.getString("department") === userDept;
    const memo = readJson(doc, "memo", {});
    let next = "";

    if (action === "submit") {
      if (!isOwner || (status !== "draft" && status !== "returned")) throw new ForbiddenError("ส่งตรวจได้เฉพาะผู้ร่าง เมื่อหนังสืออยู่ในขั้นร่างหรือถูกส่งกลับ");
      next = role === "head" ? "review_clerk" : role === "clerk" ? "sign" : "review_head";
      if (!memo.drafterTitle) memo.drafterTitle = reviewName;
    } else if (action === "approve") {
      if (status === "review_head" && role === "head" && sameDept) {
        next = "review_clerk";
        const checker = reviewName;
        const lines = String(memo.checkers || "").split("\n").filter(Boolean);
        if (!lines.includes(checker)) lines.push(checker);
        memo.checkers = lines.join("\n");
      } else if (status === "review_clerk" && role === "clerk") {
        next = "sign";
      } else {
        throw new ForbiddenError("คุณไม่ใช่ผู้ตรวจหนังสือในขั้นนี้");
      }
    } else if (action === "return") {
      const holds = (status === "review_head" && role === "head" && sameDept) || (status === "review_clerk" && role === "clerk") || (status === "sign" && role === "commander");
      if (!holds) throw new ForbiddenError("คุณไม่ใช่ผู้ถือเรื่องในขั้นนี้");
      if (!note) throw new BadRequestError("ระบุเหตุผลที่ส่งกลับ");
      next = "returned";
    } else if (action === "sign") {
      if (status !== "sign" || role !== "commander") throw new ForbiddenError("ลงนามได้เฉพาะผู้บังคับบัญชา เมื่อหนังสืออยู่ในขั้นเสนอลงนาม");
      next = "signed";
    } else if (action === "issue") {
      if (status !== "signed" || role !== "clerk") throw new ForbiddenError("ออกเลขได้เฉพาะสารบรรณกลาง หลังผู้บังคับบัญชาลงนามแล้ว");
      if (memo.classification) throw new BadRequestError("หนังสือที่มีชั้นความลับต้องลงทะเบียนแยกตามระเบียบ");
      const settings = txApp.findRecordsByFilter("org_settings", "id != ''", "", 1, 0)[0];
      const prefix = settings ? settings.getString("unitPrefix").trim() : "";
      if (!prefix) throw new BadRequestError("ยังไม่ได้ตั้งรหัสหน่วย (เช่น กห ๐๔๒๑) ที่หน้าทะเบียนกลาง");
      const now = new Date();
      const year = now.getFullYear() + 543;
      const last = txApp.findRecordsByFilter("register_entries", "kind = 'send' && year = {:year}", "-no", 1, 0, { year });
      const no = last.length ? last[0].getInt("no") + 1 : 1;
      const refNo = `${thai(prefix)}/${thai(no)}`;
      memo.referenceNumber = refNo;
      if (!memo.date) memo.date = now.toISOString();
      const entry = new Record(txApp.findCollectionByNameOrId("register_entries"));
      entry.set("kind", "send");
      entry.set("year", year);
      entry.set("no", no);
      entry.set("refNo", refNo);
      entry.set("docDate", shortDate(new Date(memo.date)));
      entry.set("fromText", memo.signMode && memo.principalPosition ? memo.principalPosition : memo.signerPosition || memo.sealUnit || memo.orderIssuer || "");
      entry.set("toText", memo.salutation || "");
      entry.set("subject", memo.subject || "");
      entry.set("department", doc.getString("department"));
      entry.set("document", doc.id);
      entry.set("createdBy", user.id);
      txApp.save(entry);
      doc.set("refNo", refNo);
      doc.set("registerNo", no);
      doc.set("issuedAt", now.toISOString());
      next = "issued";

      // หนังสือภายใน: ส่งถึงแผนกในหน่วยโดยตรง ลงทะเบียนรับให้ และแผนกปฏิบัติตามขั้นตอนหนังสือเข้า
      const toDepts = Array.isArray(body.toDepartments) ? body.toDepartments.map(String).filter(Boolean) : [];
      if (toDepts.length) {
        const lastInc = txApp.findRecordsByFilter("incoming", "year = {:year}", "-no", 1, 0, { year });
        const lastRec = txApp.findRecordsByFilter("register_entries", "kind = 'receive' && year = {:year}", "-no", 1, 0, { year });
        const recvNo = Math.max(lastInc.length ? lastInc[0].getInt("no") : 0, lastRec.length ? lastRec[0].getInt("no") : 0) + 1;
        const fromDept = txApp.findRecordById("departments", doc.getString("department"));
        const fromText = fromDept.getString("short") || fromDept.getString("name");
        const names = [];
        for (const d of toDepts) {
          const dep = txApp.findRecordById("departments", d);
          names.push(dep.getString("short") || dep.getString("name"));
        }
        const orderText = `หนังสือภายใน ส่งถึง ${names.join(", ")}`;
        const inc = new Record(txApp.findCollectionByNameOrId("incoming"));
        inc.set("year", year);
        inc.set("no", recvNo);
        inc.set("refNo", refNo);
        inc.set("docDate", shortDate(new Date(memo.date)));
        inc.set("fromText", fromText);
        inc.set("toText", names.join(", "));
        inc.set("subject", memo.subject || "");
        inc.set("urgency", memo.urgency || "");
        inc.set("status", "in_progress");
        inc.set("order", orderText);
        inc.set("orderBy", user.id);
        inc.set("orderedAt", now.toISOString());
        inc.set("departments", toDepts);
        inc.set("document", doc.id);
        inc.set("createdBy", user.id);
        inc.set("history", [{ at: now.toISOString(), by: user.id, name: userName, action: "register", note: orderText }]);
        txApp.save(inc);
        const asgCol = txApp.findCollectionByNameOrId("assignments");
        for (const d of toDepts) {
          const a = new Record(asgCol);
          a.set("incoming", inc.id);
          a.set("department", d);
          a.set("status", "pending");
          txApp.save(a);
        }
        const recv = new Record(txApp.findCollectionByNameOrId("register_entries"));
        recv.set("kind", "receive");
        recv.set("year", year);
        recv.set("no", recvNo);
        recv.set("refNo", refNo);
        recv.set("docDate", shortDate(new Date(memo.date)));
        recv.set("fromText", fromText);
        recv.set("toText", names.join(", "));
        recv.set("subject", memo.subject || "");
        recv.set("action", orderText);
        recv.set("incoming", inc.id);
        recv.set("createdBy", user.id);
        txApp.save(recv);
        entry.set("toText", [entry.getString("toText"), names.join(", ")].filter(Boolean).join(" / "));
        txApp.save(entry);
      }
    } else {
      throw new BadRequestError("ไม่รู้จักคำสั่ง " + action);
    }

    const history = readJson(doc, "history", []);
    history.push({ at: new Date().toISOString(), by: user.id, name: userName, action, from: status, to: next, note });
    doc.set("history", history);
    doc.set("memo", memo);
    doc.set("status", next);
    txApp.save(doc);
    result = doc;
  });
  return e.json(200, result);
}, $apis.requireAuth("users"));

/** หนังสือที่มีชั้นความลับไม่เก็บในระบบ (เหมือนแบบบุคคล) */
onRecordCreateRequest((e) => {
  let memo = {};
  try { memo = JSON.parse(e.record.getString("memo") || "{}") || {}; } catch (_) {}
  if (memo.classification) throw new BadRequestError("หนังสือที่มีชั้นความลับไม่เก็บในระบบ");
  e.next();
}, "documents");

onRecordUpdateRequest((e) => {
  let memo = {};
  try { memo = JSON.parse(e.record.getString("memo") || "{}") || {}; } catch (_) {}
  if (memo.classification) throw new BadRequestError("หนังสือที่มีชั้นความลับไม่เก็บในระบบ");
  e.next();
}, "documents");

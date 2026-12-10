/// <reference path="../pb_data/types.d.ts" />

/**
 * แบบองค์กร ระยะที่ ๑: ผู้ใช้ตามบทบาท แผนก หนังสือออกตามขั้นตอน และทะเบียนกลาง
 *
 * บทบาท (users.role)
 *   staff     เจ้าหน้าที่ ร่างหนังสือ
 *   head      หัวหน้าแผนก ตรวจหนังสือของแผนกตัวเอง
 *   clerk     สารบรรณกลาง ตรวจรูปแบบ ออกเลข ดูแลทะเบียน
 *   commander ผู้บังคับบัญชา ลงนาม
 *   admin     ผู้ดูแลระบบ จัดการผู้ใช้
 *
 * สถานะหนังสือ (documents.status)
 *   draft → review_head → review_clerk → sign → signed → issued
 *   ผู้ตรวจหรือผู้ลงนามส่งกลับได้ → returned → (ผู้ร่างแก้แล้วส่งใหม่)
 * การเปลี่ยนสถานะทำผ่าน POST /api/org/documents/{id}/action เท่านั้น (pb_hooks/workflow.pb.js)
 */
migrate((app) => {
  const auth = '@request.auth.id != ""';
  const isRole = (...roles) => "(" + roles.map((r) => `@request.auth.role = "${r}"`).join(" || ") + ")";

  // แผนก ตามผังกองการศึกษา
  const departments = new Collection({
    type: "base",
    name: "departments",
    listRule: auth,
    viewRule: auth,
    fields: [
      { name: "name", type: "text", required: true },
      { name: "short", type: "text" },
      { name: "sort", type: "number" },
    ],
  });
  app.save(departments);

  // ค่าตั้งของหน่วย (มีระเบียนเดียว)
  const settings = new Collection({
    type: "base",
    name: "org_settings",
    listRule: auth,
    viewRule: auth,
    updateRule: isRole("clerk", "admin"),
    fields: [
      { name: "unitName", type: "text" },
      // รหัสตัวพยัญชนะและเลขประจำส่วนราชการ ใช้ออกเลข "ที่ <unitPrefix>/<เลขทะเบียนส่ง>"
      { name: "unitPrefix", type: "text" },
    ],
  });
  app.save(settings);

  // ผู้ใช้: ยศ ตำแหน่ง แผนก บทบาท ผู้ใช้แก้บทบาทและแผนกของตัวเองไม่ได้
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new TextField({ name: "rank" }));
  users.fields.add(new TextField({ name: "position" }));
  users.fields.add(new RelationField({ name: "department", collectionId: departments.id, maxSelect: 1 }));
  users.fields.add(new SelectField({ name: "role", values: ["staff", "head", "clerk", "commander", "admin"], maxSelect: 1, required: true }));
  users.listRule = auth;
  users.viewRule = auth;
  users.createRule = isRole("admin");
  users.updateRule = `${isRole("admin")} || (id = @request.auth.id && @request.body.role:isset = false && @request.body.department:isset = false)`;
  users.deleteRule = isRole("admin");
  app.save(users);

  // หนังสือ
  const canSee = `${auth} && (owner = @request.auth.id || ${isRole("clerk", "commander", "admin")} || (@request.auth.role = "head" && department = @request.auth.department))`;
  const workflowFields = ["status", "owner", "department", "history", "refNo", "registerNo", "issuedAt"];
  const noWorkflowChange = workflowFields.map((f) => `@request.body.${f}:isset = false`).join(" && ");
  const holder = `((owner = @request.auth.id && (status = "draft" || status = "returned")) || (status = "review_head" && @request.auth.role = "head" && department = @request.auth.department) || (status = "review_clerk" && @request.auth.role = "clerk"))`;
  const documents = new Collection({
    type: "base",
    name: "documents",
    listRule: canSee,
    viewRule: canSee,
    createRule: `${auth} && owner = @request.auth.id && department = @request.auth.department && status = "draft" && @request.body.history:isset = false && @request.body.refNo:isset = false && @request.body.registerNo:isset = false && @request.body.issuedAt:isset = false`,
    updateRule: `${auth} && ${noWorkflowChange} && ${holder}`,
    deleteRule: `owner = @request.auth.id && status = "draft"`,
    fields: [
      { name: "title", type: "text" },
      // ข้อมูลหนังสือ รูปแบบเดียวกับแบบบุคคล (Memo)
      { name: "memo", type: "json", maxSize: 2000000 },
      { name: "status", type: "select", values: ["draft", "review_head", "review_clerk", "sign", "signed", "issued", "returned"], maxSelect: 1, required: true },
      { name: "owner", type: "relation", collectionId: users.id, maxSelect: 1, required: true },
      { name: "department", type: "relation", collectionId: departments.id, maxSelect: 1 },
      // [{ at, by, name, action, note }]
      { name: "history", type: "json" },
      { name: "refNo", type: "text" },
      { name: "registerNo", type: "number" },
      { name: "issuedAt", type: "date" },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE INDEX idx_documents_status ON documents (status)"],
  });
  app.save(documents);

  // ทะเบียนหนังสือรับ-ส่งกลาง (ผนวก ข อนุผนวก ๒–๓) เลขเรียงตลอดปีปฏิทิน แยกรับกับส่ง
  const register = new Collection({
    type: "base",
    name: "register_entries",
    listRule: `${auth} && (${isRole("clerk", "commander", "admin")} || department = @request.auth.department)`,
    viewRule: `${auth} && (${isRole("clerk", "commander", "admin")} || department = @request.auth.department)`,
    updateRule: `${isRole("clerk")} && @request.body.kind:isset = false && @request.body.year:isset = false && @request.body.no:isset = false && @request.body.document:isset = false`,
    fields: [
      { name: "kind", type: "select", values: ["send", "receive"], maxSelect: 1, required: true },
      { name: "year", type: "number", required: true, onlyInt: true },
      { name: "no", type: "number", required: true, onlyInt: true },
      { name: "refNo", type: "text" },
      { name: "docDate", type: "text" },
      { name: "fromText", type: "text" },
      { name: "toText", type: "text" },
      { name: "subject", type: "text" },
      { name: "action", type: "text" },
      { name: "note", type: "text" },
      { name: "department", type: "relation", collectionId: departments.id, maxSelect: 1 },
      { name: "document", type: "relation", collectionId: documents.id, maxSelect: 1 },
      { name: "createdBy", type: "relation", collectionId: users.id, maxSelect: 1 },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_register_no ON register_entries (kind, year, no)"],
  });
  app.save(register);

  // ข้อมูลตั้งต้น: กองการศึกษาและแผนก
  const names = [
    ["กองบังคับการกองการศึกษา", "กบ.กศ."],
    ["แผนกวิชาการสื่อสารประเภทวิทยุและการสงครามอิเล็กทรอนิกส์", ""],
    ["แผนกวิชาการสื่อสารประเภทสาย", ""],
    ["แผนกวิชาทหารสื่อสาร", ""],
    ["แผนกวิชาไฟฟ้าและอิเล็กทรอนิกส์พื้นฐาน", ""],
    ["แผนกวิชาคอมพิวเตอร์และสื่อสารข้อมูล", ""],
    ["แผนกวิชาการส่งกำลังและซ่อมบำรุงสายสื่อสาร", ""],
    ["แผนกวิชาฝ่ายอำนวยการ", ""],
    ["แผนกวิชาทั่วไป", ""],
  ];
  names.forEach(([name, short], i) => {
    const r = new Record(departments);
    r.set("name", name);
    r.set("short", short);
    r.set("sort", i + 1);
    app.save(r);
  });
  const s = new Record(settings);
  s.set("unitName", "กองการศึกษา");
  s.set("unitPrefix", "");
  app.save(s);
}, (app) => {
  for (const name of ["register_entries", "documents", "org_settings"]) {
    app.delete(app.findCollectionByNameOrId(name));
  }
  const users = app.findCollectionByNameOrId("users");
  for (const f of ["rank", "position", "department", "role"]) users.fields.removeByName(f);
  users.listRule = "id = @request.auth.id";
  users.viewRule = "id = @request.auth.id";
  users.createRule = "";
  users.updateRule = "id = @request.auth.id";
  users.deleteRule = "id = @request.auth.id";
  app.save(users);
  app.delete(app.findCollectionByNameOrId("departments"));
});

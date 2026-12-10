/// <reference path="../pb_data/types.d.ts" />

/**
 * แบบองค์กร ระยะที่ ๒: หนังสือเข้า การสั่งการ และการติดตามงาน
 *
 * incoming (หนังสือเข้า)  สารบรรณกลางลงทะเบียนรับ (ได้เลขทะเบียนรับอัตโนมัติ)
 *   await_order  รอผู้บังคับบัญชาสั่งการ
 *   in_progress  สั่งการให้แผนกแล้ว กำลังปฏิบัติ
 *   done         ทุกแผนกรายงานผลแล้ว
 *   noted        ผู้บังคับบัญชา "ทราบ" ไม่ต้องปฏิบัติ
 *
 * assignments (งานที่สั่งการให้แผนก) หนึ่งรายการต่อหนึ่งแผนก
 *   pending   รอหัวหน้าแผนกรับเรื่อง/มอบหมาย
 *   assigned  มอบหมายผู้รับผิดชอบแล้ว
 *   done      รายงานผลแล้ว
 *
 * การเปลี่ยนสถานะทำผ่าน pb_hooks/incoming.pb.js เท่านั้น
 */
migrate((app) => {
  const auth = '@request.auth.id != ""';
  const isRole = (...roles) => "(" + roles.map((r) => `@request.auth.role = "${r}"`).join(" || ") + ")";
  const departments = app.findCollectionByNameOrId("departments");
  const users = app.findCollectionByNameOrId("users");

  const incoming = new Collection({
    type: "base",
    name: "incoming",
    listRule: `${auth} && (${isRole("clerk", "commander", "admin")} || departments.id ?= @request.auth.department)`,
    viewRule: `${auth} && (${isRole("clerk", "commander", "admin")} || departments.id ?= @request.auth.department)`,
    createRule: isRole("clerk"),
    // สารบรรณกลางแก้รายละเอียดและแนบไฟล์เพิ่มได้ ก่อนผู้บังคับบัญชาสั่งการ
    updateRule: `${isRole("clerk")} && status = "await_order" && ` + ["status", "year", "no", "departments", "order", "orderBy", "orderedAt", "history", "createdBy"].map((f) => `@request.body.${f}:isset = false`).join(" && "),
    fields: [
      { name: "year", type: "number", onlyInt: true },
      { name: "no", type: "number", onlyInt: true },
      // ที่ / ลงวันที่ / จาก / ถึง / เรื่อง ของหนังสือที่รับเข้ามา
      { name: "refNo", type: "text" },
      { name: "docDate", type: "text" },
      { name: "fromText", type: "text", required: true },
      { name: "toText", type: "text" },
      { name: "subject", type: "text", required: true },
      { name: "urgency", type: "text" },
      { name: "files", type: "file", maxSelect: 10, maxSize: 20 * 1024 * 1024, mimeTypes: ["application/pdf", "image/jpeg", "image/png"], protected: true },
      { name: "status", type: "select", values: ["await_order", "in_progress", "done", "noted"], maxSelect: 1 },
      { name: "order", type: "text" },
      { name: "dueDate", type: "date" },
      { name: "departments", type: "relation", collectionId: departments.id, maxSelect: 20 },
      { name: "orderBy", type: "relation", collectionId: users.id, maxSelect: 1 },
      { name: "orderedAt", type: "date" },
      { name: "history", type: "json" },
      { name: "createdBy", type: "relation", collectionId: users.id, maxSelect: 1 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_incoming_no ON incoming (year, no)"],
  });
  app.save(incoming);

  const assignments = new Collection({
    type: "base",
    name: "assignments",
    listRule: `${auth} && (${isRole("clerk", "commander", "admin")} || department = @request.auth.department)`,
    viewRule: `${auth} && (${isRole("clerk", "commander", "admin")} || department = @request.auth.department)`,
    fields: [
      { name: "incoming", type: "relation", collectionId: incoming.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "department", type: "relation", collectionId: departments.id, maxSelect: 1, required: true },
      { name: "assignee", type: "relation", collectionId: users.id, maxSelect: 1 },
      { name: "status", type: "select", values: ["pending", "assigned", "done"], maxSelect: 1 },
      { name: "result", type: "text" },
      { name: "doneBy", type: "relation", collectionId: users.id, maxSelect: 1 },
      { name: "doneAt", type: "date" },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_assignment_dept ON assignments (incoming, department)"],
  });
  app.save(assignments);

  // ทะเบียนรับโยงไปหนังสือเข้า
  const register = app.findCollectionByNameOrId("register_entries");
  register.fields.add(new RelationField({ name: "incoming", collectionId: incoming.id, maxSelect: 1 }));
  app.save(register);
}, (app) => {
  const register = app.findCollectionByNameOrId("register_entries");
  register.fields.removeByName("incoming");
  app.save(register);
  app.delete(app.findCollectionByNameOrId("assignments"));
  app.delete(app.findCollectionByNameOrId("incoming"));
});

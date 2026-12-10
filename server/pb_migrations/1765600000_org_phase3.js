/// <reference path="../pb_data/types.d.ts" />

/**
 * แบบองค์กร ระยะที่ ๓
 * - ผู้ดูแลระบบ (role admin) จัดการผู้ใช้ในแอปได้ รวมถึงตั้งรหัสผ่านใหม่ (manageRule)
 * - templates ต้นแบบหนังสือที่ใช้ร่วมกัน (ทั้งหน่วย หรือเฉพาะแผนก)
 * - incoming.document หนังสือภายในที่สารบรรณกลางส่งถึงแผนกโดยตรงตอนออกเลข
 *   แผนกที่ได้รับเปิดดูหนังสือต้นฉบับได้ (อ่านอย่างเดียว)
 */
migrate((app) => {
  const auth = '@request.auth.id != ""';
  const isRole = (...roles) => "(" + roles.map((r) => `@request.auth.role = "${r}"`).join(" || ") + ")";

  const users = app.findCollectionByNameOrId("users");
  users.manageRule = isRole("admin");
  app.save(users);

  const departments = app.findCollectionByNameOrId("departments");
  const templates = new Collection({
    type: "base",
    name: "templates",
    listRule: `${auth} && (department = "" || department = @request.auth.department || ${isRole("clerk", "commander", "admin")})`,
    viewRule: `${auth} && (department = "" || department = @request.auth.department || ${isRole("clerk", "commander", "admin")})`,
    createRule: `${auth} && createdBy = @request.auth.id && (department = "" || department = @request.auth.department || ${isRole("clerk", "admin")})`,
    updateRule: `(createdBy = @request.auth.id || ${isRole("clerk", "admin")}) && @request.body.createdBy:isset = false`,
    deleteRule: `createdBy = @request.auth.id || ${isRole("clerk", "admin")}`,
    fields: [
      { name: "name", type: "text", required: true },
      { name: "memo", type: "json", maxSize: 2000000 },
      { name: "department", type: "relation", collectionId: departments.id, maxSelect: 1 },
      { name: "createdBy", type: "relation", collectionId: users.id, maxSelect: 1, required: true },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
  });
  app.save(templates);

  const documents = app.findCollectionByNameOrId("documents");
  const incoming = app.findCollectionByNameOrId("incoming");
  incoming.fields.add(new RelationField({ name: "document", collectionId: documents.id, maxSelect: 1 }));
  app.save(incoming);

  // แผนกที่ได้รับหนังสือภายในเปิดดูหนังสือต้นฉบับได้
  const received = `(@collection.incoming.document ?= id && @collection.incoming.departments.id ?= @request.auth.department)`;
  documents.listRule = `${documents.listRule} || (${auth} && ${received})`;
  documents.viewRule = `${documents.viewRule} || (${auth} && ${received})`;
  app.save(documents);
}, (app) => {
  const documents = app.findCollectionByNameOrId("documents");
  const strip = (rule) => rule.replace(/ \|\| \(@request\.auth\.id != "" && \(@collection\.incoming.*$/, "");
  documents.listRule = strip(documents.listRule);
  documents.viewRule = strip(documents.viewRule);
  app.save(documents);
  const incoming = app.findCollectionByNameOrId("incoming");
  incoming.fields.removeByName("document");
  app.save(incoming);
  app.delete(app.findCollectionByNameOrId("templates"));
  const users = app.findCollectionByNameOrId("users");
  users.manageRule = null;
  app.save(users);
});

import { listDocs, parseDocs, writeDocs } from "@/lib/documents";
import { getUnitPrefix, listEntries, parseEntries, setUnitPrefix, writeEntries } from "@/lib/registers";

/**
 * สำรองและนำเข้าข้อมูลทั้งหมดของผู้ใช้ (เอกสารของฉัน ทะเบียนรับ-ส่ง รหัสหน่วย)
 * เป็นไฟล์ JSON เพื่อกันข้อมูลหายเมื่อล้างเบราว์เซอร์ หรือย้ายไปเครื่องอื่น
 */
const APP = "thai-memo-craft";

export const makeBackup = () => JSON.stringify({
  app: APP,
  version: 1,
  exportedAt: new Date().toISOString(),
  documents: listDocs(),
  registers: listEntries(),
  unitPrefix: getUnitPrefix(),
}, null, 1);

export const backupFileName = (now = new Date()) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `สำรองบันทึกข้อความ-${now.getFullYear() + 543}${p(now.getMonth() + 1)}${p(now.getDate())}.json`;
};

export type ImportResult = { docsAdded: number; docsUpdated: number; entriesAdded: number };

/** รวมข้อมูลจากไฟล์สำรองเข้ากับของเดิม: เอกสารฉบับเดียวกันเก็บฉบับที่บันทึกล่าสุด ทะเบียนเพิ่มเฉพาะรายการที่ยังไม่มี */
export const importBackup = (text: string): ImportResult => {
  const data = JSON.parse(text);
  if (!data || data.app !== APP) throw new Error("not a backup");
  const docs = listDocs();
  const byId = new Map(docs.map(d => [d.id, d]));
  let docsAdded = 0;
  let docsUpdated = 0;
  for (const doc of parseDocs(data.documents)) {
    const mine = byId.get(doc.id);
    if (!mine) docsAdded++;
    else if (doc.updatedAt > mine.updatedAt) docsUpdated++;
    else continue;
    byId.set(doc.id, doc);
  }
  writeDocs([...byId.values()]);
  const entries = listEntries();
  const ids = new Set(entries.map(e => e.id));
  const added = parseEntries(data.registers).filter(e => !ids.has(e.id));
  writeEntries([...entries, ...added]);
  if (!getUnitPrefix() && typeof data.unitPrefix === "string") setUnitPrefix(data.unitPrefix);
  return { docsAdded, docsUpdated, entriesAdded: added.length };
};

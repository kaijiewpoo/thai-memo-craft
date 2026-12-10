import { DOC_TYPES, parseMemo, type Memo } from "@/lib/memoDraft";

/** เอกสารที่เก็บไว้ในเบราว์เซอร์เครื่องนี้ ใช้คนเดียว ไม่ส่งออกไปที่ใด */
export type SavedDoc = { id: string; updatedAt: string; memo: Memo };

const DOCS_KEY = "thai-memo-documents";
const CURRENT_KEY = "thai-memo-current-doc";

/** อ่านรายการเอกสารจาก JSON (ในเครื่องหรือไฟล์สำรอง) ตัดเอกสารลับออก */
export const parseDocs = (raw: unknown): SavedDoc[] =>
  (Array.isArray(raw) ? raw : [])
    .filter(d => d && typeof d.id === "string")
    .map(d => ({ id: d.id, updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : "", memo: parseMemo(d.memo) }))
    .filter(d => !d.memo.classification)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

export const listDocs = (): SavedDoc[] => {
  try {
    return parseDocs(JSON.parse(localStorage.getItem(DOCS_KEY) ?? "[]"));
  } catch {
    return [];
  }
};

export const writeDocs = (docs: SavedDoc[]) => localStorage.setItem(DOCS_KEY, JSON.stringify(docs));

/** เก็บเอกสาร ถ้ามี id เดิมจะเขียนทับ เอกสารที่มีชั้นความลับเก็บไม่ได้ */
export const saveDoc = (memo: Memo, id?: string | null): SavedDoc => {
  if (memo.classification) throw new Error("classified");
  const doc: SavedDoc = { id: id || crypto.randomUUID(), updatedAt: new Date().toISOString(), memo };
  writeDocs([doc, ...listDocs().filter(d => d.id !== doc.id)]);
  return doc;
};

export const deleteDoc = (id: string) => writeDocs(listDocs().filter(d => d.id !== id));

export const getCurrentDocId = () => localStorage.getItem(CURRENT_KEY);
export const setCurrentDocId = (id: string | null) => {
  if (id) localStorage.setItem(CURRENT_KEY, id);
  else localStorage.removeItem(CURRENT_KEY);
};

export const docTypeLabel = (memo: Memo) => DOC_TYPES.find(t => t.value === memo.docType)?.label ?? memo.docType;

/** ใช้เทียบว่าเอกสารบนจอต่างจากที่เก็บไว้หรือไม่ */
export const sameMemo = (a: Memo, b: Memo) => JSON.stringify(a) === JSON.stringify(b);

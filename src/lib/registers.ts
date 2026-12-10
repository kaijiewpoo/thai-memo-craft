import { buddhistYear } from "@/lib/thaiDate";

/**
 * ทะเบียนหนังสือรับและส่งส่วนตัว เก็บในเบราว์เซอร์เครื่องนี้
 * (ผนวก ข อนุผนวก ๒–๓) เลขทะเบียนเรียงต่อกันตลอดปีปฏิทิน แยกรับกับส่ง
 * ไม่รับหนังสือที่มีชั้นความลับ เพราะต้องแยกทะเบียนและไม่ควรค้างในเครื่อง
 */
export type RegisterKind = "send" | "receive";

export type RegisterEntry = {
  id: string;
  kind: RegisterKind;
  /** ปีพุทธศักราชของทะเบียน */
  year: number;
  /** เลขทะเบียน */
  no: number;
  /** วันที่ลงทะเบียน (ISO) */
  registeredAt: string;
  /** ที่ (เลขที่หนังสือ) */
  refNo: string;
  /** ลงวันที่ของหนังสือ */
  docDate: string;
  from: string;
  to: string;
  subject: string;
  action: string;
  note: string;
  /** เอกสารใน "เอกสารของฉัน" ที่ออกเลขนี้ (ถ้ามี) */
  docId?: string;
};

export type RegisterInput = Pick<RegisterEntry, "refNo" | "docDate" | "from" | "to" | "subject" | "action" | "note"> & { docId?: string };

const KEY = "thai-memo-registers";
const PREFIX_KEY = "thai-memo-unit-prefix";
const str = (v: unknown) => (typeof v === "string" ? v : "");

export const listEntries = (): RegisterEntry[] => {
  try {
    return parseEntries(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
};

/** อ่านรายการทะเบียนจาก JSON (ในเครื่องหรือไฟล์สำรอง) */
export const parseEntries = (raw: unknown): RegisterEntry[] => {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(e => e && (e.kind === "send" || e.kind === "receive") && Number.isInteger(e.year) && Number.isInteger(e.no))
      .map(e => ({
        id: str(e.id) || crypto.randomUUID(), kind: e.kind, year: e.year, no: e.no, registeredAt: str(e.registeredAt),
        refNo: str(e.refNo), docDate: str(e.docDate), from: str(e.from), to: str(e.to), subject: str(e.subject),
        action: str(e.action), note: str(e.note), docId: str(e.docId) || undefined,
      }));
};

export const writeEntries = (entries: RegisterEntry[]) => localStorage.setItem(KEY, JSON.stringify(entries));

export const nextNumber = (kind: RegisterKind, year: number, entries = listEntries()) =>
  entries.filter(e => e.kind === kind && e.year === year).reduce((max, e) => Math.max(max, e.no), 0) + 1;

/** ลงทะเบียนใหม่ด้วยเลขถัดไปของปีปัจจุบัน */
export const addEntry = (kind: RegisterKind, input: RegisterInput, now = new Date()): RegisterEntry => {
  const entries = listEntries();
  const year = buddhistYear(now);
  const entry: RegisterEntry = { id: crypto.randomUUID(), kind, year, no: nextNumber(kind, year, entries), registeredAt: now.toISOString(), ...input };
  writeEntries([...entries, entry]);
  return entry;
};

export const updateEntry = (id: string, patch: Partial<RegisterInput>) =>
  writeEntries(listEntries().map(e => (e.id === id ? { ...e, ...patch } : e)));

export const deleteEntry = (id: string) => writeEntries(listEntries().filter(e => e.id !== id));

/** รหัสตัวพยัญชนะและเลขประจำส่วนราชการ เช่น "กห ๐๔๒๑" ใช้ออกเลขหนังสือส่ง */
export const getUnitPrefix = () => localStorage.getItem(PREFIX_KEY) ?? "";
export const setUnitPrefix = (prefix: string) => localStorage.setItem(PREFIX_KEY, prefix.trim());

/** ส่งออกเป็น CSV (UTF-8 มี BOM ให้ Excel อ่านภาษาไทยได้) */
export const toCsv = (entries: RegisterEntry[], kind: RegisterKind) => {
  const head = ["เลขทะเบียน" + (kind === "send" ? "ส่ง" : "รับ"), "วันที่ลงทะเบียน", "ที่", "ลงวันที่", "จาก", "ถึง", "เรื่อง", "การปฏิบัติ", "หมายเหตุ"];
  const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = entries.map(e => [String(e.no), e.registeredAt.slice(0, 10), e.refNo, e.docDate, e.from, e.to, e.subject, e.action, e.note].map(cell).join(","));
  return "\uFEFF" + [head.map(cell).join(","), ...rows].join("\r\n");
};

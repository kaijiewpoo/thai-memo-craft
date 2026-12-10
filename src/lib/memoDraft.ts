import { toThaiDigits } from "@/lib/thaiDate";

/** คำขึ้นต้นในหนังสือภายใน (ระเบียบ ทบ. ผนวก ฉ ข้อ ๑.๒) */
export const SALUTATIONS = [
  { word: "เรียน", use: "ถึงตำแหน่งหรือบุคคล และรายงานผู้บังคับบัญชา" },
  { word: "เสนอ", use: "ถึงส่วนราชการหรือหน่วยงาน" },
  { word: "ส่ง", use: "ผู้บังคับบัญชาถึงผู้ใต้บังคับบัญชา" },
  { word: "ถึง", use: "ถึงตำแหน่ง บุคคล หรือหน่วยที่ต่ำกว่า" },
];

/** ชั้นความเร็ว (ระเบียบ ทบ. ข้อ ๑๗) */
export const URGENCIES = ["ด่วน", "ด่วนมาก", "ด่วนที่สุด", "ด่วนภายใน"];

/** ชั้นความลับ ตัวแดงบนและล่างของทุกหน้า */
export const CLASSIFICATIONS = ["ลับ", "ลับมาก", "ลับที่สุด"];

/** แบบเอกสาร: หนังสือภายใน (ผนวก ก อนุผนวก ๓) หรือบันทึกแบบย่อ (อนุผนวก ๑๓ ข้อ ๔.๑) */
export const DOC_TYPES = [
  { value: "internal", label: "หนังสือภายใน" },
  { value: "note", label: "บันทึก (แบบย่อ)" },
];

/** การลงชื่อแทน (ระเบียบ ทบ. ผนวก ฉ ข้อ ๔–๖) ค่าว่างคือลงชื่อเอง */
export const SIGN_MODES = [
  { value: "", label: "ลงชื่อเอง" },
  { value: "รักษาราชการ", label: "รักษาราชการ (ตำแหน่งว่าง)" },
  { value: "รักษาราชการแทน", label: "รักษาราชการแทน (ผู้ดำรงตำแหน่งไม่อยู่)" },
  { value: "ทำการแทน", label: "ทำการแทน (หนังสือออกนอกหน่วย)" },
  { value: "รับคำสั่ง", label: "รับคำสั่ง (ภายในหน่วย)" },
];

export const emptyMemo = {
  docType: "internal",
  classification: "",
  urgency: "",
  /** วันเวลาที่ต้องถึงผู้รับ เมื่อเลือก "ด่วนภายใน" */
  urgencyDeadline: "",
  department: "",
  referenceNumber: "",
  date: undefined as Date | undefined,
  subject: "",
  salutationWord: "เรียน",
  salutation: "",
  referenceTo: [""],
  attachments: [""],
  reason: "",
  objective: "",
  conclusion: "",
  signerPrefix: "",
  signerName: "",
  signerPosition: "",
  signMode: "",
  /** ตำแหน่งที่ลงชื่อแทน */
  principalPosition: "",
};

export type Memo = typeof emptyMemo;

export type Draft = { memo: Memo; thaiDigits: boolean };

const STORAGE_KEY = "thai-memo-draft";

export const memoToThaiDigits = (memo: Memo): Memo =>
  Object.fromEntries(
    Object.entries(memo).map(([key, value]) => {
      if (typeof value === "string") return [key, toThaiDigits(value)];
      if (Array.isArray(value)) return [key, value.map(toThaiDigits)];
      return [key, value];
    }),
  ) as Memo;

/** อ่านร่างที่เก็บไว้ในเบราว์เซอร์ ถ้าไม่มีหรืออ่านไม่ได้จะคืนฟอร์มเปล่า */
export const loadDraft = (): Draft => {
  const fallback: Draft = { memo: emptyMemo, thaiDigits: true };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw);
    const memo: Memo = { ...emptyMemo };
    for (const key of Object.keys(emptyMemo) as (keyof Memo)[]) {
      const value = saved.memo?.[key];
      if (key === "referenceTo" || key === "attachments") {
        // ร่างรุ่นก่อนเก็บเป็นข้อความเดียว บรรทัดละรายการ
        const items = typeof value === "string" ? value.split("\n") : value;
        if (Array.isArray(items) && items.length && items.every((item) => typeof item === "string")) memo[key] = items;
      } else if (key !== "date" && typeof value === "string") {
        memo[key] = value;
      }
    }
    const date = new Date(saved.memo?.date ?? NaN);
    if (!Number.isNaN(date.getTime())) memo.date = date;
    return { memo, thaiDigits: saved.thaiDigits !== false };
  } catch {
    return fallback;
  }
};

export const saveDraft = (draft: Draft) => {
  try {
    // เอกสารที่มีชั้นความลับต้องไม่ค้างอยู่ในเครื่อง ลบร่างที่เคยเก็บไว้ด้วย
    if (draft.memo.classification) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // พื้นที่เต็มหรือเบราว์เซอร์ปิดการเก็บข้อมูล: ใช้ฟอร์มต่อได้ตามปกติ
  }
};

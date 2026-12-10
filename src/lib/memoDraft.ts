import { toThaiDigits } from "@/lib/thaiDate";

/** คำขึ้นต้นในหนังสือภายใน (ระเบียบ ทบ. ผนวก ฉ ข้อ ๑.๒) */
export const SALUTATIONS = [
  { word: "เรียน", use: "ถึงตำแหน่งหรือบุคคล และรายงานผู้บังคับบัญชา" },
  { word: "เสนอ", use: "ถึงส่วนราชการหรือหน่วยงาน" },
  { word: "ส่ง", use: "ผู้บังคับบัญชาถึงผู้ใต้บังคับบัญชา" },
  { word: "ถึง", use: "ถึงตำแหน่ง บุคคล หรือหน่วยที่ต่ำกว่า" },
];

export const emptyMemo = {
  department: "",
  referenceNumber: "",
  date: undefined as Date | undefined,
  subject: "",
  salutationWord: "เรียน",
  salutation: "",
  referenceTo: "",
  attachments: "",
  reason: "",
  objective: "",
  conclusion: "",
  signerPrefix: "",
  signerName: "",
  signerPosition: "",
};

export type Memo = typeof emptyMemo;

export type Draft = { memo: Memo; thaiDigits: boolean };

const STORAGE_KEY = "thai-memo-draft";

export const memoToThaiDigits = (memo: Memo): Memo =>
  Object.fromEntries(
    Object.entries(memo).map(([key, value]) => [key, typeof value === "string" ? toThaiDigits(value) : value]),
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
      if (key !== "date" && typeof saved.memo?.[key] === "string") memo[key] = saved.memo[key];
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // พื้นที่เต็มหรือเบราว์เซอร์ปิดการเก็บข้อมูล: ใช้ฟอร์มต่อได้ตามปกติ
  }
};

import { toThaiDigits } from "@/lib/thaiDate";

/** คำขึ้นต้นในหนังสือภายใน (ระเบียบ ทบ. ผนวก ฉ ข้อ ๑.๒) */
export const SALUTATIONS = [
  { word: "เรียน", use: "ถึงตำแหน่งหรือบุคคล และรายงานผู้บังคับบัญชา" },
  { word: "เสนอ", use: "ถึงส่วนราชการหรือหน่วยงาน" },
  { word: "ส่ง", use: "ผู้บังคับบัญชาถึงผู้ใต้บังคับบัญชา" },
  { word: "ถึง", use: "ถึงตำแหน่ง บุคคล หรือหน่วยที่ต่ำกว่า" },
];

/** คำขึ้นต้นในหนังสือภายนอก (ผนวก จ) */
export const EXTERNAL_SALUTATIONS = [
  { word: "เรียน", use: "บุคคลทั่วไปและผู้ดำรงตำแหน่งทั่วไป" },
  { word: "กราบเรียน", use: "ประธานองคมนตรี นายกรัฐมนตรี ประธานรัฐสภา ประธานศาล ฯลฯ ตามผนวก จ" },
  { word: "นมัสการ", use: "พระภิกษุทั่วไป" },
];

/** คำลงท้าย ค่าว่างคือไม่มีคำลงท้าย (ผู้บังคับบัญชาถึงผู้ใต้บังคับบัญชาในหนังสือภายนอกที่ใช้ภายใน กห.) */
export const CLOSINGS = [
  { value: "ขอแสดงความนับถือ", label: "ขอแสดงความนับถือ" },
  { value: "ขอแสดงความนับถืออย่างยิ่ง", label: "ขอแสดงความนับถืออย่างยิ่ง" },
  { value: "ขอนมัสการด้วยความเคารพ", label: "ขอนมัสการด้วยความเคารพ" },
  { value: "ควรมิควรแล้วแต่จะกรุณา", label: "ควรมิควรแล้วแต่จะกรุณา" },
  { value: "", label: "ไม่มีคำลงท้าย" },
];

/** ชั้นความเร็ว (ระเบียบ ทบ. ข้อ ๑๗) */
export const URGENCIES = ["ด่วน", "ด่วนมาก", "ด่วนที่สุด", "ด่วนภายใน"];

/** ชั้นความลับ ตัวแดงบนและล่างของทุกหน้า */
export const CLASSIFICATIONS = ["ลับ", "ลับมาก", "ลับที่สุด"];

/** แบบเอกสาร: หนังสือภายใน (ผนวก ก อนุผนวก ๓) หรือบันทึกแบบย่อ (อนุผนวก ๑๓ ข้อ ๔.๑) */
export const DOC_TYPES = [
  { value: "internal", label: "หนังสือภายใน" },
  { value: "note", label: "บันทึก (แบบย่อ)" },
  { value: "note-plain", label: "บันทึก (ไม่ใช้กระดาษบันทึกข้อความ)" },
  { value: "external", label: "หนังสือภายนอก" },
  { value: "external-mod", label: "หนังสือภายนอกที่ใช้ภายใน กห." },
  { value: "seal", label: "หนังสือประทับตรา" },
  { value: "order", label: "คำสั่งทั่วไป" },
  { value: "order-special", label: "คำสั่งเฉพาะ" },
  { value: "regulation", label: "ระเบียบ" },
  { value: "announcement", label: "ประกาศ" },
  { value: "statement", label: "แถลงการณ์" },
  { value: "news", label: "ข่าว" },
  { value: "certificate", label: "หนังสือรับรอง" },
  { value: "minutes", label: "รายงานการประชุม" },
  { value: "appendix", label: "ผนวก (ภาคผนวกประกอบหนังสือ)" },
];

export const isExternalType = (docType: string) => docType === "external" || docType === "external-mod";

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
  /** หนังสือภายนอก: ส่วนราชการเจ้าของหนังสือและที่ตั้ง หลายบรรทัด */
  ownerAddress: "",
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
  closingWord: "ขอแสดงความนับถือ",
  signerPrefix: "",
  signerName: "",
  signerPosition: "",
  signMode: "",
  /** ตำแหน่งที่ลงชื่อแทน */
  principalPosition: "",
  /** หนังสือประทับตรา: ชื่อส่วนราชการที่ส่งหนังสือออก (ใต้ตราประทับ) */
  sealUnit: "",
  /** คำสั่ง: ชื่อเต็มส่วนราชการหรือตำแหน่งผู้มีอำนาจออกคำสั่ง ต่อจากคำว่า "คำสั่ง" */
  orderIssuer: "",
  /** "" ต้นฉบับ, "1" สำเนาคู่ฉบับ, "copy" สำเนาพร้อมคำรับรอง (ผนวก ช อนุผนวก ๔ ข้อ ๕ และอนุผนวก ๖) */
  duplicateCopy: "",
  /** สำเนา: ผู้รับรอง "สำเนาถูกต้อง" (ข้าราชการชั้นสัญญาบัตรของหน่วยเจ้าของเรื่อง) */
  certifierPrefix: "",
  certifierName: "",
  certifierPosition: "",
  /** สำเนา: วัน เดือน ปี ที่รับรอง */
  certifyDate: "",
  /** สำเนาคู่ฉบับ: ตำแหน่งหรือคำกำกับของผู้ร่าง */
  drafterTitle: "",
  /** สำเนาคู่ฉบับ: ตำแหน่งหรือคำกำกับของผู้พิมพ์/ทาน */
  typistTitle: "",
  /** สำเนาคู่ฉบับ: ผู้ตรวจตามลำดับชั้น บรรทัดละคน */
  checkers: "",
  /** สำเนาคู่ฉบับ: "back" ลงชื่อกำกับที่ด้านหลัง มุมล่างซ้าย (เมื่อขอบล่างขวาด้านหน้าที่ไม่พอ) */
  reviewSide: "",
  /** หนังสือรับรอง: "1" มีรูปถ่ายและลายมือชื่อผู้ได้รับการรับรอง (เรื่องสำคัญ) */
  hasPhoto: "",
  /** หนังสือรับรอง: ชื่อเต็มผู้ได้รับการรับรอง ใต้รูปถ่าย */
  certifiedName: "",
  /** รายงานการประชุม: สถานที่ประชุม */
  meetingPlace: "",
  /** รายงานการประชุม: ผู้มาประชุม บรรทัดละคน */
  attendees: "",
  /** รายงานการประชุม: ผู้ไม่มาประชุม (ถ้ามี) */
  absentees: "",
  /** รายงานการประชุม: ผู้เข้าร่วมประชุม (ถ้ามี) */
  participants: "",
  meetingStart: "",
  meetingEnd: "",
  /** รายงานการประชุม: ตำแหน่งประธานผู้ตรวจรายงาน */
  chairPosition: "",
  /** ระเบียบ แถลงการณ์ ข่าว: ฉบับที่ (ถ้ามี) รายงานการประชุม: ครั้งที่ */
  edition: "",
  /** คำสั่ง: ข้อความต่อจาก "ทั้งนี้ ตั้งแต่" */
  effectiveFrom: "",
  /** คำสั่ง: "1" เว้นเลขวันที่ใน "สั่ง ณ วันที่" ไว้เขียนด้วยมือ */
  leaveDayBlank: "",
  /** หนังสือภายนอก: ส่วนราชการเจ้าของเรื่อง โทร. โทรสาร อีเมล ท้ายหนังสือ */
  contact: "",
  /** ผนวก: บรรทัดมุมขวาบน เช่น "ผนวก ก ประกอบหนังสือ ... ที่ ... ลง ..." */
  appendixLabel: "",
  /** ผนวก: "" ตรวจถูกต้อง (ทั่วไป) หรือ "important" ขอรับรองว่าถูกต้อง (เรื่องสำคัญ โดยหัวหน้าส่วนราชการ) */
  appendixCertify: "",
  /** จ่าหน้าซอง (ข้อ ๒๓, อนุผนวก ข ๗–๘): "" ส่งโดยเจ้าหน้าที่นำสาร, "post" ส่งทางไปรษณีย์ */
  envMode: "",
  /** ขนาดซอง ข้อ ๓๘.๒: DL, C4, C5, C6 */
  envSize: "DL",
  /** ชื่อส่วนราชการเจ้าของหนังสือ (และที่อยู่เมื่อส่งทางไปรษณีย์) ว่างไว้ = ใช้จากตัวหนังสือ */
  envSender: "",
  /** คำขึ้นต้น ชื่อหรือตำแหน่งผู้รับ และที่อยู่ หลายบรรทัด ว่างไว้ = ใช้จากตัวหนังสือ */
  envRecipient: "",
  envPostcode: "",
  /** ข้อความในกรอบชำระค่าฝากส่งเป็นรายเดือน (ไปรษณีย์) */
  envPermit: "",
};

export type Memo = typeof emptyMemo;

/** เทียบ memo กับ JSON ที่บันทึกไว้ */
export const sameMemoJson = (memo: Memo, json: string) => JSON.stringify(memo) === json;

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

/** แปลงข้อมูลที่อ่านจาก JSON กลับเป็นเอกสาร ช่องที่ไม่มีหรือชนิดไม่ถูกใช้ค่าว่าง */
export const parseMemo = (saved: unknown): Memo => {
  const source = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const memo: Memo = { ...emptyMemo };
  for (const key of Object.keys(emptyMemo) as (keyof Memo)[]) {
    const value = source[key];
    if (key === "referenceTo" || key === "attachments") {
      // ร่างรุ่นก่อนเก็บเป็นข้อความเดียว บรรทัดละรายการ
      const items = typeof value === "string" ? value.split("\n") : value;
      if (Array.isArray(items) && items.length && items.every((item) => typeof item === "string")) memo[key] = items;
    } else if (key !== "date" && typeof value === "string") {
      memo[key] = value;
    }
  }
  const date = new Date((source.date as string | undefined) ?? NaN);
  if (!Number.isNaN(date.getTime())) memo.date = date;
  return memo;
};

/** อ่านร่างที่เก็บไว้ในเบราว์เซอร์ ถ้าไม่มีหรืออ่านไม่ได้จะคืนฟอร์มเปล่า */
export const loadDraft = (): Draft => {
  const fallback: Draft = { memo: emptyMemo, thaiDigits: true };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw);
    return { memo: parseMemo(saved.memo), thaiDigits: saved.thaiDigits !== false };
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

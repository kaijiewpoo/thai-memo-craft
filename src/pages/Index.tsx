import * as React from "react";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { th } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import MemoField from "@/components/MemoField";
import MemoList from "@/components/MemoList";
import { classificationPageCss } from "@/lib/classificationPage";
import { buddhistYear, formatFullDate, formatMemoDate, FULL_MONTHS, toThaiDigits } from "@/lib/thaiDate";
import { emptyMemo, type Memo, loadDraft, memoToThaiDigits, saveDraft, isExternalType, CLASSIFICATIONS, CLOSINGS, DOC_TYPES, EXTERNAL_SALUTATIONS, SALUTATIONS, SIGN_MODES, URGENCIES } from "@/lib/memoDraft";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import DocumentsDialog from "@/components/DocumentsDialog";
import RegisterDialog from "@/components/RegisterDialog";
import { EnvelopeDialog } from "@/components/Envelope";
import { addEntry, getUnitPrefix, listEntries, nextNumber, setUnitPrefix } from "@/lib/registers";
import { deleteDoc, getCurrentDocId, listDocs, sameMemo, saveDoc, setCurrentDocId, type SavedDoc } from "@/lib/documents";

type DecreeLine = "special" | "number" | "subject" | "about" | "edition" | "year";

/** แบบที่ขึ้นต้นด้วยชื่อเอกสารกึ่งกลาง (ผนวก ก อนุผนวก ๕–๑๐) */
const DECREE_FORMS: Record<string, { word: string; issuer: string; lines: DecreeLine[]; dateWord?: string; body: [string, string, string] }> = {
  order: { word: "คำสั่ง", issuer: "ชื่อเต็มส่วนราชการ หรือตำแหน่งผู้มีอำนาจ", lines: ["number", "subject"], dateWord: "สั่ง", body: ["เหตุที่ออกคำสั่ง และอำนาจที่ให้ออกคำสั่ง...", "ข้อความที่สั่ง...", "(ถ้ามี)"] },
  "order-special": { word: "คำสั่ง", issuer: "ชื่อเต็มส่วนราชการ หรือตำแหน่งผู้มีอำนาจ", lines: ["special", "number", "subject"], dateWord: "สั่ง", body: ["เหตุที่ออกคำสั่ง และอำนาจที่ให้ออกคำสั่ง...", "ข้อความที่สั่ง...", "(ถ้ามี)"] },
  regulation: { word: "ระเบียบ", issuer: "ชื่อส่วนราชการที่ออกระเบียบ", lines: ["about", "edition", "year"], dateWord: "ประกาศ", body: ["เหตุผลโดยย่อ และกฎหมายที่ให้อำนาจออกระเบียบ (ถ้ามี)...", "ข้อ ๑  ระเบียบนี้เรียกว่า \"ระเบียบ...พ.ศ. ....\"\nข้อ ๒  ระเบียบนี้ให้ใช้บังคับตั้งแต่...\n(กด Enter ท้ายข้อเพื่อขึ้นข้อถัดไป)", "ข้อ (สุดท้าย)  ให้...รักษาการตามระเบียบนี้"] },
  announcement: { word: "ประกาศ", issuer: "ชื่อส่วนราชการที่ออกประกาศ", lines: ["subject"], dateWord: "ประกาศ", body: ["เหตุผลที่ออกประกาศ...", "ข้อความที่ประกาศ...", "(ถ้ามี)"] },
  statement: { word: "แถลงการณ์", issuer: "กองทัพบก", lines: ["subject", "edition"], body: ["เหตุผลที่ออกแถลงการณ์...", "ข้อความที่แถลง...", "(ถ้ามี)"] },
  news: { word: "ข่าว", issuer: "ชื่อส่วนราชการที่ออกข่าว", lines: ["subject", "edition"], body: ["รายละเอียดของข่าว...", "(ถ้ามี)", "(ถ้ามี)"] },
};

/**
 * แบบองค์กร: หนังสือมาจากเซิร์ฟเวอร์ ไม่ใช้ร่างและทะเบียนในเครื่อง
 * panel แสดงสถานะและปุ่มขั้นตอนงานแทนปุ่มของแบบบุคคล
 */
export type OrgFormProps = {
  memo: Memo;
  readOnly: boolean;
  onChange: (memo: Memo) => void;
  panel: ReactNode;
};

const ThaiMemoForm = ({ org }: { org?: OrgFormProps }) => {
  const {
    toast
  } = useToast();
  const [draft] = useState(loadDraft);
  const [formData, setFormData] = useState(org ? org.memo : draft.memo);
  // แบบองค์กรใช้เลขไทยเสมอ
  const [thaiDigits, setThaiDigits] = useState(org ? true : draft.thaiDigits);
  const onOrgChange = org?.onChange;
  useEffect(() => {
    if (onOrgChange) onOrgChange(formData);
    else saveDraft({ memo: formData, thaiDigits });
  }, [formData, thaiDigits, onOrgChange]);

  /** อ่านค่าจากช่องกรอก และแปลงเป็นเลขไทยถ้าเปิดไว้ */
  const readValue = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const converted = thaiDigits ? toThaiDigits(el.value) : el.value;
    if (converted !== el.value) {
      // เขียนค่าลงช่องเองแล้วคืนตำแหน่งเคอร์เซอร์ ไม่ให้เคอร์เซอร์กระโดดไปท้ายข้อความ
      const { selectionStart, selectionEnd } = el;
      el.value = converted;
      el.setSelectionRange(selectionStart, selectionEnd);
    }
    return converted;
  };
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const el = e.target;
    const { name } = el;
    const value = el instanceof HTMLSelectElement ? el.value : readValue(el);
    setFormData(prev => {
      const next = { ...prev, [name]: value };
      // เปลี่ยนแบบเอกสารแล้วคำขึ้นต้นเดิมใช้ไม่ได้ ให้กลับเป็น "เรียน"
      if (name === "docType") {
        const words = isExternalType(value) ? EXTERNAL_SALUTATIONS : SALUTATIONS;
        if (!words.some(w => w.word === prev.salutationWord)) next.salutationWord = "เรียน";
      }
      return next;
    });
  };
  const listProps = (key: "referenceTo" | "attachments") => ({
    items: formData[key],
    thaiDigits,
    onItemChange: (index: number, el: HTMLTextAreaElement) => {
      const value = readValue(el);
      setFormData(prev => ({ ...prev, [key]: prev[key].map((item, i) => i === index ? value : item) }));
    },
    onItemsChange: (items: string[]) => setFormData(prev => ({ ...prev, [key]: items }))
  });
  const handleThaiDigitsChange = (checked: boolean) => {
    setThaiDigits(checked);
    if (checked) setFormData(memoToThaiDigits);
  };
  const handleDateChange = (date: Date | undefined) => {
    if (date) {
      setFormData(prev => ({
        ...prev,
        date
      }));
    }
  };
  // เอกสารที่เก็บไว้ในเครื่อง (ใช้คนเดียว)
  const [docs, setDocs] = useState(listDocs);
  const [currentId, setCurrentId] = useState(() => {
    const id = getCurrentDocId();
    return id && listDocs().some(d => d.id === id) ? id : null;
  });
  const [docsOpen, setDocsOpen] = useState(false);
  useEffect(() => setCurrentDocId(currentId), [currentId]);
  const savedVersion = docs.find(d => d.id === currentId);
  const unsaved = savedVersion ? !sameMemo(savedVersion.memo, formData) : !sameMemo(emptyMemo, formData);
  const confirmDiscard = () => !unsaved || window.confirm("เอกสารที่เปิดอยู่ยังไม่ได้บันทึกเก็บ ต้องการทิ้งการแก้ไขหรือไม่");
  const handleSaveDoc = () => {
    if (formData.classification) {
      toast({ title: "เก็บไม่ได้", description: "เอกสารที่มีชั้นความลับจะไม่ถูกเก็บไว้ในเครื่อง", variant: "destructive" });
      return;
    }
    try {
      const doc = saveDoc(formData, currentId);
      setCurrentId(doc.id);
      setDocs(listDocs());
      toast({ title: "บันทึกเก็บแล้ว", description: formData.subject || "เอกสารไม่มีชื่อเรื่อง" });
    } catch {
      toast({ title: "บันทึกไม่สำเร็จ", description: "พื้นที่เก็บข้อมูลในเบราว์เซอร์อาจเต็ม", variant: "destructive" });
    }
  };
  const handleOpenDoc = (doc: SavedDoc) => {
    if (doc.id !== currentId && !confirmDiscard()) return;
    setFormData(doc.memo);
    setCurrentId(doc.id);
    setDocsOpen(false);
  };
  const handleCopyDoc = (doc: SavedDoc) => {
    if (!confirmDiscard()) return;
    // ฉบับใหม่ยังไม่มีเลขที่และวันที่ ให้ลงใหม่ตอนออกหนังสือ
    setFormData({ ...doc.memo, referenceNumber: "", date: undefined });
    setCurrentId(null);
    setDocsOpen(false);
  };
  const handleDeleteDoc = (doc: SavedDoc) => {
    if (!window.confirm(`ลบ "${doc.memo.subject || "เอกสารไม่มีชื่อเรื่อง"}" ออกจากเครื่องนี้? ลบแล้วกู้คืนไม่ได้`)) return;
    deleteDoc(doc.id);
    setDocs(listDocs());
    if (doc.id === currentId) setCurrentId(null);
  };
  // ทะเบียนรับ-ส่งส่วนตัว
  const [entries, setEntries] = useState(listEntries);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  // ปรับขนาดกระดาษบนจอให้พอดีความกว้าง: จอแคบ (มือถือ) ย่อลง จอกว้างขยายได้ถึง 1.3 เท่า ตอนพิมพ์ใช้ขนาดจริงเสมอ
  const [paperZoom, setPaperZoom] = useState(1);
  useEffect(() => {
    const fit = () => {
      const w = document.documentElement.clientWidth;
      const room = w >= 1180 ? w - 376 : w - (w < 640 ? 32 : 64); // จอกว้าง: หักแถบเครื่องมือด้านข้าง
      setPaperZoom(Math.min(1.3, room / 794));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const handleEnvelope = () => {
    if (formData.classification) {
      toast({ title: "พิมพ์ซองไม่ได้", description: "หนังสือที่มีชั้นความลับต้องบรรจุซองตามระเบียบการรักษาความปลอดภัยแห่งชาติ", variant: "destructive" });
      return;
    }
    setEnvelopeOpen(true);
  };
  const sentEntry = entries.find(e => e.kind === "send" && e.docId && e.docId === currentId);
  /** ออกเลขหนังสือส่ง: ลงทะเบียนส่ง ใส่ "ที่ <รหัสหน่วย>/<เลขทะเบียนส่ง>" และวันที่ แล้วบันทึกเก็บเอกสาร */
  const handleIssueNumber = () => {
    if (formData.classification) {
      toast({ title: "ออกเลขไม่ได้", description: "หนังสือที่มีชั้นความลับต้องลงทะเบียนแยกตามระเบียบ", variant: "destructive" });
      return;
    }
    if (sentEntry) {
      toast({ title: "ออกเลขแล้ว", description: `เอกสารนี้ลงทะเบียนส่งเลขที่ ${toThaiDigits(String(sentEntry.no))} แล้ว` });
      return;
    }
    const typed = formData.referenceNumber.split("/")[0].trim();
    const prefix = typed || getUnitPrefix() || (window.prompt("รหัสตัวพยัญชนะและเลขประจำส่วนราชการ (เช่น กห ๐๔๒๑)") ?? "").trim();
    if (!prefix) return;
    const shown = thaiDigits ? toThaiDigits(prefix) : prefix;
    setUnitPrefix(shown);
    const date = formData.date ?? new Date();
    const no = nextNumber("send", buddhistYear(new Date()));
    const memo = { ...formData, date, referenceNumber: `${shown}/${digits(String(no))}` };
    const doc = saveDoc(memo, currentId);
    const entry = addEntry("send", {
      refNo: memo.referenceNumber,
      docDate: formatDate(date, thaiDigits),
      from: memo.signMode && memo.principalPosition ? memo.principalPosition : memo.signerPosition || memo.sealUnit || memo.orderIssuer,
      to: memo.salutation,
      subject: memo.subject,
      action: "",
      note: "",
      docId: doc.id,
    });
    setFormData(memo);
    setCurrentId(doc.id);
    setDocs(listDocs());
    setEntries(listEntries());
    toast({ title: "ออกเลขหนังสือส่งแล้ว", description: `เลขทะเบียนส่ง ${digits(String(entry.no))} ที่ ${memo.referenceNumber}` });
  };
  const handleClearForm = () => {
    if (!confirmDiscard()) return;
    setCurrentId(null);
    setFormData(emptyMemo);
    toast({
      title: "ล้างข้อมูล",
      description: "ข้อมูลในฟอร์มทั้งหมดถูกล้างแล้ว"
    });
  };
  const handlePrint = () => {
    window.print();
  };
  // ขนาดตัวอักษรและระยะตามระเบียบ ทบ. ว่าด้วยงานสารบรรณ พ.ศ. ๒๕๖๓ (ดู docs/army-saraban.md)
  const headLabel = "shrink-0 text-[20pt] font-bold leading-[1.1]";
  const dotted = "flex-1 ml-2 border-b border-dotted border-black";
  const isOrder = formData.signMode === "รับคำสั่ง";
  const isActing = formData.signMode !== "" && !isOrder;
  // บันทึก: ลงวันที่ใต้ตำแหน่ง ไม่มีอ้างถึงและสิ่งที่ส่งมาด้วย
  const isNote = formData.docType === "note" || formData.docType === "note-plain";
  // บันทึกที่ไม่ใช้กระดาษบันทึกข้อความ (อนุผนวก ๑๓ ข้อ ๔.๓): ไม่มีหัวกระดาษ
  const isPlainNote = formData.docType === "note-plain";
  const isExternal = isExternalType(formData.docType);
  const isSeal = formData.docType === "seal";
  const isCommand = formData.docType === "order" || formData.docType === "order-special";
  // คำสั่ง ระเบียบ ประกาศ แถลงการณ์ ข่าว: หัวเรื่องกึ่งกลาง ไม่มีคำขึ้นต้น
  const decree = DECREE_FORMS[formData.docType];
  const isDecree = !!decree;
  const isNews = formData.docType === "news";
  // แถลงการณ์และข่าว: ลงชื่อส่วนราชการที่ออกและวันที่แทนการลงลายมือชื่อ
  const unitSigned = formData.docType === "statement" || isNews;
  const isCertificate = formData.docType === "certificate";
  const isMinutes = formData.docType === "minutes";
  // ผนวกประกอบหนังสือ (อนุผนวก ๖ ประกอบผนวก ช ข้อ ๓)
  const isAppendix = formData.docType === "appendix";
  // แบบที่ไม่มีคำขึ้นต้น อ้างถึง และสิ่งที่ส่งมาด้วย
  const noSalutation = isDecree || isCertificate || isMinutes;
  // บรรทัด "... ณ วันที่" ก่อนลงชื่อ
  const dateWord = decree?.dateWord ?? (isCertificate ? "ให้ไว้" : undefined);
  // แบบที่ใช้กระดาษตราครุฑ: ครุฑ ๓ ซม. กึ่งกลาง
  const bigGaruda = isExternal || isSeal || isCertificate || isDecree && !isNews;
  // หนังสือภายใน บันทึก และภายนอกที่ใช้ภายใน กห. ใช้เดือนย่อ แบบอื่นใช้เดือนเต็ม ปี ๔ หลัก
  const formatDate = isExternal && formData.docType !== "external" || formData.docType === "internal" || isNote ? formatMemoDate : formatFullDate;
  const contactPlaceholder: Record<string, string> = {
    external: "ส่วนราชการเจ้าของเรื่อง\nโทร. ...\nโทรสาร ...\nไปรษณีย์อิเล็กทรอนิกส์ ...",
    "external-mod": "ส่วนราชการเจ้าของเรื่อง\nโทร. ...\nโทร.ทหาร ...",
    seal: "ส่วนราชการเจ้าของเรื่อง\nโทร. ...\nโทร.ทบ. ...\nโทรสาร ...",
  };
  const digits = (text: string) => thaiDigits ? toThaiDigits(text) : text;
  const isDuplicate = formData.duplicateCopy === "1";
  const isCopy = formData.duplicateCopy === "copy";
  const reviewOnBack = isDuplicate && formData.reviewSide === "back";
  // สำเนาคู่ฉบับ: ผู้ร่าง ผู้พิมพ์/ทาน และผู้ตรวจ ลงลายมือชื่อบนชื่อตัว และลงวันที่ด้วยปากกาหน้าเดือนปีของหนังสือ เช่น ธ.ค.๖๙
  // คนเดียวกันทำหลายหน้าที่ รวมเป็นบรรทัดเดียว เช่น ร่าง/ตรวจ
  const reviewMonth = formData.date ? formatMemoDate(formData.date, thaiDigits).replace(/^\S+\s+/, "").replace(/\s+/g, "") : "";
  const reviewRows: { name: string; roles: string[] }[] = [];
  const addReviewer = (name: string, role: string) => {
    const same = name && reviewRows.find(r => r.name === name);
    if (same) same.roles.push(role); else reviewRows.push({ name, roles: [role] });
  };
  addReviewer(formData.drafterTitle.trim(), "ร่าง");
  addReviewer(formData.typistTitle.trim(), "พิมพ์/ทาน");
  formData.checkers.split("\n").map(t => t.trim()).filter(Boolean).forEach(t => addReviewer(t, "ตรวจ"));
  const reviewLines = <div data-review-lines className="grid w-fit grid-cols-[auto_auto_auto] gap-x-[0.8cm] whitespace-nowrap">
      {reviewRows.map(({ name, roles }, i) => <Fragment key={i}>
          <span><span className="inline-block min-w-[5.5cm] border-b border-dotted border-black leading-[0.8]">{name || "\u00a0"}</span></span>
          <span>{roles.join("/")}</span>
          <span><span className={cn("inline-block border-b border-dotted border-black leading-[0.8]", reviewMonth ? "w-[1.5cm]" : "w-[3cm]")}>{"\u00a0"}</span>{reviewMonth}</span>
        </Fragment>)}
    </div>;
  // "สั่ง ณ วันที่" / "ประกาศ ณ วันที่" เว้นช่องไฟ ๔ ๔ ๑๒ ๔ ๑ (ผนวก ก อนุผนวก ๕)
  const decreeDateLine = (word: string) => {
    const d = formData.date;
    const day = d && !formData.leaveDayBlank ? String(d.getDate()) : "";
    const gap = (n: number) => " ".repeat(n);
    const middle = day ? `${gap(4)}${day}${gap(Math.max(1, 8 - day.length))}` : gap(12);
    const text = `${word}${gap(4)}ณ${gap(4)}วันที่${middle}${d ? FULL_MONTHS[d.getMonth()] : gap(16)}${gap(4)}พ.ศ.${gap(1)}${d ? buddhistYear(d) : ""}`;
    return digits(text);
  };
  // บรรทัดหัวเรื่องกึ่งกลาง: บนจอเป็นช่องกรอก ตอนพิมพ์เป็นข้อความ
  const centered = (label: string, name: "orderIssuer" | "referenceNumber" | "subject" | "edition" | "meetingPlace", aria: string, placeholder: string, printed?: string) => <>
      <div className="flex justify-center print:hidden">
        <span className="shrink-0">{label}</span>
        <MemoField name={name} aria-label={aria} value={formData[name]} onChange={handleInputChange} className="ml-2 w-[9cm]" placeholder={placeholder} />
      </div>
      {printed !== "" && <p className="hidden whitespace-pre-wrap print:block">{printed ?? `${label}${formData[name]}`}</p>}
    </>;
  const editionText = formData.edition && (isNews ? `ฉบับที่ ${formData.edition}` : `(ฉบับที่ ${formData.edition})`);
  const salutations = isExternal ? EXTERNAL_SALUTATIONS : SALUTATIONS;
  // เว้นเลขวันไว้ให้ผู้ลงนามเขียนด้วยปากกา: พิมพ์เฉพาะเดือนและปี เว้นที่ว่างไว้หน้าเดือน
  const leaveDayBlank = formData.leaveDayBlank === "1";
  const datePicker = <Popover>
      <PopoverTrigger asChild>
        <button id="date" type="button" aria-label="วันที่" className={cn("block w-full print:outline-none print:ring-0", isNote || isSeal ? "text-center" : "text-left")}>
          {!formData.date ? <span className="italic text-gray-400/80 print:invisible">วัน เดือน ปี</span>
            : leaveDayBlank ? <><span data-blank-day className="inline-block w-[1.25cm] italic text-gray-400/80 print:invisible">วัน</span>{formatDate(formData.date, thaiDigits).replace(/^\S+\s+/, "")}</>
            : formatDate(formData.date, thaiDigits)}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0 print:hidden">
        <Calendar mode="single" selected={formData.date} onSelect={handleDateChange} initialFocus locale={th} formatters={{
        formatCaption: month => `${th.localize?.month(month.getMonth() as 0)} ${buddhistYear(month)}`
      }} />
        <label className="flex cursor-pointer items-center gap-2 border-t px-3 py-2 text-[15pt]">
          <input type="checkbox" name="leaveDayBlankPicker" checked={leaveDayBlank} onChange={e => setFormData(prev => ({ ...prev, leaveDayBlank: e.target.checked ? "1" : "" }))} />
          เว้นเลขวันไว้เขียนด้วยปากกา
        </label>
      </PopoverContent>
    </Popover>;

  const appendixBody = <main>
      {/* บรรทัดระบุผนวก มุมขวาบน */}
      <MemoField name="appendixLabel" aria-label="ผนวกประกอบหนังสือ" value={formData.appendixLabel} onChange={handleInputChange} className="ml-auto w-[11cm] text-right [&_textarea]:text-right" placeholder={"ผนวก ก ประกอบหนังสือ (ส่วนราชการ)\nที่ กห ..../.... ลง ... (วัน เดือน ปี)"} />
      <div className="mt-[1.35em] text-center">{centered("", "subject", "ชื่อผนวก", "ชื่อผนวก")}</div>
      <MemoField indent numbered name="reason" aria-label="ข้อความผนวก" value={formData.reason} onChange={handleInputChange} className="mt-[6pt]" placeholder={"๑.  ข้อความ...\n(กด Enter ท้ายบรรทัดเพื่อขึ้นข้อถัดไป)"} />
      {/* การรับรองความถูกต้อง พิมพ์ไว้ด้านขวาของหนังสือ */}
      <div className="ml-auto mt-[1.35em] w-1/2 break-inside-avoid text-center">
        <select name="appendixCertify" aria-label="คำรับรองผนวก" value={formData.appendixCertify} onChange={handleInputChange} className="mb-1 cursor-pointer rounded border border-gray-300 bg-white text-[15pt] print:hidden">
          <option value="">ตรวจถูกต้อง (ทั่วไป ข้าราชการชั้นสัญญาบัตร)</option>
          <option value="important">ขอรับรองว่าถูกต้อง (เรื่องสำคัญ หัวหน้าส่วนราชการ)</option>
        </select>
        <p>{formData.appendixCertify === "important" ? "ขอรับรองว่าถูกต้อง" : "ตรวจถูกต้อง"}</p>
        <input name="certifierPrefix" aria-label="ยศผู้รับรองผนวก" value={formData.certifierPrefix} onChange={handleInputChange} placeholder="ยศ" className="mt-[1.35em] block w-24 bg-transparent outline-none placeholder:italic placeholder:text-gray-400/80 focus:bg-blue-50 print:placeholder:text-transparent" />
        <div className="flex items-baseline justify-center print:hidden">
          <span>(</span>
          <MemoField name="certifierName" aria-label="ชื่อผู้รับรองผนวก" value={formData.certifierName} onChange={handleInputChange} className="w-3/4 [&_textarea]:text-center" placeholder="ชื่อ  สกุล" />
          <span>)</span>
        </div>
        <p className="hidden whitespace-pre-wrap print:block">({formData.certifierName})</p>
        <MemoField name="certifierPosition" aria-label="ตำแหน่งผู้รับรองผนวก" value={formData.certifierPosition} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="ตำแหน่ง" />
        <MemoField name="certifyDate" aria-label="วันที่รับรองผนวก" value={formData.certifyDate} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="วัน เดือน ปี ที่รับรอง" />
      </div>
    </main>;

  // หน้าต่างกว้าง: แถบเครื่องมือเป็นคอลัมน์ข้างกระดาษ ติดอยู่ขณะเลื่อน / หน้าต่างแคบ: อยู่เหนือกระดาษ เรียงเป็นแถว
  return <div className="min-h-screen bg-gray-200 p-4 font-sarabun text-[16pt] leading-[1.35] text-black sm:p-8 print:min-h-0 print:bg-white print:p-0">
      <div data-layout className="flex flex-col items-center gap-4 min-[1180px]:flex-row min-[1180px]:items-start min-[1180px]:justify-center min-[1180px]:gap-6 print:block">
      <div className="max-w-full overflow-x-auto pb-2 print:max-w-none print:overflow-visible print:pb-0">
      {/* กระดาษ A4: ขอบบน 1.5 ซ้าย 3 ขวา 2 ล่าง 2 ซม. (ตอนพิมพ์ใช้ขอบจาก @page) */}
      <fieldset disabled={org?.readOnly} className="contents">
      <div data-paper style={paperZoom !== 1 ? { zoom: paperZoom } : undefined} className="relative mx-auto w-[21cm] min-h-[29.7cm] bg-white pt-[1.5cm] pr-[2cm] pb-[2cm] pl-[3cm] shadow-2xl print:w-auto print:min-h-0 print:p-0 print:shadow-none">

        {/* ชั้นความลับ: ตัวแดงหนา 32 pt กึ่งกลางบนและล่าง บนจอแสดงในแผ่น ตอนพิมพ์อยู่ที่ขอบกระดาษทุกหน้า */}
        {formData.classification && <>
            <style>{classificationPageCss(formData.classification)}</style>
            {["top-[0.2cm]", "bottom-[0.6cm]"].map(pos => <p key={pos} className={cn("pointer-events-none absolute inset-x-0 text-center text-[32pt] font-bold leading-none text-[#e00] print:hidden", pos)}>{formData.classification}</p>)}
          </>}

        {/* สำเนาคู่ฉบับ: มียติภังค์หน้าหลัง เว้นวรรค ๑ เคาะ อยู่ใต้ชั้นความลับ เหนือชั้นความเร็ว */}
        {isDuplicate && <p className="mb-[6pt] text-center">- สำเนาคู่ฉบับ -</p>}
        {/* สำเนา: คำว่า สำเนา ในวงเล็บไม่เว้นวรรค กึ่งกลางเหนือบรรทัดแรก */}
        {isCopy && <p className="mb-[6pt] text-center">(สำเนา)</p>}
        {isAppendix ? appendixBody : <>

        {bigGaruda ? <header className="relative flex h-[3cm] justify-center">
            {/* ครุฑสูง ๓ กว้าง ๒.๗ ซม. กึ่งกลาง */}
            <img src={`${import.meta.env.BASE_URL}garuda.png`} alt="ตราครุฑ" className="h-[3cm] w-[2.7cm] object-contain" />
            {/* ชั้นความเร็ว: ตัวแดง หนา 32 pt */}
            {formData.urgency && <p className={cn("absolute text-[32pt] font-bold leading-none text-[#e00] [print-color-adjust:exact]", bigGaruda ? "bottom-0 left-0" : "left-[1.8cm] top-0")}>{formData.urgency}</p>}
            {/* ด่วนภายใน: ระบุวันเวลาที่ต้องถึงผู้รับ มุมขวาบน */}
            {formData.urgency === "ด่วนภายใน" && formData.urgencyDeadline && <p className="absolute right-0 top-0 whitespace-nowrap text-[18pt] font-bold leading-tight text-[#e00] [print-color-adjust:exact]">{formData.urgencyDeadline}</p>}
          </header> : isPlainNote || isNews || isMinutes ? formData.urgency && <p className="text-[32pt] font-bold leading-none text-[#e00] [print-color-adjust:exact]">{formData.urgency}{formData.urgency === "ด่วนภายใน" && formData.urgencyDeadline && <span className="ml-4 text-[18pt]">{formData.urgencyDeadline}</span>}</p> : <header className="relative flex h-[1.5cm] items-end justify-center">
            <img src={`${import.meta.env.BASE_URL}garuda.png`} alt="ตราครุฑ" className="absolute left-0 top-0 h-[1.5cm] w-[1.38cm] object-contain" />
            {/* ชั้นความเร็ว: ตัวแดง หนา 32 pt */}
            {formData.urgency && <p className={cn("absolute text-[32pt] font-bold leading-none text-[#e00] [print-color-adjust:exact]", bigGaruda ? "bottom-0 left-0" : "left-[1.8cm] top-0")}>{formData.urgency}</p>}
            {/* ด่วนภายใน: ระบุวันเวลาที่ต้องถึงผู้รับ มุมขวาบน */}
            {formData.urgency === "ด่วนภายใน" && formData.urgencyDeadline && <p className="absolute right-0 top-0 whitespace-nowrap text-[18pt] font-bold leading-tight text-[#e00] [print-color-adjust:exact]">{formData.urgencyDeadline}</p>}
            <h1 className="text-[29pt] font-bold leading-none">บันทึกข้อความ</h1>
          </header>}

        {/* ข่าวและรายงานการประชุม: ไม่มีครุฑ เริ่มบรรทัดแรกห่างขอบบน ๔.๕ ซม. */}
        {(isNews || isMinutes) && <div className="h-[3cm]" />}

        <main>
          {isMinutes ? <>
              {/* รายงานการประชุม (ผนวก ก อนุผนวก ๑๒): ชื่อการประชุม ครั้งที่ เมื่อ ณ อยู่กึ่งกลาง */}
              <div className="text-center">
                {centered("รายงานการประชุม", "orderIssuer", "ชื่อคณะที่ประชุม", " ชื่อคณะที่ประชุม หรือชื่อการประชุม")}
                {centered("ครั้งที่ ", "edition", "ครั้งที่", "๑/๒๕๖๙")}
                <div className="mt-[1.35em] flex justify-center gap-1">
                  <span className="shrink-0">เมื่อวันที่</span>
                  <div>{datePicker}</div>
                </div>
                {centered("ณ ", "meetingPlace", "สถานที่ประชุม", "สถานที่ประชุม")}
              </div>
              <p className="mt-[6pt]">ผู้มาประชุม</p>
              <MemoField numbered name="attendees" aria-label="ผู้มาประชุม" value={formData.attendees} onChange={handleInputChange} placeholder={"๑.  ยศ ชื่อ  สกุล  ตำแหน่ง /ประธาน\n(กด Enter ท้ายบรรทัดเพื่อขึ้นคนถัดไป)"} />
              {([["absentees", "ผู้ไม่มาประชุม", "(ถ้ามี) ชื่อ ตำแหน่ง /เหตุผล"], ["participants", "ผู้เข้าร่วมประชุม", "(ถ้ามี) ชื่อ ตำแหน่ง"], ["meetingStart", "เริ่มประชุมเวลา", "เช่น ๐๙๐๐"]] as const).map(([name, label, ph]) => <div key={name} className={cn("mt-[6pt] flex items-start", !formData[name] && name !== "meetingStart" && "print:hidden")}>
                  <span className="shrink-0">{label}</span>
                  <MemoField name={name} aria-label={label} value={formData[name]} onChange={handleInputChange} className="ml-2 flex-1" placeholder={ph} />
                </div>)}
            </> : decree ? <div className={cn("text-center", !isNews && "mt-[1.35em]")}>
              {/* หัวเรื่องกึ่งกลาง ตามผนวก ก อนุผนวก ๕–๑๐ */}
              {centered(decree.word, "orderIssuer", `ผู้ออก${decree.word}`, decree.issuer)}
              {decree.lines.map(line => <React.Fragment key={line}>
                  {line === "special" && <p>(เฉพาะ)</p>}
                  {line === "number" && centered("ที่ ", "referenceNumber", "ที่", formData.docType === "order-special" ? "เลข/ปี ๒ หลัก" : "เลข/ปี ๔ หลัก")}
                  {line === "subject" && centered("เรื่อง ", "subject", "เรื่อง", "กรอกข้อมูล")}
                  {line === "about" && centered("ว่าด้วย", "subject", "ว่าด้วย", "ชื่อระเบียบ")}
                  {line === "edition" && centered("ฉบับที่ ", "edition", "ฉบับที่", "(ถ้ามี)", editionText)}
                  {line === "year" && <p>พ.ศ. {formData.date ? digits(String(buddhistYear(formData.date))) : <span className="italic text-gray-400/80 print:invisible">ตามวันที่ประกาศ</span>}</p>}
                </React.Fragment>)}
            </div> : bigGaruda ? <>
              {/* ที่ อยู่ซ้าย ส่วนราชการเจ้าของหนังสือและที่ตั้งอยู่ขวา วันที่อยู่ใต้ที่ตั้ง (หนังสือประทับตราไม่มีที่ตั้งและวันที่ตรงนี้) */}
              <div className="mt-[6pt] grid grid-cols-[1fr_7cm] gap-x-4">
                <div className="flex items-start">
                  {/* หนังสือรับรองใช้ "เลขที่ ๒๕/๒๕๖๙" หรือเลขหนังสือแบบปกติ "ที่ กห ..." */}
                  <label htmlFor="referenceNumber" className="shrink-0">{isCertificate && !/^\s*กห/.test(formData.referenceNumber) ? "เลขที่" : "ที่"}</label>
                  <MemoField id="referenceNumber" name="referenceNumber" value={formData.referenceNumber} onChange={handleInputChange} className="ml-2 flex-1" placeholder={isCertificate ? "เลข/ปี หรือ กห ..../...." : "กห ..../...."} />
                </div>
                {isCertificate && <MemoField name="ownerAddress" aria-label="ส่วนราชการเจ้าของหนังสือและที่ตั้ง" value={formData.ownerAddress} onChange={handleInputChange} placeholder={"ส่วนราชการเจ้าของหนังสือ\nที่ตั้ง (ถ้ามี)"} />}
                {isExternal && <>
                    <MemoField name="ownerAddress" aria-label="ส่วนราชการเจ้าของหนังสือและที่ตั้ง" value={formData.ownerAddress} onChange={handleInputChange} placeholder={"ส่วนราชการเจ้าของหนังสือ\nที่ตั้ง"} />
                    <div className="col-start-2 mt-[6pt]">{datePicker}</div>
                  </>}
              </div>

              {isExternal && <div className="mt-[6pt] flex items-start">
                  <label htmlFor="subject" className="shrink-0">เรื่อง</label>
                  <MemoField id="subject" name="subject" value={formData.subject} onChange={handleInputChange} className="ml-2 flex-1" placeholder="กรอกข้อมูล" />
                </div>}
            </> : isPlainNote ? null : <div className="mt-[6pt]">
              <div className="flex items-baseline">
                <label htmlFor="department" className={headLabel}>ส่วนราชการ</label>
                <MemoField id="department" name="department" value={formData.department} onChange={handleInputChange} className={dotted} placeholder="หน่วย (หน่วยเจ้าของเรื่อง โทร. ...)" />
              </div>

              {/* บันทึกแบบย่อมีเฉพาะส่วนราชการกับเรื่อง วันที่ย้ายไปท้ายบันทึก */}
              {!isNote && <div className="grid grid-cols-2 items-end">
                  <div className="flex items-end">
                    <label htmlFor="referenceNumber" className={headLabel}>ที่</label>
                    <MemoField id="referenceNumber" name="referenceNumber" value={formData.referenceNumber} onChange={handleInputChange} className={dotted} placeholder="กห ..../...." />
                  </div>
                  <div className="flex items-end">
                    <label htmlFor="date" className={headLabel}>วันที่</label>
                    <div className={dotted}>{datePicker}</div>
                  </div>
                </div>}

              <div className="flex items-baseline">
                <label htmlFor="subject" className={headLabel}>เรื่อง</label>
                <MemoField id="subject" name="subject" value={formData.subject} onChange={handleInputChange} className={dotted} placeholder="กรอกข้อมูล" />
              </div>
            </div>}

          {isSeal ? <div className="mt-[6pt] flex items-start">
              <label htmlFor="salutation" className="shrink-0">ถึง</label>
              <MemoField id="salutation" name="salutation" value={formData.salutation} onChange={handleInputChange} className="ml-2 flex-1" placeholder="ส่วนราชการ หน่วยงาน หรือบุคคลผู้รับ" />
            </div> : !noSalutation && <div className="mt-[6pt] flex items-start">
              <select name="salutationWord" aria-label="คำขึ้นต้น" value={formData.salutationWord} onChange={handleInputChange} className="shrink-0 cursor-pointer bg-transparent outline-none focus:bg-blue-50 print:hidden">
                {salutations.map(({ word, use }) => <option key={word} value={word} title={use}>{word}</option>)}
              </select>
              <span className="hidden shrink-0 print:inline">{formData.salutationWord}</span>
              <MemoField id="salutation" name="salutation" value={formData.salutation} onChange={handleInputChange} className="ml-2 flex-1" placeholder="กรอกข้อมูล" />
            </div>}

          {/* อ้างถึงและสิ่งที่ส่งมาด้วยมีเฉพาะหนังสือภายในและภายนอก บันทึกให้กล่าวไว้ในเนื้อความ */}
          {!isNote && !isSeal && !noSalutation && <>
              <MemoList label="อ้างถึง" {...listProps("referenceTo")} />
              <MemoList label="สิ่งที่ส่งมาด้วย" {...listProps("attachments")} />
            </>}

          <div className={cn((isSeal || isCertificate) && "mt-[1.35em]")}>
            <MemoField indent name="reason" aria-label="ภาคเหตุ" value={formData.reason} onChange={handleInputChange} className="mt-[6pt]" placeholder={decree?.body[0] ?? (isSeal ? "ข้อความ..." : isCertificate ? "หนังสือฉบับนี้ให้ไว้เพื่อรับรองว่า ยศ ชื่อ  สกุล ตำแหน่ง สังกัด..." : isMinutes ? "ระเบียบวาระที่ ๑  ประธานกล่าวเปิดการประชุม..." : "ภาคเหตุ...")} />
            <MemoField indent name="objective" aria-label="ภาคความประสงค์" value={formData.objective} onChange={handleInputChange} className="mt-[6pt]" placeholder={decree?.body[1] ?? (isCertificate ? "(ถ้ามี)" : isMinutes ? "ระเบียบวาระที่ ๒ ...\nมติที่ประชุม ..." : "ภาคความประสงค์...")} />
            <MemoField indent name="conclusion" aria-label="ภาคสรุป" value={formData.conclusion} onChange={handleInputChange} className="mt-[6pt]" placeholder={decree?.body[2] ?? (isCertificate ? "(ถ้ามี)" : isMinutes ? "ระเบียบวาระที่ ...  ประธานกล่าวสรุป และปิดการประชุม" : "ภาคสรุป...")} />
          </div>

          {isCommand && <>
              {/* ทั้งนี้ ตั้งแต่ ... */}
              <div className="mt-[6pt] flex pl-[2.5cm] print:hidden">
                <span className="shrink-0">ทั้งนี้ ตั้งแต่</span>
                <MemoField name="effectiveFrom" aria-label="ทั้งนี้ ตั้งแต่" value={formData.effectiveFrom} onChange={handleInputChange} className="ml-1 flex-1" placeholder="บัดนี้เป็นต้นไป" />
              </div>
              <p className="mt-[6pt] hidden whitespace-pre-wrap [text-indent:2.5cm] print:block">ทั้งนี้ ตั้งแต่{formData.effectiveFrom}</p>
            </>}

          {isMinutes && <div className="mt-[6pt] flex items-start">
              <span className="shrink-0">เลิกประชุมเวลา</span>
              <MemoField name="meetingEnd" aria-label="เลิกประชุมเวลา" value={formData.meetingEnd} onChange={handleInputChange} className="ml-2 flex-1" placeholder="เช่น ๑๒๐๐" />
            </div>}

          {dateWord && <>
              {/* สั่ง ณ วันที่: เริ่มกึ่งกลางระหว่างแนวย่อหน้ากับกึ่งกลางหน้ากระดาษ */}
              <div className="mt-[1.35em] flex items-baseline gap-2 pl-[5.25cm] print:hidden">
                <span className="shrink-0">{dateWord} ณ วันที่</span>
                <div className="w-[5cm]">{datePicker}</div>
                <label className="flex shrink-0 cursor-pointer items-center gap-1 text-[14pt] text-gray-600">
                  <input type="checkbox" checked={formData.leaveDayBlank === "1"} onChange={e => setFormData(prev => ({ ...prev, leaveDayBlank: e.target.checked ? "1" : "" }))} />
                  เว้นเลขวันไว้เขียนเอง
                </label>
              </div>
              <p className="mt-[1.35em] hidden whitespace-pre pl-[5.25cm] print:block">{decreeDateLine(dateWord)}</p>
            </>}

          {/* คำลงท้าย: ห่างจากภาคสรุป 12 pt กึ่งกลางกลุ่มลงชื่อ */}
          {isExternal && <div className="ml-auto mt-[12pt] w-1/2 break-after-avoid text-center">
              <select name="closingWord" aria-label="คำลงท้าย" value={formData.closingWord} onChange={handleInputChange} className="cursor-pointer bg-transparent text-center outline-none focus:bg-blue-50 print:hidden">
                {CLOSINGS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
              <p className="hidden min-h-[1.35em] print:block">{formData.closingWord}</p>
            </div>}

          {/* หนังสือประทับตรา: เว้น 4 บรรทัด ชื่อส่วนราชการ (ประทับตราสีแดงทับ) วันที่ แล้วผู้รับผิดชอบลงลายมือชื่อกำกับตรา */}
          {(isSeal || unitSigned) && <div className={cn("relative ml-auto w-1/2 break-inside-avoid text-center", isSeal ? "mt-[4em]" : "mt-[2.7em]")}>
              {isSeal && <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[4.5cm] w-[4.5cm] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-red-300 print:hidden">
                <span className="absolute inset-x-0 bottom-2 text-[11pt] text-red-400">ตำแหน่งประทับตรา</span>
              </div>}
              <MemoField name="sealUnit" aria-label={isSeal ? "ชื่อส่วนราชการที่ส่งหนังสือออก" : "ส่วนราชการที่ออก"} value={formData.sealUnit} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder={isSeal ? "ชื่อส่วนราชการที่ส่งหนังสือออก" : isNews ? "ส่วนราชการที่ออกข่าว" : "กองทัพบก"} />
              {datePicker}
              {isSeal && <p className="min-h-[2.7em]" />}
            </div>}

          {/* เว้น 4 บรรทัดจากภาคสรุป (หรือ 3 บรรทัดจากคำลงท้าย) ถึงบรรทัดลายมือชื่อ โดยยศอยู่บรรทัดลายมือชื่อ */}
          {/* หนังสือรับรองเรื่องสำคัญ: รูปถ่าย ๔×๖ ซม. มุมล่างซ้าย ผู้ได้รับการรับรองลงลายมือชื่อใต้รูป */}
          {isCertificate && <label className="mt-[1.35em] flex w-fit cursor-pointer items-center gap-2 text-[14pt] text-gray-600 print:hidden">
              <input type="checkbox" checked={formData.hasPhoto === "1"} onChange={e => setFormData(prev => ({ ...prev, hasPhoto: e.target.checked ? "1" : "" }))} />
              มีรูปถ่ายผู้ได้รับการรับรอง (เรื่องสำคัญ)
            </label>}
          {isCertificate && formData.hasPhoto === "1" && <div className="float-left mt-[1.35em] w-[6cm] break-inside-avoid text-center">
              <div className="mx-auto flex h-[6cm] w-[4cm] items-center justify-center border border-black text-[13pt] leading-tight">รูปถ่าย<br />ขนาด ๔×๖ ซม.</div>
              <p className="mt-[1.35em]">ลายมือชื่อผู้ได้รับการรับรอง</p>
              <div className="flex items-baseline justify-center print:hidden">
                <span>(</span>
                <MemoField name="certifiedName" aria-label="ชื่อผู้ได้รับการรับรอง" value={formData.certifiedName} onChange={handleInputChange} className="w-3/4 [&_textarea]:text-center" placeholder="ชื่อ  สกุล" />
                <span>)</span>
              </div>
              <p className="hidden whitespace-pre-wrap print:block">({formData.certifiedName})</p>
            </div>}

          {!isSeal && !unitSigned && <div className={cn("ml-auto w-1/2 break-inside-avoid text-center", isExternal ? "mt-[1.6em]" : isDecree || isCertificate ? "mt-[1.35em]" : "mt-[2.7em]")}>
            {!isMinutes && <select name="signMode" aria-label="รูปแบบการลงชื่อ" value={formData.signMode} onChange={handleInputChange} className="mb-1 max-w-full cursor-pointer rounded border border-gray-300 bg-white text-[15pt] print:hidden">
              {SIGN_MODES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>}
            {isOrder && <div className="flex items-baseline justify-center">
                <span className="shrink-0">รับคำสั่ง</span>
                <MemoField name="principalPosition" aria-label="ตำแหน่งผู้สั่ง" value={formData.principalPosition} onChange={handleInputChange} className="ml-2 w-1/2 print:w-auto" placeholder="ตำแหน่งผู้สั่ง" />
              </div>}
            <input name="signerPrefix" aria-label="ยศ" value={formData.signerPrefix} onChange={handleInputChange} placeholder="ยศ" className="block w-24 bg-transparent outline-none placeholder:italic placeholder:text-gray-400/80 focus:bg-blue-50 print:placeholder:text-transparent" />
            <div className="flex items-baseline justify-center print:hidden">
              <span>(</span>
              <MemoField name="signerName" aria-label="ชื่อ สกุล" value={formData.signerName} onChange={handleInputChange} className="w-3/4 text-center [&_textarea]:text-center" placeholder="ชื่อ  สกุล" />
              <span>)</span>
            </div>
            {/* ตอนพิมพ์ วงเล็บต้องชิดชื่อ */}
            <p className="hidden whitespace-pre-wrap print:block">({formData.signerName})</p>
            <MemoField name="signerPosition" aria-label="ตำแหน่ง" value={formData.signerPosition} onChange={handleInputChange} className={cn("[&_textarea]:text-center", isActing && "print:hidden")} placeholder={isMinutes ? "ตำแหน่ง /ผู้จดรายงานการประชุม" : "ตำแหน่ง"} />
            {isActing && <>
                <p className="print:hidden">{formData.signMode}</p>
                {/* ตอนพิมพ์ คำว่ารักษาราชการ/ทำการแทน อยู่บรรทัดเดียวกับตำแหน่งผู้ลงชื่อ */}
                <p className="hidden print:block">{formData.signerPosition} {formData.signMode}</p>
                <MemoField name="principalPosition" aria-label="ตำแหน่งที่ลงแทน" value={formData.principalPosition} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="ตำแหน่งที่ลงแทน" />
              </>}
            {isNote && datePicker}
          </div>}

          {/* รายงานการประชุม: ประธานตรวจและอนุมัติแจกจ่าย ลงลายมือชื่อ ตำแหน่ง วันที่ (เขียนเอง) */}
          {isMinutes && <div className="mt-[1.35em] w-1/2 break-inside-avoid text-center">
              <p>ตรวจแล้วแจกจ่ายได้</p>
              <p className="min-h-[2.7em]" />
              <MemoField name="chairPosition" aria-label="ตำแหน่งประธาน" value={formData.chairPosition} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="ตำแหน่งประธานการประชุม" />
              <p className="min-h-[1.35em]" />
            </div>}
          {isCertificate && <div className="clear-both" />}

          {/* ส่วนราชการเจ้าของเรื่อง โทร. โทรสาร อีเมล มุมล่างซ้าย */}
          {(bigGaruda || isNews) && <MemoField name="contact" aria-label="ส่วนราชการเจ้าของเรื่องและการติดต่อ" value={formData.contact} onChange={handleInputChange} className="mt-[1.35em] w-1/2 break-inside-avoid" placeholder={contactPlaceholder[formData.docType] ?? "ส่วนราชการเจ้าของเรื่อง"} />}
          {isDuplicate && <div className={cn("ml-auto mt-[1.35em] w-fit break-inside-avoid", reviewOnBack && "print:hidden")}>
              {/* บนจอ: กรอกคำกำกับของผู้ร่าง ผู้พิมพ์/ทาน และผู้ตรวจ */}
              <div className="w-[9cm] rounded border border-dashed border-gray-400 p-2 text-[15pt] print:hidden">
                <p className="text-gray-600">ผู้ลงชื่อกำกับสำเนาคู่ฉบับ (ยศ ชื่อ สกุล)</p>
                <label className="flex gap-2"><span className="w-20 shrink-0">ที่ลงชื่อ</span>
                  <select name="reviewSide" aria-label="ที่ลงชื่อกำกับ" value={formData.reviewSide} onChange={handleInputChange} className="flex-1 cursor-pointer rounded border bg-transparent outline-none">
                    <option value="">ด้านหน้า ขอบล่างขวา</option>
                    <option value="back">ด้านหลัง มุมล่างซ้าย (ที่ด้านหน้าไม่พอ)</option>
                  </select>
                </label>
                {reviewOnBack && <p className="text-[13pt] leading-tight text-gray-600">ตอนพิมพ์จะได้หน้าด้านหลังเพิ่มต่อท้าย ให้พิมพ์สองหน้า หรือพิมพ์หน้านั้นแยกโดยกลับกระดาษแผ่นสุดท้าย ถ้าหนังสือมีจำนวนหน้าเป็นเลขคู่ พิมพ์สองหน้าจะขึ้นแผ่นใหม่</p>}
                <div className="flex gap-2"><span className="w-20 shrink-0">ร่าง</span><MemoField name="drafterTitle" aria-label="ผู้ร่าง" value={formData.drafterTitle} onChange={handleInputChange} className="flex-1" placeholder="พ.ต.สมชาย ใจดี" /></div>
                <div className="flex gap-2"><span className="w-20 shrink-0">พิมพ์/ทาน</span><MemoField name="typistTitle" aria-label="ผู้พิมพ์/ทาน" value={formData.typistTitle} onChange={handleInputChange} className="flex-1" placeholder="จ.ส.ต.สมศักดิ์ รักงาน" /></div>
                <div className="flex gap-2"><span className="w-20 shrink-0">ตรวจ</span><MemoField name="checkers" aria-label="ผู้ตรวจ" value={formData.checkers} onChange={handleInputChange} className="flex-1" placeholder={"บรรทัดละคน ตามลำดับชั้น\n(ชื่อเดียวกับผู้ร่าง จะรวมเป็น ร่าง/ตรวจ)"} /></div>
              </div>
              {!reviewOnBack && <div className="review-front hidden print:block">
                {reviewLines}
              </div>}
            </div>}
          {/* ด้านหลังสำเนาคู่ฉบับ: หน้าแยก ไม่มีเลขหน้า ลงชื่อกำกับมุมล่างซ้าย */}
          {reviewOnBack && <div data-review-back className="review-back hidden h-[25cm] flex-col justify-end print:flex">
              <div>
                {reviewLines}
              </div>
            </div>}
          {/* สำเนา: รับรองความถูกต้องที่ขอบล่าง ลงลายมือชื่อ ชื่อตัวบรรจง ตำแหน่ง และวันที่รับรอง */}
          {isCopy && <div className="mt-[1.35em] w-1/2 break-inside-avoid text-center">
              <p>สำเนาถูกต้อง</p>
              <input name="certifierPrefix" aria-label="ยศผู้รับรองสำเนา" value={formData.certifierPrefix} onChange={handleInputChange} placeholder="ยศ" className="mt-[1.35em] block w-24 bg-transparent outline-none placeholder:italic placeholder:text-gray-400/80 focus:bg-blue-50 print:placeholder:text-transparent" />
              <div className="flex items-baseline justify-center print:hidden">
                <span>(</span>
                <MemoField name="certifierName" aria-label="ชื่อผู้รับรองสำเนา" value={formData.certifierName} onChange={handleInputChange} className="w-3/4 [&_textarea]:text-center" placeholder="ชื่อ  สกุล" />
                <span>)</span>
              </div>
              <p className="hidden whitespace-pre-wrap print:block">({formData.certifierName})</p>
              <MemoField name="certifierPosition" aria-label="ตำแหน่งผู้รับรองสำเนา" value={formData.certifierPosition} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="ตำแหน่ง" />
              <MemoField name="certifyDate" aria-label="วันที่รับรองสำเนา" value={formData.certifyDate} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="วัน เดือน ปี ที่รับรอง" />
            </div>}
        </main>
          </>}
      </div>

      </fieldset>
      </div>

      {/* ปุ่มเมนู UI (ไม่แสดงตอนพิมพ์) */}
      <div data-toolbar className="order-first flex text-[19pt] w-full max-w-[21cm] flex-wrap items-center justify-center gap-2 print:hidden min-[1180px]:sticky min-[1180px]:top-4 min-[1180px]:order-none min-[1180px]:max-h-[calc(100vh-2rem)] min-[1180px]:w-72 min-[1180px]:shrink-0 min-[1180px]:flex-col min-[1180px]:flex-nowrap min-[1180px]:items-stretch min-[1180px]:gap-3 min-[1180px]:overflow-y-auto min-[1180px]:p-1">
        {org?.panel}
        <fieldset disabled={org?.readOnly} className="contents">
        {!org && <select name="classification" aria-label="ชั้นความลับ" value={formData.classification} onChange={handleInputChange} className={cn("cursor-pointer rounded-md px-3 py-1 shadow", formData.classification ? "bg-red-600 text-white" : "bg-white")}>
          <option value="">ไม่มีชั้นความลับ</option>
          {CLASSIFICATIONS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>}
        {formData.classification && <p className="w-56 rounded-md bg-red-50 px-3 py-1 text-[13pt] leading-snug text-red-800 shadow">เอกสารลับจะไม่ถูกบันทึกไว้ในเครื่อง ปิดหรือรีเฟรชหน้าแล้วข้อมูลจะหาย</p>}
        <select name="docType" aria-label="แบบเอกสาร" value={formData.docType} onChange={handleInputChange} className="cursor-pointer rounded-md bg-white px-3 py-1 shadow">
          {DOC_TYPES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select name="urgency" aria-label="ชั้นความเร็ว" value={formData.urgency} onChange={handleInputChange} className="cursor-pointer rounded-md bg-white px-3 py-1 shadow">
          <option value="">ไม่มีชั้นความเร็ว</option>
          {URGENCIES.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
        {formData.urgency === "ด่วนภายใน" && <input name="urgencyDeadline" aria-label="ด่วนภายในวันเวลา" value={formData.urgencyDeadline} onChange={handleInputChange} placeholder="วัน เวลา เช่น ๑๕ ธ.ค. ๖๙ ๑๐.๐๐ น." className="w-56 rounded-md bg-white px-3 py-1 shadow outline-none" />}
        </fieldset>
        {/* เลือกฉบับที่จะพิมพ์ได้เสมอ แม้หนังสือจะอ่านอย่างเดียว */}
        <label className="flex cursor-pointer items-center gap-2 rounded-md bg-white px-3 py-1 shadow">
          ฉบับ
          <select name="duplicateCopy" aria-label="ฉบับที่พิมพ์" value={formData.duplicateCopy} onChange={handleInputChange} className="cursor-pointer bg-transparent outline-none">
            <option value="">ต้นฉบับ</option>
            <option value="1">สำเนาคู่ฉบับ</option>
            <option value="copy">สำเนา (รับรองสำเนาถูกต้อง)</option>
          </select>
        </label>
        {!org && <>
        <label className="flex cursor-pointer items-center gap-2 rounded-md bg-white px-3 py-1 shadow">
          <input type="checkbox" checked={thaiDigits} onChange={e => handleThaiDigitsChange(e.target.checked)} />
          เลขไทย
        </label>
        <Button onClick={handleSaveDoc} className="bg-blue-700 hover:bg-blue-800">บันทึกเก็บ{unsaved && " *"}</Button>
        <Button onClick={() => { setDocs(listDocs()); setDocsOpen(true); }} variant="outline" className="bg-white">เอกสารของฉัน ({docs.length})</Button>
        <Button onClick={handleIssueNumber} variant="outline" className="bg-white">{sentEntry ? `ทะเบียนส่งที่ ${digits(String(sentEntry.no))}` : "ออกเลขหนังสือส่ง"}</Button>
        <Button onClick={() => { setEntries(listEntries()); setRegisterOpen(true); }} variant="outline" className="bg-white">ทะเบียนรับ-ส่ง</Button>
        <Button onClick={handleClearForm} variant="destructive">ล้างข้อมูล</Button>
        </>}
        <Button onClick={handleEnvelope} variant="outline" className="bg-white">จ่าหน้าซอง</Button>
        <Button onClick={handlePrint} className="bg-zinc-600 hover:bg-zinc-700">พิมพ์</Button>
      </div>
      </div>
      <RegisterDialog open={registerOpen} onOpenChange={setRegisterOpen} entries={entries} onChanged={() => setEntries(listEntries())} thaiDigits={thaiDigits} />
      <EnvelopeDialog open={envelopeOpen} onOpenChange={setEnvelopeOpen} memo={formData} garudaSrc={`${import.meta.env.BASE_URL}garuda.png`} onChange={patch => setFormData(prev => ({ ...prev, ...patch }))} />
      <DocumentsDialog open={docsOpen} onOpenChange={setDocsOpen} docs={docs} currentId={currentId} onOpenDoc={handleOpenDoc} onCopyDoc={handleCopyDoc} onDeleteDoc={handleDeleteDoc} onImported={() => { setDocs(listDocs()); setEntries(listEntries()); }} />
    </div>;
};

export default ThaiMemoForm;

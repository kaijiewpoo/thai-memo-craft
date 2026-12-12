import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { backupFileName, importBackup, makeBackup } from "@/lib/backup";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { docTypeLabel, type SavedDoc } from "@/lib/documents";
import { formatMemoDate, toThaiDigits } from "@/lib/thaiDate";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  docs: SavedDoc[];
  currentId: string | null;
  onOpenDoc: (doc: SavedDoc) => void;
  onCopyDoc: (doc: SavedDoc) => void;
  onDeleteDoc: (doc: SavedDoc) => void;
  /** หลังนำเข้าไฟล์สำรอง ให้หน้าหลักอ่านเอกสารและทะเบียนใหม่ */
  onImported: () => void;
};

/** ค้นได้ทั้งชื่อเรื่อง เลขที่ แบบเอกสาร ผู้รับ และเนื้อความ ไม่สนเลขไทยหรืออารบิก */
const normalize = (s: string) => s.toLowerCase().replace(/[๐-๙]/g, d => String("๐๑๒๓๔๕๖๗๘๙".indexOf(d)));
const matches = (doc: SavedDoc, q: string) => {
  const m = doc.memo;
  const hay = [m.subject, m.orderIssuer, m.referenceNumber, docTypeLabel(m), m.salutation, m.department, m.reason, m.objective, m.conclusion].join(" ");
  return normalize(q).split(/\s+/).filter(Boolean).every(w => normalize(hay).includes(w));
};

const savedAt = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")} น.`;
  return `${formatMemoDate(d)} ${toThaiDigits(time)}`;
};

/** รายการเอกสารที่เก็บไว้ในเครื่อง: เปิด ทำสำเนาเป็นฉบับใหม่ หรือลบ */
const DocumentsDialog = ({ open, onOpenChange, docs, currentId, onOpenDoc, onCopyDoc, onDeleteDoc, onImported }: Props) => {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const shown = query.trim() ? docs.filter(d => matches(d, query)) : docs;

  const download = () => {
    const url = URL.createObjectURL(new Blob([makeBackup()], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: backupFileName() });
    a.click();
    URL.revokeObjectURL(url);
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const r = importBackup(await file.text());
      onImported();
      toast({ title: "นำเข้าข้อมูลสำรองแล้ว", description: `เอกสารใหม่ ${r.docsAdded} ฉบับ, อัปเดต ${r.docsUpdated} ฉบับ, ทะเบียน ${r.entriesAdded} รายการ` });
    } catch {
      toast({ title: "นำเข้าไม่สำเร็จ", description: "ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้", variant: "destructive" });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-2xl font-sarabun text-[17pt]">
      <DialogHeader>
        <DialogTitle className="text-[22pt]">เอกสารของฉัน</DialogTitle>
        <DialogDescription className="text-[15pt]">เก็บไว้ในเบราว์เซอร์เครื่องนี้เท่านั้น ถ้าล้างข้อมูลเบราว์เซอร์ เอกสารจะหาย เอกสารที่มีชั้นความลับจะไม่ถูกเก็บ</DialogDescription>
      </DialogHeader>
      {docs.length > 0 && <input type="search" aria-label="ค้นหาเอกสาร" value={query} onChange={e => setQuery(e.target.value)} placeholder="ค้นหา ชื่อเรื่อง เลขที่ ผู้รับ หรือข้อความ" className="w-full rounded border px-3 py-1 text-[16pt] outline-none focus:border-blue-500" />}
      {docs.length > 0 && shown.length === 0 && <p className="py-4 text-center text-gray-500">ไม่พบเอกสารที่ตรงกับ "{query}"</p>}
      {docs.length === 0 ? <p className="py-6 text-center text-gray-500">ยังไม่มีเอกสารที่เก็บไว้ กด "บันทึกเก็บ" เพื่อเก็บเอกสารที่กำลังทำ</p> : <ul className="max-h-[60vh] divide-y overflow-y-auto">
          {shown.map(doc => <li key={doc.id} data-doc-id={doc.id} className={cn("flex items-center gap-3 py-2", doc.id === currentId && "bg-blue-50")}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{doc.memo.subject || doc.memo.orderIssuer || "(ไม่มีชื่อเรื่อง)"}</p>
                <p className="truncate text-[14pt] text-gray-600">
                  {docTypeLabel(doc.memo)}
                  {doc.memo.referenceNumber && ` · ที่ ${doc.memo.referenceNumber}`}
                  {` · บันทึกเมื่อ ${savedAt(doc.updatedAt)}`}
                  {doc.id === currentId && " · กำลังแก้ไข"}
                </p>
              </div>
              <Button size="sm" onClick={() => onOpenDoc(doc)}>เปิด</Button>
              <Button size="sm" variant="outline" onClick={() => onCopyDoc(doc)}>ทำสำเนา</Button>
              <Button size="sm" variant="ghost" className="text-red-600" onClick={() => onDeleteDoc(doc)}>ลบ</Button>
            </li>)}
        </ul>}
      <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-[15pt]">
        <span className="mr-auto text-gray-600">กันข้อมูลหาย หรือย้ายไปเครื่องอื่น (รวมทะเบียนรับ-ส่งด้วย)</span>
        <Button size="sm" variant="outline" onClick={download}>สำรองข้อมูลเป็นไฟล์</Button>
        <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>นำเข้าจากไฟล์สำรอง</Button>
        <input ref={fileRef} type="file" accept=".json,application/json" aria-label="ไฟล์สำรอง" className="hidden" onChange={e => upload(e.target.files?.[0])} />
      </div>
    </DialogContent>
  </Dialog>;
};

export default DocumentsDialog;

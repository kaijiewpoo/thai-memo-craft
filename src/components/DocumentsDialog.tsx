import { Button } from "@/components/ui/button";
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
};

const savedAt = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")} น.`;
  return `${formatMemoDate(d)} ${toThaiDigits(time)}`;
};

/** รายการเอกสารที่เก็บไว้ในเครื่อง: เปิด ทำสำเนาเป็นฉบับใหม่ หรือลบ */
const DocumentsDialog = ({ open, onOpenChange, docs, currentId, onOpenDoc, onCopyDoc, onDeleteDoc }: Props) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-2xl font-sarabun text-[15pt]">
      <DialogHeader>
        <DialogTitle className="text-[20pt]">เอกสารของฉัน</DialogTitle>
        <DialogDescription className="text-[13pt]">เก็บไว้ในเบราว์เซอร์เครื่องนี้เท่านั้น ถ้าล้างข้อมูลเบราว์เซอร์ เอกสารจะหาย เอกสารที่มีชั้นความลับจะไม่ถูกเก็บ</DialogDescription>
      </DialogHeader>
      {docs.length === 0 ? <p className="py-6 text-center text-gray-500">ยังไม่มีเอกสารที่เก็บไว้ กด "บันทึกเก็บ" เพื่อเก็บเอกสารที่กำลังทำ</p> : <ul className="max-h-[60vh] divide-y overflow-y-auto">
          {docs.map(doc => <li key={doc.id} data-doc-id={doc.id} className={cn("flex items-center gap-3 py-2", doc.id === currentId && "bg-blue-50")}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{doc.memo.subject || doc.memo.orderIssuer || "(ไม่มีชื่อเรื่อง)"}</p>
                <p className="truncate text-[12pt] text-gray-600">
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
    </DialogContent>
  </Dialog>
);

export default DocumentsDialog;

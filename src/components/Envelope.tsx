import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Memo } from "@/lib/memoDraft";
import { cn } from "@/lib/utils";

/** ขนาดซอง ข้อ ๓๘.๒ (มม. กว้าง x สูง เมื่อวางแนวนอน) */
const ENVELOPE_SIZES = {
  DL: { label: "ดีแอล 110 x 220 มม. (พับ 3)", w: 220, h: 110 },
  C5: { label: "ซี 5 162 x 229 มม. (พับ 2)", w: 229, h: 162 },
  C6: { label: "ซี 6 114 x 162 มม. (พับ 4)", w: 162, h: 114 },
  C4: { label: "ซี 4 229 x 324 มม. (ไม่พับ)", w: 324, h: 229 },
} as const;
type Size = keyof typeof ENVELOPE_SIZES;

const toArabic = (s: string) => s.replace(/[๐-๙]/g, d => String("๐๑๒๓๔๕๖๗๘๙".indexOf(d)));

const envelopeDefaults = (memo: Memo) => ({
  sender: memo.ownerAddress || memo.sealUnit || memo.department.replace(/\s*โทร\.?.*$/, ""),
  recipient: memo.salutation ? `${memo.salutationWord} ${memo.salutation}` : "",
});

type EnvelopeProps = { memo: Memo; garudaSrc: string };

/** หน้าซอง วางแนวนอน หน่วยเป็นมิลลิเมตร */
const EnvelopeFace = ({ memo, garudaSrc }: EnvelopeProps) => {
  const size = ENVELOPE_SIZES[(memo.envSize as Size) in ENVELOPE_SIZES ? memo.envSize as Size : "DL"];
  const post = memo.envMode === "post";
  const defaults = envelopeDefaults(memo);
  const sender = memo.envSender || defaults.sender;
  const recipient = memo.envRecipient || defaults.recipient;
  // ซอง ซี ๔ ใช้ครุฑสูง ๓ ซม. (ข้อ ๓๕.๑) ขนาดอื่นสูง ๑.๕ ซม. (ข้อ ๓๕.๒)
  const garudaH = memo.envSize === "C4" ? 30 : 15;
  return <div data-envelope className="relative overflow-hidden bg-white font-sarabun text-[16pt] leading-[1.3] text-black" style={{ width: `${size.w}mm`, height: `${size.h}mm` }}>
      <img src={garudaSrc} alt="ตราครุฑ" className="absolute object-contain" style={{ left: "10mm", top: "8mm", height: `${garudaH}mm`, width: `${garudaH * 0.92}mm` }} />
      {post ? <>
          {/* พื้นที่ ๑: ชั้นความเร็ว ชื่อและที่อยู่ผู้ฝากส่งข้างครุฑ เลขที่หนังสือท้ายสุด */}
          <div className="absolute" style={{ left: `${14 + garudaH * 0.92}mm`, top: "8mm", maxWidth: "85mm" }}>
            {memo.urgency && <p className="whitespace-nowrap text-[20pt] font-bold leading-none text-[#e00] [print-color-adjust:exact]">{memo.urgency}</p>}
            <p className="whitespace-pre-wrap">{sender}</p>
            {memo.referenceNumber && <p>ที่ {memo.referenceNumber}</p>}
          </div>
          {/* พื้นที่ ๒: กรอบชำระค่าฝากส่งเป็นรายเดือน ๒ x ๔ ซม. มุมบนขวา */}
          {memo.envPermit && <div className="absolute flex items-center justify-center whitespace-pre-wrap border border-black px-1 text-center text-[11pt] leading-tight" style={{ right: "10mm", top: "8mm", width: "40mm", minHeight: "20mm" }}>{memo.envPermit}</div>}
        </> : <div className="absolute" style={{ left: "10mm", top: `${8 + garudaH}mm`, maxWidth: "95mm" }}>
          {/* ชั้นความเร็วเหนือชื่อส่วนราชการ แนวเดียวกับเท้าครุฑ */}
          {memo.urgency && <p className="absolute bottom-full whitespace-nowrap text-[20pt] font-bold leading-none text-[#e00] [print-color-adjust:exact]" style={{ left: `${garudaH * 0.92 + 3}mm` }}>{memo.urgency}</p>}
          <p className="whitespace-pre-wrap">{sender}</p>
          {memo.referenceNumber && <p>ที่ {memo.referenceNumber}</p>}
        </div>}
      {/* พื้นที่ ๓: ผู้รับ ตอนกลางค่อนล่าง ชิดซ้ายแนวเดียวกันทุกบรรทัด เว้นขอบล่างอย่างน้อย ๒๐ มม. (พื้นที่ ๔) */}
      <div className="absolute" style={{ left: `${Math.round(size.w * 0.42)}mm`, bottom: "22mm", maxWidth: `${Math.round(size.w * 0.55)}mm` }}>
        <p className="whitespace-pre-wrap">{recipient}</p>
        {memo.envPostcode && <p className="tracking-[0.35em]">{toArabic(memo.envPostcode)}</p>}
      </div>
    </div>;
};

type DialogProps = EnvelopeProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (patch: Partial<Memo>) => void;
};

const field = "w-full rounded border px-2 py-1 text-[14pt] outline-none focus:border-blue-500";

/** แก้ไขและพิมพ์จ่าหน้าซอง ข้อมูลตั้งต้นมาจากตัวหนังสือ */
export const EnvelopeDialog = ({ open, onOpenChange, memo, garudaSrc, onChange }: DialogProps) => {
  const [printing, setPrinting] = useState(false);
  const defaults = envelopeDefaults(memo);
  const size = ENVELOPE_SIZES[(memo.envSize as Size) in ENVELOPE_SIZES ? memo.envSize as Size : "DL"];

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    const t = window.setTimeout(() => window.print(), 50);
    return () => { window.clearTimeout(t); window.removeEventListener("afterprint", done); };
  }, [printing]);

  return <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-5xl font-sarabun text-[15pt] print:hidden">
          <DialogHeader>
            <DialogTitle className="text-[20pt]">จ่าหน้าซอง</DialogTitle>
            <DialogDescription className="text-[13pt]">ตามข้อ ๒๓ และอนุผนวก ๗–๘ ประกอบผนวก ข ช่องที่เว้นว่างจะใช้ข้อมูลจากตัวหนังสือ ตอนพิมพ์ให้ใส่ซองในเครื่องพิมพ์แนวนอน ขนาดกระดาษตามซอง ขอบกระดาษ "ไม่มี" และ 100%</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            <label>วิธีส่ง
              <select aria-label="วิธีส่ง" value={memo.envMode} onChange={e => onChange({ envMode: e.target.value })} className={field}>
                <option value="">ส่งโดยเจ้าหน้าที่นำสาร (อนุผนวก ๗)</option>
                <option value="post">ส่งทางไปรษณีย์ (อนุผนวก ๘)</option>
              </select>
            </label>
            <label>ขนาดซอง
              <select aria-label="ขนาดซอง" value={memo.envSize} onChange={e => onChange({ envSize: e.target.value })} className={field}>
                {Object.entries(ENVELOPE_SIZES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label>{memo.envMode === "post" ? "ชื่อและที่อยู่ส่วนราชการผู้ฝากส่ง" : "ชื่อส่วนราชการเจ้าของหนังสือ"}
              <textarea aria-label="ผู้ส่งบนซอง" rows={3} value={memo.envSender} placeholder={defaults.sender || "เช่น กรมสารบรรณทหารบก"} onChange={e => onChange({ envSender: e.target.value })} className={field} />
            </label>
            <label>คำขึ้นต้น ชื่อหรือตำแหน่งผู้รับ และที่อยู่
              <textarea aria-label="ผู้รับบนซอง" rows={3} value={memo.envRecipient} placeholder={defaults.recipient || "เช่น เรียน อธิบดีกรมบัญชีกลาง"} onChange={e => onChange({ envRecipient: e.target.value })} className={field} />
            </label>
            <label>รหัสไปรษณีย์ (พิมพ์เป็นเลขอารบิก)
              <input aria-label="รหัสไปรษณีย์" value={memo.envPostcode} onChange={e => onChange({ envPostcode: e.target.value })} className={field} />
            </label>
            {memo.envMode === "post" && <label>กรอบชำระค่าฝากส่งเป็นรายเดือน
                <textarea aria-label="ข้อความใบอนุญาต" rows={3} value={memo.envPermit} placeholder={"ชำระค่าฝากส่งเป็นรายเดือน\nใบอนุญาตเลขที่ .../...\nปณ. ..."} onChange={e => onChange({ envPermit: e.target.value })} className={field} />
              </label>}
          </div>
          <div className="overflow-auto rounded bg-gray-200 p-3">
            <div className="mx-auto w-fit shadow-lg" style={{ zoom: Math.min(1, 900 / (size.w * 3.78)) }}>
              <EnvelopeFace memo={memo} garudaSrc={garudaSrc} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>ปิด</Button>
            <Button className="bg-zinc-600 hover:bg-zinc-700" onClick={() => { onOpenChange(false); setPrinting(true); }}>พิมพ์ซอง</Button>
          </div>
        </DialogContent>
      </Dialog>
      {printing && createPortal(<div className="envelope-print hidden print:block">
          {/* ตอนพิมพ์ซอง: ซ่อนตัวหนังสือ กระดาษขนาดซองไม่มีขอบ ไม่มีเลขหน้า */}
          <style>{`@page { size: ${size.w}mm ${size.h}mm; margin: 0; @top-center { content: none; } }
@page :first { margin: 0; }
@media print { body > #root { display: none !important; } }`}</style>
          <EnvelopeFace memo={memo} garudaSrc={garudaSrc} />
        </div>, document.body)}
    </>;
};

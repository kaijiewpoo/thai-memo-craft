import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addEntry, deleteEntry, toCsv, updateEntry, type RegisterEntry, type RegisterInput, type RegisterKind } from "@/lib/registers";
import { formatMemoDate, toThaiDigits } from "@/lib/thaiDate";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: RegisterEntry[];
  onChanged: () => void;
  thaiDigits: boolean;
};

const blank: RegisterInput = { refNo: "", docDate: "", from: "", to: "", subject: "", action: "", note: "" };
const FIELDS: [keyof RegisterInput, string][] = [["refNo", "ที่"], ["docDate", "ลงวันที่"], ["from", "จาก"], ["to", "ถึง"], ["subject", "เรื่อง"], ["action", "การปฏิบัติ"], ["note", "หมายเหตุ"]];

/** ทะเบียนหนังสือรับและส่ง ตามช่องในผนวก ข อนุผนวก ๒–๓ */
const RegisterDialog = ({ open, onOpenChange, entries, onChanged, thaiDigits }: Props) => {
  const d = (s: string) => (thaiDigits ? toThaiDigits(s) : s);
  const years = [...new Set(entries.map(e => e.year))].sort((a, b) => b - a);
  const [year, setYear] = useState<number | null>(null);
  const shownYear = year ?? years[0] ?? null;
  const [draft, setDraft] = useState<RegisterInput>(blank);

  const addReceive = () => {
    if (!draft.subject.trim() && !draft.refNo.trim()) return;
    addEntry("receive", draft);
    setDraft(blank);
    onChanged();
  };
  const download = (kind: RegisterKind, rows: RegisterEntry[]) => {
    const url = URL.createObjectURL(new Blob([toCsv(rows, kind)], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `ทะเบียนหนังสือ${kind === "send" ? "ส่ง" : "รับ"}-${shownYear ?? ""}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const table = (kind: RegisterKind) => {
    const rows = entries.filter(e => e.kind === kind && e.year === shownYear).sort((a, b) => b.no - a.no);
    return <>
        <div className="mb-2 flex items-center gap-2 text-[15pt]">
          <span>ปี พ.ศ.</span>
          <select aria-label="ปีทะเบียน" value={shownYear ?? ""} onChange={e => setYear(Number(e.target.value))} className="rounded border px-2">
            {years.map(y => <option key={y} value={y}>{d(String(y))}</option>)}
          </select>
          <span className="text-gray-600">{d(String(rows.length))} รายการ</span>
          <Button size="sm" variant="outline" className="ml-auto" disabled={!rows.length} onClick={() => download(kind, [...rows].reverse())}>ส่งออก CSV</Button>
        </div>
        {kind === "receive" && <div className="mb-3 grid grid-cols-4 gap-1 rounded border border-dashed p-2 text-[15pt]">
            {FIELDS.map(([key, label]) => <input key={key} aria-label={`รับ-${label}`} placeholder={label} value={draft[key] ?? ""} onChange={e => setDraft(prev => ({ ...prev, [key]: thaiDigits ? toThaiDigits(e.target.value) : e.target.value }))} className="rounded border px-2" />)}
            <Button size="sm" onClick={addReceive}>ลงทะเบียนรับ</Button>
          </div>}
        {rows.length === 0 ? <p className="py-6 text-center text-gray-500">{kind === "send" ? "ยังไม่มีหนังสือส่ง ออกเลขได้จากปุ่ม \"ออกเลขหนังสือส่ง\" ที่หน้าเอกสาร" : "ยังไม่มีหนังสือรับ"}</p> : <div className="max-h-[50vh] overflow-auto">
            <table className="data-table w-full border-collapse text-[15pt]">
              <thead className="sticky top-0 bg-gray-100">
                <tr>{["เลขทะเบียน", "วันที่", "ที่", "ลงวันที่", "จาก", "ถึง", "เรื่อง", "การปฏิบัติ", "หมายเหตุ", ""].map(h => <th key={h} className="border px-1 text-left font-bold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map(e => <tr key={e.id} data-register-no={e.no}>
                    <td className="border px-1 text-center">{d(String(e.no))}</td>
                    <td className="whitespace-nowrap border px-1">{e.registeredAt ? formatMemoDate(new Date(e.registeredAt), thaiDigits) : ""}</td>
                    <td className="whitespace-nowrap border px-1">{e.refNo}</td>
                    <td className="whitespace-nowrap border px-1">{e.docDate}</td>
                    <td className="border px-1">{e.from}</td>
                    <td className="border px-1">{e.to}</td>
                    <td className="border px-1">{e.subject}</td>
                    {(["action", "note"] as const).map(key => <td key={key} className="border p-0">
                        <input aria-label={key === "action" ? "การปฏิบัติ" : "หมายเหตุ"} defaultValue={e[key]} onBlur={ev => { updateEntry(e.id, { [key]: thaiDigits ? toThaiDigits(ev.target.value) : ev.target.value }); onChanged(); }} className="w-full min-w-[6em] px-1 outline-none focus:bg-blue-50" />
                      </td>)}
                    <td className="border px-1">
                      <button type="button" className="text-red-600" onClick={() => {
                        if (!window.confirm(`ลบเลขทะเบียน ${d(String(e.no))} ออกจากทะเบียน? เลขนี้จะไม่ถูกนำกลับมาใช้ซ้ำ เว้นแต่เป็นเลขล่าสุด`)) return;
                        deleteEntry(e.id);
                        onChanged();
                      }}>ลบ</button>
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>}
      </>;
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl font-sarabun text-[17pt]">
        <DialogHeader>
          <DialogTitle className="text-[22pt]">ทะเบียนหนังสือรับ-ส่ง</DialogTitle>
          <DialogDescription className="text-[15pt]">ทะเบียนส่วนตัว เก็บในเบราว์เซอร์เครื่องนี้ เลขทะเบียนเรียงต่อกันตลอดปีปฏิทิน หนังสือที่มีชั้นความลับต้องใช้ทะเบียนแยกตามระเบียบ จึงไม่ลงในทะเบียนนี้</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="send">
          <TabsList>
            <TabsTrigger value="send">ทะเบียนหนังสือส่ง</TabsTrigger>
            <TabsTrigger value="receive">ทะเบียนหนังสือรับ</TabsTrigger>
          </TabsList>
          <TabsContent value="send">{table("send")}</TabsContent>
          <TabsContent value="receive">{table("receive")}</TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>;
};

export default RegisterDialog;

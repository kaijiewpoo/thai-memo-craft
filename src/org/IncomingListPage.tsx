import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { URGENCIES } from "@/lib/memoDraft";
import { formatMemoDate, toThaiDigits } from "@/lib/thaiDate";
import { cn } from "@/lib/utils";
import { errorText, INCOMING_COLORS, INCOMING_LABELS, isOverdue, pb, waitingIncoming, type Incoming, type OrgUser } from "@/org/pb";

export const IncomingBadge = ({ inc }: { inc: Incoming }) => <span className={cn("whitespace-nowrap rounded px-2 text-[12pt]", isOverdue(inc) ? "bg-red-100 text-red-900" : INCOMING_COLORS[inc.status])}>{isOverdue(inc) ? "เลยกำหนด" : INCOMING_LABELS[inc.status]}</span>;

const field = "mt-1 w-full rounded border px-2 py-1 outline-none focus:border-blue-500";

/** สารบรรณกลางลงทะเบียนรับหนังสือ แนบไฟล์สแกน */
const RegisterIncomingDialog = ({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) => {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    for (const key of ["refNo", "docDate", "fromText", "subject"]) fd.set(key, toThaiDigits(String(fd.get(key) ?? "")));
    setBusy(true);
    try {
      const rec = await pb.collection("incoming").create<Incoming>(fd);
      toast({ title: "ลงทะเบียนรับแล้ว", description: `เลขทะเบียนรับ ${toThaiDigits(String(rec.no))}` });
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast({ title: "ลงทะเบียนไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl font-sarabun text-[15pt]">
        <DialogHeader><DialogTitle className="text-[20pt]">ลงทะเบียนรับหนังสือ</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 gap-x-4 gap-y-2">
          <label>ที่<input name="refNo" aria-label="ที่ของหนังสือรับ" className={field} placeholder="เช่น กห ๐๔๐๑/๕๕๕" /></label>
          <label>ลงวันที่<input name="docDate" aria-label="ลงวันที่ของหนังสือรับ" className={field} placeholder="เช่น ๕ ธ.ค. ๖๙" /></label>
          <label>จาก<input name="fromText" aria-label="จาก" required className={field} placeholder="ส่วนราชการผู้ส่ง" /></label>
          <label>ชั้นความเร็ว
            <select name="urgency" aria-label="ชั้นความเร็วหนังสือรับ" className={field}>
              <option value="">ไม่มี</option>
              {URGENCIES.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          </label>
          <label className="col-span-2">เรื่อง<input name="subject" aria-label="เรื่องหนังสือรับ" required className={field} /></label>
          <label className="col-span-2">ไฟล์สแกน (PDF/รูป ไม่เกิน ๒๐ MB ต่อไฟล์)<input name="files" type="file" multiple accept="application/pdf,image/jpeg,image/png" aria-label="ไฟล์สแกน" className={field} /></label>
          <p className="col-span-2 text-[12pt] text-gray-600">หนังสือที่มีชั้นความลับไม่ลงในระบบนี้ ใช้ทะเบียนลับแยกตามระเบียบ</p>
          <div className="col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>ยกเลิก</Button>
            <Button type="submit" disabled={busy} className="bg-[#4b2a85] hover:bg-[#3b1f6b]">{busy ? "กำลังบันทึก..." : "ลงทะเบียนรับ"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>;
};

/** รายการหนังสือเข้า */
const IncomingListPage = ({ user }: { user: OrgUser }) => {
  const { toast } = useToast();
  const [tab, setTab] = useState<"waiting" | "all">("waiting");
  const [items, setItems] = useState<Incoming[] | null>(null);
  const [waitingCount, setWaitingCount] = useState(0);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const waiting = await waitingIncoming(user);
      setWaitingCount(waiting.length);
      setItems(tab === "waiting" ? waiting : await pb.collection("incoming").getFullList<Incoming>({ sort: "-created", expand: "departments" }));
    } catch (err) {
      toast({ title: "โหลดรายการไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  }, [tab, user, toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    let unsub: (() => void) | undefined;
    pb.collection("incoming").subscribe("*", () => load()).then(fn => { unsub = fn; }).catch(() => {});
    return () => unsub?.();
  }, [load]);

  return <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {([["waiting", "รอฉันดำเนินการ"], ["all", "หนังสือเข้าทั้งหมดที่ฉันเห็นได้"]] as const).map(([key, label]) => <Button key={key} variant={tab === key ? "default" : "outline"} className={cn(tab === key ? "bg-[#4b2a85] hover:bg-[#3b1f6b]" : "bg-white")} onClick={() => setTab(key)}>
            {label}{key === "waiting" && waitingCount > 0 && <span className="ml-2 rounded-full bg-red-600 px-2 text-[12pt] text-white">{waitingCount}</span>}
          </Button>)}
        {user.role === "clerk" && <Button onClick={() => setOpen(true)} className="ml-auto bg-blue-700 hover:bg-blue-800">+ ลงทะเบียนรับหนังสือ</Button>}
      </div>
      {items === null ? <p className="py-8 text-center text-gray-500">กำลังโหลด...</p> : items.length === 0 ? <p className="rounded bg-white py-8 text-center text-gray-500">{tab === "waiting" ? "ไม่มีงานค้าง" : "ยังไม่มีหนังสือเข้า"}</p> : <table className="w-full rounded bg-white text-[14pt] shadow">
          <thead className="bg-gray-50 text-left">
            <tr><th className="px-3 py-1">รับที่</th><th className="px-3">เรื่อง</th><th className="px-3">จาก</th><th className="px-3">สถานะ</th><th className="px-3">กำหนดเสร็จ</th><th className="px-3">วันที่รับ</th></tr>
          </thead>
          <tbody>
            {items.map(inc => <tr key={inc.id} data-incoming={inc.id} className="border-t hover:bg-blue-50">
                <td className="px-3 text-center">{toThaiDigits(String(inc.no))}</td>
                <td className="px-3 py-1"><Link to={`/incoming/${inc.id}`} className="font-bold text-blue-800 hover:underline">{inc.subject}</Link>{inc.urgency && <span className="ml-2 font-bold text-red-600">{inc.urgency}</span>}</td>
                <td className="px-3 text-[12pt]">{inc.fromText}<br /><span className="text-gray-500">{inc.refNo}</span></td>
                <td className="px-3"><IncomingBadge inc={inc} /></td>
                <td className="whitespace-nowrap px-3 text-[12pt]">{inc.dueDate ? formatMemoDate(new Date(inc.dueDate)) : ""}</td>
                <td className="whitespace-nowrap px-3 text-[12pt]">{formatMemoDate(new Date(inc.created))}</td>
              </tr>)}
          </tbody>
        </table>}
      <RegisterIncomingDialog open={open} onOpenChange={setOpen} onDone={load} />
    </div>;
};

export default IncomingListPage;

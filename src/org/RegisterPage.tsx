import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { RecordModel } from "pocketbase";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { toCsv, type RegisterEntry } from "@/lib/registers";
import { formatMemoDate, toThaiDigits } from "@/lib/thaiDate";
import { errorText, pb, type OrgUser } from "@/org/pb";

type Kind = "send" | "receive";
type Entry = RecordModel & { incoming: string; kind: Kind; year: number; no: number; refNo: string; docDate: string; fromText: string; toText: string; subject: string; action: string; note: string; document: string; created: string; expand?: { department?: RecordModel & { name: string } } };

const thisYear = () => new Date().getFullYear() + 543;

/** ทะเบียนหนังสือส่งกลางของหน่วย สารบรรณกลางตั้งรหัสหน่วยและแก้การปฏิบัติ/หมายเหตุได้ */
const RegisterPage = ({ user }: { user: OrgUser }) => {
  const { toast } = useToast();
  const isClerk = user.role === "clerk";
  const [year, setYear] = useState(thisYear);
  const [kind, setKind] = useState<Kind>("send");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [settings, setSettings] = useState<RecordModel & { unitPrefix: string; unitName: string } | null>(null);
  const [prefix, setPrefix] = useState("");

  const load = useCallback(async () => {
    try {
      const [list, s] = await Promise.all([
        pb.collection("register_entries").getFullList<Entry>({ filter: `kind = "${kind}" && year = ${year}`, sort: "-no", expand: "department" }),
        pb.collection("org_settings").getList<RecordModel & { unitPrefix: string; unitName: string }>(1, 1),
      ]);
      setEntries(list);
      const first = s.items[0] ?? null;
      setSettings(first);
      setPrefix(first?.unitPrefix ?? "");
    } catch (err) {
      toast({ title: "โหลดทะเบียนไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  }, [year, kind, toast]);
  useEffect(() => { load(); }, [load]);

  const savePrefix = async () => {
    if (!settings) return;
    try {
      await pb.collection("org_settings").update(settings.id, { unitPrefix: toThaiDigits(prefix.trim()) });
      toast({ title: "บันทึกรหัสหน่วยแล้ว" });
      load();
    } catch (err) {
      toast({ title: "บันทึกไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  };
  const saveCell = async (e: Entry, key: "action" | "note", value: string) => {
    if (value === e[key]) return;
    try {
      await pb.collection("register_entries").update(e.id, { [key]: toThaiDigits(value) });
    } catch (err) {
      toast({ title: "บันทึกไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  };
  const download = () => {
    const rows: RegisterEntry[] = [...entries].reverse().map(e => ({ id: e.id, kind, year: e.year, no: e.no, registeredAt: e.created, refNo: e.refNo, docDate: e.docDate, from: e.fromText, to: e.toText, subject: e.subject, action: e.action, note: e.note }));
    const url = URL.createObjectURL(new Blob([toCsv(rows, kind)], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: `ทะเบียนหนังสือ${kind === "send" ? "ส่ง" : "รับ"}-กองการศึกษา-${year}.csv` }).click();
    URL.revokeObjectURL(url);
  };

  return <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded bg-white p-3 shadow">
        {(["send", "receive"] as const).map(k => <Button key={k} variant={kind === k ? "default" : "outline"} className={kind === k ? "bg-[#4b2a85] hover:bg-[#3b1f6b]" : "bg-white"} onClick={() => setKind(k)}>ทะเบียนหนังสือ{k === "send" ? "ส่ง" : "รับ"}</Button>)}
        <label>ปี พ.ศ.
          <input type="number" aria-label="ปีทะเบียน" value={year} onChange={e => setYear(Number(e.target.value))} className="ml-2 w-24 rounded border px-2" />
        </label>
        <span className="text-gray-600">{toThaiDigits(String(entries.length))} รายการ</span>
        <Button size="sm" variant="outline" className="ml-auto" disabled={!entries.length} onClick={download}>ส่งออก CSV</Button>
      </div>
      {isClerk && <div className="flex flex-wrap items-center gap-2 rounded bg-white p-3 text-[18pt] shadow">
          <span>รหัสหน่วยสำหรับออกเลข "ที่"</span>
          <input aria-label="รหัสหน่วย" value={prefix} onChange={e => setPrefix(e.target.value)} placeholder="เช่น กห ๐๔๒๑" className="w-48 rounded border px-2" />
          <Button size="sm" onClick={savePrefix}>บันทึก</Button>
          <span className="text-[16pt] text-gray-500">ใช้ตอนกด "ออกเลขหนังสือ" เลขทะเบียนส่งเรียงต่อกันตลอดปีปฏิทิน</span>
        </div>}
      {!isClerk && <p className="text-[17pt] text-gray-600">{user.role === "commander" ? "แสดงทุกแผนก" : "แสดงเฉพาะหนังสือของแผนกคุณ"}</p>}
      {entries.length === 0 ? <p className="rounded bg-white py-8 text-center text-gray-500">{kind === "send" ? "ยังไม่มีหนังสือส่งในปีนี้" : user.role === "clerk" || user.role === "commander" ? "ยังไม่มีหนังสือรับในปีนี้" : "ทะเบียนรับดูได้เฉพาะสารบรรณกลางและผู้บังคับบัญชา ดูงานของแผนกได้ที่ \"หนังสือเข้า\""}</p> : <table className="data-table w-full rounded bg-white text-[18pt] shadow">
          <thead className="bg-gray-50 text-left">
            <tr>{["เลขทะเบียน", "วันที่", "ที่", "ลงวันที่", "จาก", "ถึง", "เรื่อง", "การปฏิบัติ", "หมายเหตุ"].map(h => <th key={h} className="border px-1">{h}</th>)}</tr>
          </thead>
          <tbody>
            {entries.map(e => <tr key={e.id} data-register-no={e.no}>
                <td className="border px-1 text-center">{toThaiDigits(String(e.no))}</td>
                <td className="whitespace-nowrap border px-1">{formatMemoDate(new Date(e.created))}</td>
                <td className="whitespace-nowrap border px-1">{e.incoming ? <Link to={`/incoming/${e.incoming}`} className="text-blue-800 hover:underline">{e.refNo || "ดู"}</Link> : e.document ? <Link to={`/doc/${e.document}`} className="text-blue-800 hover:underline">{e.refNo}</Link> : e.refNo}</td>
                <td className="whitespace-nowrap border px-1">{e.docDate}</td>
                <td className="border px-1">{e.fromText}</td>
                <td className="border px-1">{e.toText}</td>
                <td className="border px-1">{e.subject}<br /><span className="text-[15pt] text-gray-500">{e.expand?.department?.name}</span></td>
                {(["action", "note"] as const).map(key => <td key={key} className="border p-0">
                    {isClerk ? <input aria-label={key === "action" ? "การปฏิบัติ" : "หมายเหตุ"} defaultValue={e[key]} onBlur={ev => saveCell(e, key, ev.target.value)} className="w-full min-w-[6em] px-1 outline-none focus:bg-blue-50" /> : <span className="px-1">{e[key]}</span>}
                  </td>)}
              </tr>)}
          </tbody>
        </table>}
    </div>;
};

export default RegisterPage;

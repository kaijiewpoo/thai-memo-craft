import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatMemoDate, toThaiDigits } from "@/lib/thaiDate";
import { IncomingBadge } from "@/org/IncomingListPage";
import { ASSIGNMENT_LABELS, displayName, errorText, INCOMING_ACTION_LABELS, pb, type Assignment, type Department, type Incoming, type OrgUser } from "@/org/pb";

const QUICK_ORDERS = ["ดำเนินการ", "พิจารณาดำเนินการ", "ดำเนินการและรายงานผล", "ทราบ แจ้งผู้เกี่ยวข้อง"];
const fmtTime = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });
const field = "w-full rounded border px-2 py-1 outline-none focus:border-blue-500";

/** ผู้บังคับบัญชาสั่งการ: เลือกแผนก ข้อความสั่งการ และกำหนดเสร็จ หรือกด "ทราบ" */
const OrderForm = ({ inc, onDone }: { inc: Incoming; onDone: () => void }) => {
  const { toast } = useToast();
  const [depts, setDepts] = useState<Department[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [order, setOrder] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { pb.collection("departments").getFullList<Department>({ sort: "sort" }).then(setDepts).catch(() => {}); }, []);
  const send = async (action: "order" | "note") => {
    if (action === "order" && (!picked.length || !order.trim())) {
      toast({ title: "ยังสั่งการไม่ได้", description: "เลือกแผนกอย่างน้อย ๑ แผนก และใส่ข้อความสั่งการ", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      await pb.send(`/api/org/incoming/${inc.id}/action`, { method: "POST", body: { action, order: toThaiDigits(order), departments: picked, dueDate: due ? `${due} 00:00:00.000Z` : "" } });
      toast({ title: action === "order" ? "สั่งการแล้ว" : "บันทึก \"ทราบ\" แล้ว" });
      onDone();
    } catch (err) {
      toast({ title: "ทำรายการไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };
  return <section data-order-form className="space-y-2 rounded bg-white p-4 shadow">
      <h2 className="text-[18pt] font-bold">สั่งการ</h2>
      <div className="grid grid-cols-2 gap-1 text-[13pt]">
        {depts.map(d => <label key={d.id} className="flex items-start gap-2">
            <input type="checkbox" className="mt-2" checked={picked.includes(d.id)} onChange={e => setPicked(p => e.target.checked ? [...p, d.id] : p.filter(x => x !== d.id))} />
            {d.name}
          </label>)}
      </div>
      <div className="flex flex-wrap gap-1">
        {QUICK_ORDERS.map(q => <Button key={q} size="sm" variant="outline" onClick={() => setOrder(q)}>{q}</Button>)}
      </div>
      <textarea aria-label="ข้อความสั่งการ" rows={2} value={order} onChange={e => setOrder(e.target.value)} placeholder="ข้อความสั่งการ" className={field} />
      <label className="flex items-center gap-2">กำหนดเสร็จ (ถ้ามี)<input type="date" aria-label="กำหนดเสร็จ" value={due} onChange={e => setDue(e.target.value)} className="rounded border px-2" /></label>
      <div className="flex gap-2">
        <Button disabled={busy} onClick={() => send("order")} className="bg-[#4b2a85] hover:bg-[#3b1f6b]">สั่งการ</Button>
        <Button disabled={busy} variant="outline" onClick={() => send("note")}>ทราบ (ไม่ต้องปฏิบัติ)</Button>
      </div>
    </section>;
};

/** งานของแต่ละแผนก: หัวหน้าแผนกมอบหมาย ผู้รับผิดชอบหรือหัวหน้ารายงานผล */
const AssignmentRow = ({ a, user, onDone }: { a: Assignment; user: OrgUser; onDone: () => void }) => {
  const { toast } = useToast();
  const isHead = user.role === "head" && user.department === a.department;
  const canReport = a.status !== "done" && (isHead || a.assignee === user.id);
  const [members, setMembers] = useState<OrgUser[]>([]);
  const [assignee, setAssignee] = useState(a.assignee || "");
  const [result, setResult] = useState("");
  useEffect(() => {
    if (isHead && a.status !== "done") pb.collection("users").getFullList<OrgUser>({ filter: `department = "${a.department}"`, sort: "name" }).then(setMembers).catch(() => {});
  }, [isHead, a.department, a.status]);
  const act = async (action: "assign" | "report") => {
    try {
      await pb.send(`/api/org/assignments/${a.id}/action`, { method: "POST", body: action === "assign" ? { action, assignee } : { action, result: toThaiDigits(result) } });
      toast({ title: action === "assign" ? "มอบหมายแล้ว" : "รายงานผลแล้ว" });
      onDone();
    } catch (err) {
      toast({ title: "ทำรายการไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  };
  return <tr data-assignment={a.department} className="border-t align-top">
      <td className="px-2 py-1">{a.expand?.department?.name}</td>
      <td className="px-2">{ASSIGNMENT_LABELS[a.status]}{a.expand?.assignee && <><br /><span className="text-[12pt]">ผู้รับผิดชอบ: {displayName(a.expand.assignee)}</span></>}</td>
      <td className="px-2">
        {a.status === "done" ? <>{a.result}<br /><span className="text-[11pt] text-gray-500">{displayName(a.expand?.doneBy)} · {a.doneAt && fmtTime(a.doneAt)}</span></> : <div className="space-y-1">
            {isHead && <div className="flex gap-1">
                <select aria-label="ผู้รับผิดชอบ" value={assignee} onChange={e => setAssignee(e.target.value)} className="flex-1 rounded border px-1 text-[13pt]">
                  <option value="">เลือกผู้รับผิดชอบ</option>
                  {members.map(m => <option key={m.id} value={m.id}>{displayName(m)} ({m.position})</option>)}
                </select>
                <Button size="sm" variant="outline" disabled={!assignee} onClick={() => act("assign")}>มอบหมาย</Button>
              </div>}
            {canReport && <div className="flex gap-1">
                <input aria-label="ผลการปฏิบัติ" value={result} onChange={e => setResult(e.target.value)} placeholder="ผลการปฏิบัติ" className="flex-1 rounded border px-1 text-[13pt]" />
                <Button size="sm" disabled={!result.trim()} onClick={() => act("report")} className="bg-[#4b2a85] hover:bg-[#3b1f6b]">รายงานผล</Button>
              </div>}
          </div>}
      </td>
    </tr>;
};

/** รายละเอียดหนังสือเข้า */
const IncomingPage = ({ user }: { user: OrgUser }) => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [inc, setInc] = useState<Incoming | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [fileToken, setFileToken] = useState("");

  const load = useCallback(async () => {
    try {
      const [rec, list, token] = await Promise.all([
        pb.collection("incoming").getOne<Incoming>(id, { expand: "departments,orderBy" }),
        pb.collection("assignments").getFullList<Assignment>({ filter: `incoming = "${id}"`, expand: "department,assignee,doneBy", sort: "created" }),
        pb.files.getToken(),
      ]);
      setInc(rec);
      setAssignments(list);
      setFileToken(token);
    } catch (err) {
      toast({ title: "เปิดหนังสือไม่ได้", description: errorText(err), variant: "destructive" });
      navigate("/incoming");
    }
  }, [id, navigate, toast]);
  useEffect(() => { load(); }, [load]);

  if (!inc) return <p className="py-8 text-center text-gray-500">กำลังโหลด...</p>;
  const rows: [string, string][] = [["เลขทะเบียนรับ", toThaiDigits(String(inc.no))], ["ที่", inc.refNo], ["ลงวันที่", inc.docDate], ["จาก", inc.fromText], ["ถึง", inc.toText], ["เรื่อง", inc.subject], ["วันที่รับ", formatMemoDate(new Date(inc.created))]];
  return <div className="space-y-3">
      <Link to="/incoming" className="text-blue-800 hover:underline">← หนังสือเข้า</Link>
      <section className="rounded bg-white p-4 shadow">
        <div className="mb-2 flex items-center gap-3">
          <h1 className="text-[20pt] font-bold">{inc.subject}</h1>
          {inc.urgency && <span className="font-bold text-red-600">{inc.urgency}</span>}
          <IncomingBadge inc={inc} />
        </div>
        <dl className="grid grid-cols-[9rem_1fr] gap-y-1 text-[14pt]">
          {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-gray-600">{k}</dt><dd>{v}</dd></div>)}
          <dt className="text-gray-600">ไฟล์</dt>
          <dd>{inc.files.length ? inc.files.map(f => <a key={f} href={pb.files.getURL(inc, f, { token: fileToken })} target="_blank" rel="noreferrer" className="mr-3 text-blue-800 underline">{f.replace(/_[a-z0-9]{10}(\.\w+)$/i, "$1")}</a>) : <span className="text-gray-500">ไม่มี</span>}</dd>
          {inc.document && <><dt className="text-gray-600">หนังสือต้นฉบับ</dt><dd><Link to={`/doc/${inc.document}`} className="text-blue-800 underline">เปิดหนังสือ (หนังสือภายใน)</Link></dd></>}
          {inc.order && <><dt className="text-gray-600">การสั่งการ</dt><dd>{inc.order}<span className="ml-2 text-[12pt] text-gray-500">{displayName(inc.expand?.orderBy)}{inc.orderedAt && ` · ${fmtTime(inc.orderedAt)}`}</span></dd></>}
          {inc.dueDate && <><dt className="text-gray-600">กำหนดเสร็จ</dt><dd>{formatMemoDate(new Date(inc.dueDate))}</dd></>}
        </dl>
      </section>
      {inc.status === "await_order" && user.role === "commander" && <OrderForm inc={inc} onDone={load} />}
      {inc.status === "await_order" && user.role !== "commander" && <p className="rounded bg-blue-50 p-3 text-blue-900">เสนอผู้บังคับบัญชาแล้ว รอสั่งการ</p>}
      {assignments.length > 0 && <section className="rounded bg-white p-4 shadow">
          <h2 className="mb-2 text-[18pt] font-bold">การปฏิบัติของแผนก</h2>
          <table className="data-table w-full text-[14pt]">
            <thead className="bg-gray-50 text-left"><tr><th className="px-2">แผนก</th><th className="px-2">สถานะ</th><th className="px-2">ผลการปฏิบัติ</th></tr></thead>
            <tbody>{assignments.map(a => <AssignmentRow key={a.id} a={a} user={user} onDone={load} />)}</tbody>
          </table>
        </section>}
      <section className="rounded bg-white p-4 shadow">
        <h2 className="mb-2 text-[16pt] font-bold">ประวัติ</h2>
        <ol data-incoming-history className="space-y-1 text-[13pt]">
          {(inc.history ?? []).map((h, i) => <li key={i}><b>{INCOMING_ACTION_LABELS[h.action] ?? h.action}</b> · {h.name} · <span className="text-gray-500">{fmtTime(h.at)}</span>{h.note && <> · {h.note}</>}</li>)}
        </ol>
      </section>
    </div>;
};

export default IncomingPage;

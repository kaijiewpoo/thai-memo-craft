import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatMemoDate, toThaiDigits } from "@/lib/thaiDate";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/org/InboxPage";
import { ASSIGNMENT_LABELS, daysSince, displayName, errorText, pb, type Assignment, type Department, type OrgDoc, type OrgUser } from "@/org/pb";

const STUCK_DAYS = 3;
const th = (n: number) => toThaiDigits(String(n));

/** รายงานงานค้าง: หนังสือออกที่ยังไม่ออกเลข และหนังสือเข้าที่แผนกยังไม่รายงานผล */
const ReportsPage = ({ user }: { user: OrgUser }) => {
  const { toast } = useToast();
  const [docs, setDocs] = useState<OrgDoc[] | null>(null);
  const [asgs, setAsgs] = useState<Assignment[]>([]);
  const [depts, setDepts] = useState<Department[]>([]);
  const load = useCallback(async () => {
    try {
      const [d, a, ds] = await Promise.all([
        pb.collection("documents").getFullList<OrgDoc>({ filter: `status != "draft" && status != "issued"`, sort: "updated", expand: "owner,department" }),
        pb.collection("assignments").getFullList<Assignment>({ filter: `status != "done"`, sort: "created", expand: "incoming,department,assignee" }),
        pb.collection("departments").getFullList<Department>({ sort: "sort" }),
      ]);
      setDocs(d);
      setAsgs(a);
      setDepts(ds);
    } catch (err) {
      toast({ title: "โหลดรายงานไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  if (!docs) return <p className="py-8 text-center text-gray-500">กำลังโหลด...</p>;

  const overdue = (a: Assignment) => { const due = a.expand?.incoming?.dueDate; return !!due && daysSince(due) > 0; };
  const summary = depts.map(d => ({
    d,
    out: docs.filter(x => x.department === d.id).length,
    inc: asgs.filter(x => x.department === d.id).length,
    late: asgs.filter(x => x.department === d.id && overdue(x)).length,
  })).filter(s => s.out || s.inc);
  const today = formatMemoDate(new Date());

  return <div className="space-y-4">
      <div className="flex items-center gap-2 print:hidden">
        <h1 className="text-[24pt] font-bold">รายงานงานค้าง</h1>
        <span className="text-gray-500">{user.role === "staff" || user.role === "head" ? "(เฉพาะที่สิทธิ์ของคุณเห็นได้)" : "(ทั้งหน่วย)"}</span>
        <Button variant="outline" className="ml-auto bg-white" onClick={() => window.print()}>พิมพ์รายงาน</Button>
      </div>
      <p className="hidden text-center text-[20pt] font-bold print:block">รายงานงานค้าง ณ วันที่ {today}</p>

      <section data-report-summary className="rounded bg-white p-4 shadow">
        <h2 className="mb-2 text-[22pt] font-bold">สรุปตามแผนก</h2>
        {summary.length === 0 ? <p className="text-gray-500">ไม่มีงานค้าง</p> : <table className="data-table w-full text-[18pt]">
            <thead className="bg-gray-50 text-left"><tr><th className="px-2">แผนก</th><th className="px-2 text-center">หนังสือออกค้าง</th><th className="px-2 text-center">หนังสือเข้ายังไม่รายงานผล</th><th className="px-2 text-center">เลยกำหนด</th></tr></thead>
            <tbody>{summary.map(s => <tr key={s.d.id} data-summary={s.d.id} className="border-t">
                <td className="px-2">{s.d.name}</td><td className="px-2 text-center">{th(s.out)}</td><td className="px-2 text-center">{th(s.inc)}</td>
                <td className={cn("px-2 text-center", s.late && "font-bold text-red-700")}>{th(s.late)}</td>
              </tr>)}</tbody>
          </table>}
      </section>

      <section className="rounded bg-white p-4 shadow">
        <h2 className="mb-2 text-[22pt] font-bold">หนังสือออกที่ยังไม่ออกเลข ({th(docs.length)})</h2>
        {docs.length > 0 && <table data-report-out className="data-table w-full text-[18pt]">
            <thead className="bg-gray-50 text-left"><tr><th className="px-2">เรื่อง</th><th className="px-2">ผู้ร่าง / แผนก</th><th className="px-2">สถานะ</th><th className="px-2 text-center">ค้างในขั้นนี้ (วัน)</th></tr></thead>
            <tbody>{docs.map(d => {
              const days = daysSince(d.updated);
              return <tr key={d.id} className="border-t">
                  <td className="px-2"><Link to={`/doc/${d.id}`} className="text-blue-800 hover:underline">{d.title || "(ไม่มีชื่อเรื่อง)"}</Link></td>
                  <td className="px-2 text-[16pt]">{displayName(d.expand?.owner)}<br /><span className="text-gray-500">{d.expand?.department?.name}</span></td>
                  <td className="px-2"><StatusBadge status={d.status} /></td>
                  <td className={cn("px-2 text-center", days >= STUCK_DAYS && "font-bold text-red-700")}>{th(days)}</td>
                </tr>;
            })}</tbody>
          </table>}
      </section>

      <section className="rounded bg-white p-4 shadow">
        <h2 className="mb-2 text-[22pt] font-bold">หนังสือเข้าที่แผนกยังไม่รายงานผล ({th(asgs.length)})</h2>
        {asgs.length > 0 && <table data-report-in className="data-table w-full text-[18pt]">
            <thead className="bg-gray-50 text-left"><tr><th className="px-2">รับที่</th><th className="px-2">เรื่อง</th><th className="px-2">แผนก</th><th className="px-2">สถานะ</th><th className="px-2">กำหนดเสร็จ</th></tr></thead>
            <tbody>{asgs.map(a => {
              const inc = a.expand?.incoming;
              return <tr key={a.id} data-late={overdue(a) ? "1" : "0"} className="border-t">
                  <td className="px-2 text-center">{inc ? th(inc.no) : ""}</td>
                  <td className="px-2">{inc && <Link to={`/incoming/${inc.id}`} className="text-blue-800 hover:underline">{inc.subject}</Link>}</td>
                  <td className="px-2 text-[16pt]">{a.expand?.department?.name}</td>
                  <td className="px-2 text-[16pt]">{ASSIGNMENT_LABELS[a.status]}{a.expand?.assignee && <><br />{displayName(a.expand.assignee)}</>}</td>
                  <td className={cn("whitespace-nowrap px-2 text-[16pt]", overdue(a) && "font-bold text-red-700")}>{inc?.dueDate ? formatMemoDate(new Date(inc.dueDate)) + (overdue(a) ? " (เลยกำหนด)" : "") : "-"}</td>
                </tr>;
            })}</tbody>
          </table>}
      </section>
    </div>;
};

export default ReportsPage;

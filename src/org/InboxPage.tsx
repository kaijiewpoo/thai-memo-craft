import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useRealtime } from "@/org/useRealtime";
import { docTypeLabel } from "@/lib/documents";
import { emptyMemo, parseMemo } from "@/lib/memoDraft";
import { formatMemoDate } from "@/lib/thaiDate";
import { cn } from "@/lib/utils";
import { displayName, errorText, memoFromTemplate, pb, STATUS_COLORS, STATUS_LABELS, waitingFilter, type OrgDoc, type OrgUser, type Status, type Template } from "@/org/pb";
import TemplatesDialog from "@/org/TemplatesDialog";

type Tab = "waiting" | "mine" | "all";
const TABS: [Tab, string][] = [["waiting", "รอฉันดำเนินการ"], ["mine", "หนังสือที่ฉันร่าง"], ["all", "ทั้งหมดที่ฉันเห็นได้"]];

export const StatusBadge = ({ status }: { status: Status }) => <span className={cn("whitespace-nowrap rounded px-2 text-[12pt]", STATUS_COLORS[status])}>{STATUS_LABELS[status] ?? status}</span>;

/** กล่องงาน: งานที่รอเรา หนังสือของเรา และทั้งหมดที่สิทธิ์ให้เห็น */
const InboxPage = ({ user }: { user: OrgUser }) => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("waiting");
  const [docs, setDocs] = useState<OrgDoc[] | null>(null);
  const [waitingCount, setWaitingCount] = useState(0);
  const [query, setQuery] = useState("");
  const [tplOpen, setTplOpen] = useState(false);

  const load = useCallback(async () => {
    const filters: Record<Tab, string> = { waiting: waitingFilter(user), mine: `owner = "${user.id}"`, all: "" };
    let filter = filters[tab];
    if (query.trim()) filter = `${filter ? `(${filter}) && ` : ""}(title ~ ${JSON.stringify(query.trim())} || refNo ~ ${JSON.stringify(query.trim())})`;
    try {
      const [list, waiting] = await Promise.all([
        pb.collection("documents").getList<OrgDoc>(1, 200, { filter, sort: "-updated", expand: "owner,department" }),
        pb.collection("documents").getList(1, 1, { filter: waitingFilter(user), fields: "id" }),
      ]);
      setDocs(list.items);
      setWaitingCount(waiting.totalItems);
    } catch (err) {
      toast({ title: "โหลดรายการไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  }, [tab, query, user, toast]);
  useEffect(() => { load(); }, [load]);
  // มีคนส่งงานมาให้ รายการอัปเดตเอง
  useRealtime(load);

  const createDoc = async (tpl?: Template) => {
    try {
      const memo = tpl ? memoFromTemplate(tpl.memo) : emptyMemo;
      const doc = await pb.collection("documents").create<OrgDoc>({ title: tpl ? memo.subject : "", memo, status: "draft", owner: user.id, department: user.department });
      navigate(`/doc/${doc.id}`);
    } catch (err) {
      toast({ title: "สร้างหนังสือไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  };

  return <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {TABS.map(([key, label]) => <Button key={key} variant={tab === key ? "default" : "outline"} className={cn(tab === key ? "bg-[#4b2a85] hover:bg-[#3b1f6b]" : "bg-white")} onClick={() => setTab(key)}>
            {label}{key === "waiting" && waitingCount > 0 && <span className="ml-2 rounded-full bg-red-600 px-2 text-[12pt] text-white">{waitingCount}</span>}
          </Button>)}
        <input type="search" aria-label="ค้นหาหนังสือ" value={query} onChange={e => setQuery(e.target.value)} placeholder="ค้นหาเรื่องหรือเลขที่" className="ml-auto rounded border px-3 py-1 text-[14pt] outline-none focus:border-blue-500" />
        <Button variant="outline" className="bg-white" onClick={() => setTplOpen(true)}>ร่างจากต้นแบบ</Button>
        <Button onClick={() => createDoc()} className="bg-blue-700 hover:bg-blue-800">+ ร่างหนังสือใหม่</Button>
      </div>
      {docs === null ? <p className="py-8 text-center text-gray-500">กำลังโหลด...</p> : docs.length === 0 ? <p className="rounded bg-white py-8 text-center text-gray-500">{tab === "waiting" ? "ไม่มีงานค้าง" : "ยังไม่มีหนังสือ"}</p> : <table className="data-table w-full overflow-hidden rounded bg-white text-[14pt] shadow">
          <thead className="bg-gray-50 text-left">
            <tr><th className="px-3 py-1">เรื่อง</th><th className="px-3">แบบ</th><th className="px-3">ผู้ร่าง / แผนก</th><th className="px-3">สถานะ</th><th className="px-3">ที่</th><th className="px-3">แก้ไขล่าสุด</th></tr>
          </thead>
          <tbody>
            {docs.map(d => {
              const memo = parseMemo(d.memo);
              return <tr key={d.id} data-doc={d.id} className="border-t hover:bg-blue-50">
                  <td className="px-3 py-1"><Link to={`/doc/${d.id}`} className="font-bold text-blue-800 hover:underline">{d.title || memo.subject || "(ไม่มีชื่อเรื่อง)"}</Link>{memo.urgency && <span className="ml-2 font-bold text-red-600">{memo.urgency}</span>}</td>
                  <td className="px-3 text-[12pt]">{docTypeLabel(memo)}</td>
                  <td className="px-3 text-[12pt]">{displayName(d.expand?.owner)}<br /><span className="text-gray-500">{d.expand?.department?.name}</span></td>
                  <td className="px-3"><StatusBadge status={d.status} /></td>
                  <td className="whitespace-nowrap px-3 text-[12pt]">{d.refNo}</td>
                  <td className="whitespace-nowrap px-3 text-[12pt]">{formatMemoDate(new Date(d.updated))}</td>
                </tr>;
            })}
          </tbody>
        </table>}
      <TemplatesDialog open={tplOpen} onOpenChange={setTplOpen} user={user} onPick={t => { setTplOpen(false); createDoc(t); }} />
    </div>;
};

export default InboxPage;

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { parseMemo, sameMemoJson, type Memo } from "@/lib/memoDraft";
import ThaiMemoForm from "@/pages/Index";
import { StatusBadge } from "@/org/InboxPage";
import { ACTION_LABELS, availableActions, canEdit, displayName, errorText, pb, type Department, type OrgDoc, type OrgUser } from "@/org/pb";

const fmtTime = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });

/** หน้าหนังสือ: ใช้หน้ากรอกเดียวกับแบบบุคคล บันทึกอัตโนมัติ และปุ่มขั้นตอนงาน */
const DocPage = ({ user }: { user: OrgUser }) => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [doc, setDoc] = useState<OrgDoc | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [depts, setDepts] = useState<Department[]>([]);
  const [toDepts, setToDepts] = useState<string[]>([]);
  const [linkedIncoming, setLinkedIncoming] = useState<string | null>(null);
  const lastSaved = useRef("");
  const timer = useRef<number>();
  const pending = useRef<Memo | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await pb.collection("documents").getOne<OrgDoc>(id, { expand: "owner,department" });
      lastSaved.current = JSON.stringify(parseMemo(d.memo));
      setDoc(d);
    } catch (err) {
      toast({ title: "เปิดหนังสือไม่ได้", description: errorText(err), variant: "destructive" });
      navigate("/");
    }
  }, [id, navigate, toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { pb.collection("departments").getFullList<Department>({ sort: "sort" }).then(setDepts).catch(() => {}); }, []);
  // หนังสือภายในที่ส่งถึงแผนกแล้ว
  useEffect(() => {
    if (doc?.status !== "issued") return;
    pb.collection("incoming").getList(1, 1, { filter: `document = "${doc.id}"`, fields: "id" }).then(r => setLinkedIncoming(r.items[0]?.id ?? null)).catch(() => {});
  }, [doc?.id, doc?.status]);

  const editable = !!doc && canEdit(user, doc);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const memo = pending.current;
    pending.current = null;
    if (!memo || !doc) return;
    const json = JSON.stringify(memo);
    if (json === lastSaved.current) { setSaveState("saved"); return; }
    try {
      await pb.collection("documents").update(doc.id, { memo, title: memo.subject || memo.orderIssuer || "" });
      lastSaved.current = json;
      setSaveState("saved");
    } catch (err) {
      setSaveState("error");
      toast({ title: "บันทึกไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  }, [doc, toast]);

  const onChange = useCallback((memo: Memo) => {
    if (!editable || sameMemoJson(memo, lastSaved.current)) return;
    pending.current = memo;
    setSaveState("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 800);
  }, [editable, flush]);
  // ออกจากหน้าแล้วบันทึกที่ค้างอยู่
  useEffect(() => () => { flush(); }, [flush]);

  const act = async (action: string) => {
    let note = "";
    if (action === "return") {
      note = window.prompt("เหตุผลที่ส่งกลับให้แก้") ?? "";
      if (!note.trim()) return;
    } else if (!window.confirm(`ยืนยัน "${ACTION_LABELS[action]}"?`)) return;
    setBusy(true);
    try {
      await flush();
      await pb.send(`/api/org/documents/${doc!.id}/action`, { method: "POST", body: { action, note, toDepartments: action === "issue" ? toDepts : [] } });
      toast({ title: ACTION_LABELS[action] + "แล้ว" });
      await load();
    } catch (err) {
      toast({ title: "ทำรายการไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const saveTemplate = async () => {
    if (!doc) return;
    await flush();
    const memo = pending.current ?? parseMemo(JSON.parse(lastSaved.current || "null") ?? doc.memo);
    const name = window.prompt("ชื่อต้นแบบ", memo.subject || "")?.trim();
    if (!name) return;
    const shared = window.confirm("ให้ทุกแผนกใช้ต้นแบบนี้ได้?\n(ตกลง = ทุกแผนก, ยกเลิก = เฉพาะแผนกของฉัน)");
    try {
      await pb.collection("templates").create({ name, memo, department: shared ? "" : user.department, createdBy: user.id });
      toast({ title: "บันทึกต้นแบบแล้ว", description: name });
    } catch (err) {
      toast({ title: "บันทึกต้นแบบไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  };

  const remove = async () => {
    if (!doc || !window.confirm("ลบร่างหนังสือนี้? ลบแล้วกู้คืนไม่ได้")) return;
    try {
      await pb.collection("documents").delete(doc.id);
      navigate("/");
    } catch (err) {
      toast({ title: "ลบไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  };

  if (!doc) return <p className="p-8 text-center font-sarabun text-[20pt] text-gray-500">กำลังโหลด...</p>;
  const actions = availableActions(user, doc);
  const history = doc.history ?? [];
  const lastReturn = [...history].reverse().find(h => h.action === "return");

  const panel = <div data-org-panel className="w-full space-y-2 min-[1180px]:w-auto rounded-md bg-white p-3 text-[19pt] shadow">
      <Link to="/" className="text-blue-800 hover:underline">← หนังสือออก</Link>
      <div><StatusBadge status={doc.status} /></div>
      <p className="leading-tight">ผู้ร่าง: {displayName(doc.expand?.owner)}<br /><span className="text-gray-500">{doc.expand?.department?.name}</span></p>
      {doc.refNo && <p>ที่ {doc.refNo}</p>}
      {doc.status === "returned" && lastReturn && <p className="rounded bg-red-50 p-1 leading-tight text-red-800">ส่งกลับโดย {lastReturn.name}: {lastReturn.note}</p>}
      <p className="text-[18pt] text-gray-600">{editable ? saveState === "saving" ? "กำลังบันทึก..." : saveState === "error" ? "บันทึกไม่สำเร็จ" : "บันทึกอัตโนมัติแล้ว" : "อ่านอย่างเดียว"}</p>
      {actions.includes("issue") && <fieldset data-to-depts className="rounded border p-1 text-[17pt] leading-tight">
          <legend className="px-1 text-[18pt]">ส่งถึงแผนกภายในด้วย (ถ้ามี)</legend>
          {depts.filter(d => d.id !== doc.department).map(d => <label key={d.id} className="flex items-start gap-1">
              <input type="checkbox" className="mt-1" checked={toDepts.includes(d.id)} onChange={e => setToDepts(p => e.target.checked ? [...p, d.id] : p.filter(x => x !== d.id))} />
              {d.short || d.name}
            </label>)}
        </fieldset>}
      {actions.map(a => <Button key={a} disabled={busy} onClick={() => act(a)} variant={a === "return" ? "outline" : "default"} className={a === "return" ? "w-full border-red-400 text-red-700" : "w-full bg-[#4b2a85] hover:bg-[#3b1f6b]"}>{ACTION_LABELS[a]}</Button>)}
      {linkedIncoming && <Link to={`/incoming/${linkedIncoming}`} className="block text-blue-800 hover:underline">ติดตามการปฏิบัติของแผนก →</Link>}
      <Button variant="outline" className="w-full" onClick={saveTemplate}>บันทึกเป็นต้นแบบ</Button>
      {doc.status === "draft" && doc.owner === user.id && <Button variant="ghost" className="w-full text-red-600" onClick={remove}>ลบร่าง</Button>}
      <button type="button" className="text-[16pt] text-blue-800 hover:underline" onClick={() => setShowHistory(v => !v)}>{showHistory ? "ซ่อนประวัติ" : `ประวัติ (${history.length})`}</button>
      {showHistory && <ol className="max-h-48 space-y-1 overflow-y-auto text-[15pt] leading-tight">
          {history.map((h, i) => <li key={i}><b>{ACTION_LABELS[h.action] ?? h.action}</b> · {h.name}<br /><span className="text-gray-500">{fmtTime(h.at)}</span>{h.note && <><br />“{h.note}”</>}</li>)}
        </ol>}
    </div>;

  return <ThaiMemoForm key={doc.id + doc.updated + doc.status} org={{ memo: parseMemo(doc.memo), readOnly: !editable, onChange, panel }} />;
};

export default DocPage;

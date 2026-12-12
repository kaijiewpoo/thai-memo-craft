import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { displayName, errorText, pb, type OrgUser, type Template } from "@/org/pb";

/** ต้นแบบหนังสือที่ใช้ร่วมกัน: เลือกเพื่อเริ่มร่าง หรือลบต้นแบบที่ตัวเองสร้าง */
const TemplatesDialog = ({ open, onOpenChange, user, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; user: OrgUser; onPick: (t: Template) => void }) => {
  const { toast } = useToast();
  const [items, setItems] = useState<Template[] | null>(null);
  const load = useCallback(async () => {
    try {
      setItems(await pb.collection("templates").getFullList<Template>({ sort: "name", expand: "createdBy,department" }));
    } catch (err) {
      toast({ title: "โหลดต้นแบบไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  }, [toast]);
  useEffect(() => { if (open) load(); }, [open, load]);
  const remove = async (t: Template) => {
    if (!window.confirm(`ลบต้นแบบ "${t.name}"?`)) return;
    try { await pb.collection("templates").delete(t.id); load(); } catch (err) { toast({ title: "ลบไม่สำเร็จ", description: errorText(err), variant: "destructive" }); }
  };
  const canDelete = (t: Template) => t.createdBy === user.id || user.role === "clerk" || user.role === "admin";
  return <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl font-sarabun text-[19pt]">
        <DialogHeader><DialogTitle className="text-[24pt]">ร่างจากต้นแบบหนังสือ</DialogTitle></DialogHeader>
        <p className="text-[17pt] text-gray-600">บันทึกต้นแบบได้จากหน้าหนังสือ ปุ่ม "บันทึกเป็นต้นแบบ"</p>
        {items === null ? <p className="text-gray-500">กำลังโหลด...</p> : items.length === 0 ? <p className="py-4 text-center text-gray-500">ยังไม่มีต้นแบบ</p> : <ul className="max-h-[60vh] divide-y overflow-y-auto">
            {items.map(t => <li key={t.id} data-template={t.name} className="flex items-center gap-2 py-1">
                <div className="flex-1">
                  <b>{t.name}</b>
                  <div className="text-[16pt] text-gray-500">{t.expand?.department ? `เฉพาะ${t.expand.department.name}` : "ใช้ได้ทุกแผนก"} · {displayName(t.expand?.createdBy)}</div>
                </div>
                <Button size="sm" onClick={() => onPick(t)} className="bg-[#4b2a85] hover:bg-[#3b1f6b]">ใช้ต้นแบบนี้</Button>
                {canDelete(t) && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(t)}>ลบ</Button>}
              </li>)}
          </ul>}
      </DialogContent>
    </Dialog>;
};

export default TemplatesDialog;

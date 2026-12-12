import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { displayName, errorText, pb, ROLE_LABELS, type Department, type OrgUser, type Role } from "@/org/pb";

const field = "mt-1 w-full rounded border px-2 py-1 outline-none focus:border-blue-500";
const ROLES = Object.keys(ROLE_LABELS) as Role[];

/** เพิ่ม/แก้ผู้ใช้ (เฉพาะผู้ดูแลระบบ) */
const UserDialog = ({ edit, depts, onClose, onDone }: { edit: OrgUser | "new" | null; depts: Department[]; onClose: () => void; onDone: () => void }) => {
  const { toast } = useToast();
  const isNew = edit === "new";
  const u = edit && edit !== "new" ? edit : null;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const data: Record<string, unknown> = {
      name: String(f.get("name") ?? "").trim(),
      rank: String(f.get("rank") ?? "").trim(),
      position: String(f.get("position") ?? "").trim(),
      department: f.get("department"),
      role: f.get("role"),
    };
    const password = String(f.get("password") ?? "");
    if (password) {
      if (password.length < 8) { toast({ title: "รหัสผ่านต้องยาวอย่างน้อย ๘ ตัวอักษร", variant: "destructive" }); return; }
      data.password = password;
      data.passwordConfirm = password;
    } else if (isNew) { toast({ title: "ตั้งรหัสผ่านเริ่มต้น", variant: "destructive" }); return; }
    try {
      if (isNew) await pb.collection("users").create({ ...data, email: String(f.get("email") ?? "").trim(), verified: true, emailVisibility: false });
      else await pb.collection("users").update(u!.id, data);
      toast({ title: isNew ? "เพิ่มผู้ใช้แล้ว" : "บันทึกแล้ว" });
      onDone();
    } catch (err) {
      toast({ title: "บันทึกไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  };
  return <Dialog open={!!edit} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-xl font-sarabun text-[19pt]">
        <DialogHeader><DialogTitle className="text-[24pt]">{isNew ? "เพิ่มผู้ใช้" : `แก้ไข ${displayName(u)}`}</DialogTitle></DialogHeader>
        <form key={u?.id ?? "new"} onSubmit={submit} className="grid grid-cols-2 gap-x-4 gap-y-2">
          <label className="col-span-2">อีเมล (ใช้ล็อกอิน)<input name="email" type="email" aria-label="อีเมลผู้ใช้" required={isNew} disabled={!isNew} defaultValue={u?.email} className={field} /></label>
          <label>ยศ<input name="rank" aria-label="ยศ" defaultValue={u?.rank} className={field} placeholder="เช่น ร.ท." /></label>
          <label>ชื่อ สกุล<input name="name" aria-label="ชื่อ สกุล" required defaultValue={u?.name} className={field} /></label>
          <label className="col-span-2">ตำแหน่ง (ใช้ลงชื่อกำกับสำเนาคู่ฉบับ)<input name="position" aria-label="ตำแหน่ง" defaultValue={u?.position} className={field} /></label>
          <label>แผนก
            <select name="department" aria-label="แผนก" defaultValue={u?.department ?? depts[0]?.id} className={field}>
              {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <label>บทบาท
            <select name="role" aria-label="บทบาท" defaultValue={u?.role ?? "staff"} className={field}>
              {ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </label>
          <label className="col-span-2">{isNew ? "รหัสผ่านเริ่มต้น" : "ตั้งรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)"}<input name="password" type="password" autoComplete="new-password" aria-label="รหัสผ่าน" className={field} /></label>
          <div className="col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit" className="bg-[#4b2a85] hover:bg-[#3b1f6b]">บันทึก</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>;
};

/** จัดการผู้ใช้ */
const UsersPage = ({ user }: { user: OrgUser }) => {
  const { toast } = useToast();
  const [users, setUsers] = useState<OrgUser[]>([]);
  const [depts, setDepts] = useState<Department[]>([]);
  const [edit, setEdit] = useState<OrgUser | "new" | null>(null);
  const load = useCallback(async () => {
    try {
      const [us, ds] = await Promise.all([
        pb.collection("users").getFullList<OrgUser>({ sort: "name" }),
        pb.collection("departments").getFullList<Department>({ sort: "sort" }),
      ]);
      setUsers(us);
      setDepts(ds);
    } catch (err) {
      toast({ title: "โหลดรายชื่อไม่สำเร็จ", description: errorText(err), variant: "destructive" });
    }
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  if (user.role !== "admin") return <p className="rounded bg-white py-8 text-center text-gray-500">หน้านี้สำหรับผู้ดูแลระบบ</p>;
  const remove = async (u: OrgUser) => {
    if (u.id === user.id) { toast({ title: "ลบบัญชีของตัวเองไม่ได้", variant: "destructive" }); return; }
    if (!window.confirm(`ลบผู้ใช้ ${displayName(u)}? ลบแล้วกู้คืนไม่ได้`)) return;
    try {
      await pb.collection("users").delete(u.id);
      load();
    } catch (err) {
      toast({ title: "ลบไม่สำเร็จ", description: `${errorText(err)} (ผู้ใช้ที่มีหนังสือในระบบแล้วลบไม่ได้ ให้เปลี่ยนรหัสผ่านแทน)`, variant: "destructive" });
    }
  };
  return <div>
      <div className="mb-3 flex items-center gap-2">
        <h1 className="text-[24pt] font-bold">ผู้ใช้ ({users.length})</h1>
        <Button onClick={() => setEdit("new")} className="ml-auto bg-blue-700 hover:bg-blue-800">+ เพิ่มผู้ใช้</Button>
      </div>
      {depts.map(d => {
        const members = users.filter(u => u.department === d.id);
        return <section key={d.id} className="mb-3 rounded bg-white p-3 shadow">
            <h2 className="font-bold">{d.name} <span className="font-normal text-gray-500">({members.length})</span></h2>
            {members.length > 0 && <table className="data-table w-full text-[18pt]">
                <tbody>
                  {members.map(u => <tr key={u.id} data-user={u.email} className="border-t">
                      <td className="w-1/4 py-1">{displayName(u)}</td>
                      <td className="w-1/4">{u.position}</td>
                      <td>{ROLE_LABELS[u.role] ?? u.role}</td>
                      <td className="text-[16pt] text-gray-500">{u.email}</td>
                      <td className="whitespace-nowrap text-right">
                        <Button size="sm" variant="outline" onClick={() => setEdit(u)}>แก้ไข</Button>
                        <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(u)}>ลบ</Button>
                      </td>
                    </tr>)}
                </tbody>
              </table>}
          </section>;
      })}
      <UserDialog edit={edit} depts={depts} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load(); }} />
    </div>;
};

export default UsersPage;

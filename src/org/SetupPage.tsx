import { useState } from "react";
import { Button } from "@/components/ui/button";
import { errorText, pb } from "@/org/pb";

export type SetupInfo = { needed: boolean; local: boolean; departments: { id: string; name: string }[]; unitName: string };

const field = "mt-1 w-full rounded border px-3 py-1 outline-none focus:border-blue-500";

/** ตั้งค่าครั้งแรก: สร้างผู้ดูแลระบบคนแรก ตั้งชื่อหน่วยและรหัสหน่วยสำหรับออกเลข */
const SetupPage = ({ info }: { info: SetupInfo }) => {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!info.local) return <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4 font-sarabun text-[20pt]">
      <div className="max-w-lg rounded-lg bg-white p-6 text-center shadow-lg">
        <h1 className="text-[26pt] font-bold">ระบบยังไม่ได้ตั้งค่าครั้งแรก</h1>
        <p className="mt-3">ผู้ดูแลระบบต้องตั้งค่าที่เครื่องแม่ข่าย โดยเปิด <b>http://localhost:8090</b> ที่เครื่องนั้น</p>
      </div>
    </div>;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (f.password !== f.password2) { setError("รหัสผ่านสองช่องไม่ตรงกัน"); return; }
    setBusy(true);
    setError("");
    try {
      await pb.send("/api/org/setup", { method: "POST", body: f });
      await pb.collection("users").authWithPassword(f.email.trim(), f.password);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  return <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4 font-sarabun text-[20pt]">
      <form onSubmit={submit} className="w-[40rem] rounded-lg bg-white p-6 shadow-lg">
        <img src={`${import.meta.env.BASE_URL}garuda.png`} alt="ตราครุฑ" className="mx-auto h-20" />
        <h1 className="mt-2 text-center text-[26pt] font-bold">ตั้งค่าระบบครั้งแรก</h1>
        <p className="text-center text-[17pt] text-gray-600">สร้างบัญชีผู้ดูแลระบบคนแรก จากนั้นเพิ่มผู้ใช้คนอื่นได้ที่เมนู "ผู้ใช้"</p>
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
          <label className="col-span-2">ชื่อหน่วย<input name="unitName" aria-label="ชื่อหน่วย" defaultValue={info.unitName} className={field} /></label>
          <label className="col-span-2">รหัสหน่วยสำหรับออกเลข "ที่"<input name="unitPrefix" aria-label="รหัสหน่วย" placeholder="เช่น กห ๐๔๘๓.๑๒ (ตั้งภายหลังที่หน้าทะเบียนกลางก็ได้)" className={field} /></label>
          <label>ยศ<input name="rank" aria-label="ยศ" className={field} /></label>
          <label>ชื่อ สกุล<input name="name" aria-label="ชื่อ สกุล" required className={field} /></label>
          <label>ตำแหน่ง<input name="position" aria-label="ตำแหน่ง" className={field} /></label>
          <label>แผนก
            <select name="department" aria-label="แผนก" className={field}>
              {info.departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <label className="col-span-2">อีเมล (ใช้ล็อกอิน)<input name="email" type="email" autoComplete="username" aria-label="อีเมล" required className={field} /></label>
          <label>รหัสผ่าน (อย่างน้อย ๘ ตัว)<input name="password" type="password" autoComplete="new-password" aria-label="รหัสผ่าน" required minLength={8} className={field} /></label>
          <label>ยืนยันรหัสผ่าน<input name="password2" type="password" autoComplete="new-password" aria-label="ยืนยันรหัสผ่าน" required minLength={8} className={field} /></label>
        </div>
        <p className="mt-3 text-[16pt] text-gray-600">อีเมลและรหัสผ่านนี้ใช้เข้าหน้าผู้ดูแลฐานข้อมูล (http://localhost:8090/_/) ได้ด้วย</p>
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
        <Button type="submit" disabled={busy} className="mt-4 w-full bg-[#4b2a85] text-[19pt] hover:bg-[#3b1f6b]">{busy ? "กำลังตั้งค่า..." : "เริ่มใช้งาน"}</Button>
      </form>
    </div>;
};

export default SetupPage;

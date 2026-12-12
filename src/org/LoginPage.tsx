import { useState } from "react";
import { Button } from "@/components/ui/button";
import { errorText, pb } from "@/org/pb";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await pb.collection("users").authWithPassword(email.trim(), password);
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(status === 400 ? "อีเมลหรือรหัสผ่านไม่ถูกต้อง" : errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4 font-sarabun text-[16pt]">
      <form onSubmit={submit} className="w-[26rem] rounded-lg bg-white p-6 shadow-lg">
        <img src={`${import.meta.env.BASE_URL}garuda.png`} alt="ตราครุฑ" className="mx-auto h-20" />
        <h1 className="mt-2 text-center text-[22pt] font-bold">ระบบงานสารบรรณ กองการศึกษา</h1>
        <label className="mt-4 block">อีเมล
          <input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full rounded border px-3 py-1 outline-none focus:border-blue-500" />
        </label>
        <label className="mt-3 block">รหัสผ่าน
          <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded border px-3 py-1 outline-none focus:border-blue-500" />
        </label>
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
        <Button type="submit" disabled={busy} className="mt-4 w-full bg-[#4b2a85] text-[15pt] hover:bg-[#3b1f6b]">{busy ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}</Button>
        <p className="mt-3 text-center text-[12pt] text-gray-500">ยังไม่มีบัญชีหรือลืมรหัสผ่าน ติดต่อผู้ดูแลระบบของหน่วย</p>
      </form>
    </div>;
};

export default LoginPage;

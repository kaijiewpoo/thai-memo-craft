import { useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { currentUser, displayName, pb, ROLE_LABELS, type OrgUser } from "@/org/pb";
import LoginPage from "@/org/LoginPage";
import SetupPage, { type SetupInfo } from "@/org/SetupPage";
import InboxPage from "@/org/InboxPage";
import DocPage from "@/org/DocPage";
import RegisterPage from "@/org/RegisterPage";
import IncomingListPage from "@/org/IncomingListPage";
import IncomingPage from "@/org/IncomingPage";
import ReportsPage from "@/org/ReportsPage";
import UsersPage from "@/org/UsersPage";

const NavBar = ({ user }: { user: OrgUser }) => {
  const { pathname } = useLocation();
  const link = (to: string, label: string) => <Link to={to} className={cn("shrink-0 rounded px-3 py-1 hover:bg-white/15", pathname === to && "bg-white/20")}>{label}</Link>;
  // จอกว้าง: แถวเดียว / จอแคบ: ชื่อระบบกับผู้ใช้อยู่บน เมนูเป็นแถวล่าง เลื่อนซ้ายขวาได้
  return <header className="sticky top-0 z-40 flex flex-wrap items-center gap-x-2 gap-y-1 bg-[#4b2a85] px-4 py-2 text-[15pt] text-white print:hidden">
      <span className="mr-2 hidden font-bold sm:inline">ระบบงานสารบรรณ กองการศึกษา</span>
      <nav className="order-last -mx-1 flex w-full gap-1 overflow-x-auto whitespace-nowrap md:order-none md:mx-0 md:w-auto">
        {link("/", "หนังสือออก")}
        {link("/incoming", "หนังสือเข้า")}
        {link("/register", "ทะเบียนกลาง")}
        {link("/reports", "งานค้าง")}
        {user.role === "admin" && link("/users", "ผู้ใช้")}
      </nav>
      <span className="ml-auto min-w-0 truncate text-[13pt]">{displayName(user)} · {ROLE_LABELS[user.role] ?? user.role}</span>
      <Button size="sm" variant="secondary" onClick={() => pb.authStore.clear()}>ออกจากระบบ</Button>
    </header>;
};

const Shell = ({ user, children }: { user: OrgUser; children: React.ReactNode }) => <div className="min-h-screen bg-gray-100 font-sarabun text-[15pt]">
    <NavBar user={user} />
    <main className="mx-auto max-w-6xl p-3 sm:p-4">{children}</main>
  </div>;

/** แบบองค์กร: ต้องล็อกอิน ข้อมูลอยู่ที่ PocketBase ของหน่วย */
const OrgApp = () => {
  const [user, setUser] = useState(currentUser);
  useEffect(() => pb.authStore.onChange(() => setUser(currentUser())), []);
  // ต่ออายุการล็อกอิน และอ่านบทบาทล่าสุด
  useEffect(() => {
    if (pb.authStore.isValid) pb.collection("users").authRefresh().catch(() => pb.authStore.clear());
  }, []);
  // ยังไม่มีผู้ใช้เลย: หน้าตั้งค่าครั้งแรก
  const [setup, setSetup] = useState<SetupInfo | null>(null);
  useEffect(() => {
    if (!user) pb.send<SetupInfo>("/api/org/setup", {}).then(setSetup).catch(() => setSetup(null));
  }, [user]);
  if (!user) return setup?.needed ? <SetupPage info={setup} /> : <LoginPage />;
  return <BrowserRouter>
      <Routes>
        <Route path="/" element={<Shell user={user}><InboxPage user={user} /></Shell>} />
        <Route path="/incoming" element={<Shell user={user}><IncomingListPage user={user} /></Shell>} />
        <Route path="/incoming/:id" element={<Shell user={user}><IncomingPage user={user} /></Shell>} />
        <Route path="/register" element={<Shell user={user}><RegisterPage user={user} /></Shell>} />
        <Route path="/reports" element={<Shell user={user}><ReportsPage user={user} /></Shell>} />
        <Route path="/users" element={<Shell user={user}><UsersPage user={user} /></Shell>} />
        <Route path="/doc/:id" element={<DocPage user={user} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>;
};

export default OrgApp;

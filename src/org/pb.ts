import PocketBase, { type RecordModel } from "pocketbase";
import { parseMemo } from "@/lib/memoDraft";

/** ตอนพัฒนาใช้ PocketBase ที่พอร์ต 8090 ตอนใช้งานจริงหน้าเว็บมาจากเครื่องเดียวกับ PocketBase */
export const pb = new PocketBase(import.meta.env.DEV ? "http://127.0.0.1:8090" : window.location.origin);
pb.autoCancellation(false);

export type Role = "staff" | "head" | "clerk" | "commander" | "admin";
export const ROLE_LABELS: Record<Role, string> = {
  staff: "เจ้าหน้าที่",
  head: "หัวหน้าแผนก",
  clerk: "สารบรรณกลาง",
  commander: "ผู้บังคับบัญชา",
  admin: "ผู้ดูแลระบบ",
};

export type Status = "draft" | "review_head" | "review_clerk" | "sign" | "signed" | "issued" | "returned";
export const STATUS_LABELS: Record<Status, string> = {
  draft: "ร่าง",
  review_head: "รอหัวหน้าแผนกตรวจ",
  review_clerk: "รอสารบรรณกลางตรวจ",
  sign: "เสนอลงนาม",
  signed: "ลงนามแล้ว รอออกเลข",
  issued: "ออกเลขแล้ว",
  returned: "ส่งกลับให้แก้",
};
export const STATUS_COLORS: Record<Status, string> = {
  draft: "bg-gray-200 text-gray-800",
  review_head: "bg-amber-100 text-amber-900",
  review_clerk: "bg-amber-100 text-amber-900",
  sign: "bg-blue-100 text-blue-900",
  signed: "bg-blue-100 text-blue-900",
  issued: "bg-green-100 text-green-900",
  returned: "bg-red-100 text-red-900",
};
export const ACTION_LABELS: Record<string, string> = {
  submit: "ส่งตรวจ",
  approve: "ตรวจผ่าน",
  return: "ส่งกลับให้แก้",
  sign: "ลงนามแล้ว",
  issue: "ออกเลขหนังสือ",
};

export type OrgUser = RecordModel & { name: string; rank: string; position: string; role: Role; department: string; email: string };
export type HistoryItem = { at: string; by: string; name: string; action: string; from: string; to: string; note: string };
export type OrgDoc = RecordModel & {
  title: string;
  memo: unknown;
  status: Status;
  owner: string;
  department: string;
  history: HistoryItem[] | null;
  refNo: string;
  registerNo: number;
  updated: string;
  expand?: { owner?: OrgUser; department?: RecordModel & { name: string } };
};

export const currentUser = () => pb.authStore.record as OrgUser | null;
export const displayName = (u?: Pick<OrgUser, "rank" | "name"> | null) => (u ? [u.rank, u.name].filter(Boolean).join(" ") : "");

/** งานที่รอผู้ใช้คนนี้ดำเนินการ (ตรงกับกติกาใน pb_hooks/workflow.pb.js) */
export const waitingFilter = (u: OrgUser) => {
  const mine = `(owner = "${u.id}" && (status = "draft" || status = "returned"))`;
  if (u.role === "head") return `${mine} || (status = "review_head" && department = "${u.department}")`;
  if (u.role === "clerk") return `${mine} || status = "review_clerk" || status = "signed"`;
  if (u.role === "commander") return `${mine} || status = "sign"`;
  return mine;
};

/** ปุ่มขั้นตอนงานที่ผู้ใช้กดได้ */
export const availableActions = (u: OrgUser, d: OrgDoc): string[] => {
  const owner = d.owner === u.id;
  const sameDept = d.department === u.department;
  if (owner && (d.status === "draft" || d.status === "returned")) return ["submit"];
  if (d.status === "review_head" && u.role === "head" && sameDept) return ["approve", "return"];
  if (d.status === "review_clerk" && u.role === "clerk") return ["approve", "return"];
  if (d.status === "sign" && u.role === "commander") return ["sign", "return"];
  if (d.status === "signed" && u.role === "clerk") return ["issue"];
  return [];
};

/** ผู้ถือเรื่องแก้ไขข้อความได้ */
export const canEdit = (u: OrgUser, d: OrgDoc) =>
  (d.owner === u.id && (d.status === "draft" || d.status === "returned")) ||
  (d.status === "review_head" && u.role === "head" && d.department === u.department) ||
  (d.status === "review_clerk" && u.role === "clerk");

export const errorText = (err: unknown) => {
  const e = err as { response?: { message?: string }; message?: string };
  return e?.response?.message || e?.message || "เกิดข้อผิดพลาด";
};

// ---------- หนังสือเข้า (ระยะที่ ๒) ----------
export type IncomingStatus = "await_order" | "in_progress" | "done" | "noted";
export const INCOMING_LABELS: Record<IncomingStatus, string> = {
  await_order: "รอผู้บังคับบัญชาสั่งการ",
  in_progress: "กำลังปฏิบัติ",
  done: "ปฏิบัติเสร็จแล้ว",
  noted: "ทราบ (ไม่ต้องปฏิบัติ)",
};
export const INCOMING_COLORS: Record<IncomingStatus, string> = {
  await_order: "bg-blue-100 text-blue-900",
  in_progress: "bg-amber-100 text-amber-900",
  done: "bg-green-100 text-green-900",
  noted: "bg-gray-200 text-gray-800",
};
export type AssignmentStatus = "pending" | "assigned" | "done";
export const ASSIGNMENT_LABELS: Record<AssignmentStatus, string> = {
  pending: "รอหัวหน้าแผนกรับเรื่อง",
  assigned: "มอบหมายแล้ว",
  done: "รายงานผลแล้ว",
};
export const INCOMING_ACTION_LABELS: Record<string, string> = {
  register: "ลงทะเบียนรับ",
  order: "สั่งการ",
  note: "ทราบ",
  assign: "มอบหมาย",
  report: "รายงานผล",
};
type Dept = RecordModel & { name: string; short: string };
export type Incoming = RecordModel & {
  year: number; no: number; refNo: string; docDate: string; fromText: string; toText: string; subject: string; urgency: string;
  files: string[]; status: IncomingStatus; order: string; dueDate: string; departments: string[]; orderedAt: string;
  history: HistoryItem[] | null; created: string; document: string;
  expand?: { departments?: Dept[]; orderBy?: OrgUser };
};
export type Assignment = RecordModel & {
  incoming: string; department: string; assignee: string; status: AssignmentStatus; result: string; doneAt: string;
  expand?: { department?: Dept; assignee?: OrgUser; doneBy?: OrgUser; incoming?: Incoming };
};
export type Department = Dept;

/** งานหนังสือเข้าที่รอผู้ใช้คนนี้ (ผู้บังคับบัญชา: รอสั่งการ, หัวหน้าแผนก: รอรับเรื่อง/ยังไม่รายงาน, เจ้าหน้าที่: งานที่ได้รับมอบ) */
export const waitingIncoming = async (u: OrgUser): Promise<Incoming[]> => {
  if (u.role === "commander") return pb.collection("incoming").getFullList<Incoming>({ filter: `status = "await_order"`, sort: "-created" });
  // สารบรรณกลางลงทะเบียนแล้วไม่มีขั้นต่อของตัวเอง ติดตามได้ที่แท็บ "ทั้งหมด"
  if (u.role === "clerk" || u.role === "admin") return [];
  const filter = u.role === "head" ? `department = "${u.department}" && status != "done"` : `assignee = "${u.id}" && status = "assigned"`;
  const list = await pb.collection("assignments").getFullList<Assignment>({ filter, expand: "incoming", sort: "-created" });
  return list.map(a => a.expand?.incoming).filter((x): x is Incoming => !!x);
};

export const isOverdue = (inc: Pick<Incoming, "dueDate" | "status">) => !!inc.dueDate && inc.status === "in_progress" && new Date(inc.dueDate).getTime() < Date.now() - 24 * 3600 * 1000;

// ---------- ระยะที่ ๓ ----------
export type Template = RecordModel & { name: string; memo: unknown; department: string; createdBy: string; expand?: { createdBy?: OrgUser; department?: Department } };

/** ต้นแบบหนังสือ: ล้างค่าที่เป็นของหนังสือฉบับเดิม (เลขที่ วันที่ ผู้ร่าง ผู้ตรวจ) */
export const memoFromTemplate = (memo: unknown) => {
  const m = parseMemo(memo);
  return { ...m, referenceNumber: "", date: undefined, drafterTitle: "", checkers: "" };
};

/** จำนวนวันนับจากวันที่ระบุ */
export const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / (24 * 3600 * 1000));

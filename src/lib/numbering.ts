/**
 * หัวข้อในเนื้อความ (ผนวก ช อนุผนวก ๔ ข้อ ๘ และอนุผนวก ๕)
 * ๑. → ๑.๑ → ๑.๑.๑ → ๑.๑.๑.๑ → (๑) และ "ข้อ ๑" สำหรับระเบียบ ข้อบังคับ
 */
const MARKER = /^(ข้อ[ \t]*)?(\()?([0-9๐-๙]+(?:\.[0-9๐-๙]+)*|[ก-ฮ])(\))?(\.)?([ \t]+)/;

export type ItemMarker = {
  /** ระดับหัวข้อ ๑ = ชั้นต้น; ๐ = ต่อจากหัวข้อก่อนหน้าหนึ่งระดับ (ก. หรือ (๑)) */
  level: number;
  /** ความยาวของเลขหัวข้อและช่องว่างหลังเลข */
  length: number;
  /** เลขหัวข้อถัดไปในระดับเดียวกัน พร้อมช่องว่างเดิม */
  next: string;
};

const bump = (seg: string): string => {
  const thai = /[๐-๙]/.test(seg);
  const n = Number(seg.replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 0x0e50))) + 1;
  const s = String(n);
  return thai ? s.replace(/[0-9]/g, d => String.fromCharCode(0x0e50 + Number(d))) : s;
};

const nextLetter = (c: string) => {
  // ข้าม ฃ ฅ ที่เลิกใช้
  let code = c.charCodeAt(0) + 1;
  while (code === 0x0e03 || code === 0x0e05) code++;
  return String.fromCharCode(Math.min(code, 0x0e2e));
};

export function parseItemMarker(line: string): ItemMarker | null {
  const m = MARKER.exec(line);
  if (!m) return null;
  const [whole, word, open, num, close, dot, space] = m;
  const isLetter = /^[ก-ฮ]$/.test(num);
  // "ก" ต้องมี "." หรือวงเล็บ ไม่ใช่คำธรรมดา
  if (isLetter && !dot && !(open && close)) return null;
  // วงเล็บต้องเปิดปิดครบ
  if (!!open !== !!close) return null;
  const segs = isLetter ? [num] : num.split(".");
  // ๑ ตัวเดียวที่ไม่มีจุด วงเล็บ หรือคำว่า "ข้อ" เป็นตัวเลขในประโยค ไม่ใช่หัวข้อ
  if (!isLetter && segs.length === 1 && !dot && !open && !word) return null;
  const level = word ? 1 : open || isLetter ? 0 : Math.min(segs.length, 4);
  segs[segs.length - 1] = isLetter ? nextLetter(num) : bump(segs[segs.length - 1]);
  const next = `${word ?? ""}${open ?? ""}${segs.join(".")}${close ?? ""}${dot ?? ""}${space}`;
  return { level, length: whole.length, next };
}

/**
 * ระยะย่อหน้าของแต่ละบรรทัดตามระดับหัวข้อ (ข้อ ๘.๔–๘.๕) ข้อความธรรมดาย่อหน้า ๒.๕ ซม.
 * ส่วนบรรทัดที่ตัดขึ้นใหม่ภายในข้อเดียวกันชิดริมซ้าย (ข้อ ๘.๖)
 */
export function itemIndentsCm(lines: string[]): number[] {
  let last = 0;
  return lines.map(line => {
    const marker = parseItemMarker(line);
    if (!marker) {
      // ข้อความธรรมดาเริ่มย่อหน้าใหม่ ระดับหัวข้อกลับไปเริ่มต้น
      if (line.trim()) last = 0;
      return 2.5;
    }
    const level = marker.level || Math.min(last + 1, 5);
    if (marker.level) last = level;
    return 2.5 + (level - 1) * 0.75;
  });
}

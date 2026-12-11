import * as React from "react";
import { cn } from "@/lib/utils";
import { itemIndentsCm, parseItemMarker } from "@/lib/numbering";

type MemoFieldProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value"> & {
  value: string;
  /** ย่อหน้าแรกของทุกบรรทัด 2.5 ซม. สำหรับเนื้อความ หัวข้อย่อยย่อหน้าลดหลั่นตามระดับ */
  indent?: boolean;
  /** กด Enter แล้วขึ้นเลขข้อถัดไป (ช่องเนื้อความที่มี indent ทำเสมอ) */
  numbered?: boolean;
};

// ระยะของปุ่ม Tab เท่ากันทั้งบนจอและตอนพิมพ์
const TAB = "[tab-size:1cm]";
const LINE = "min-h-[1.35em] whitespace-pre-wrap break-words";

/** ตั้งค่าช่องแบบที่ React รับรู้ แล้วส่ง input event ให้ onChange ทำงาน */
const setNativeValue = (el: HTMLTextAreaElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};

const autoResize = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
};

/** ตอนพิมพ์: ข้อความธรรมดา ขึ้นหน้าใหม่ได้โดยไม่ถูกตัด */
const PrintLines = ({ lines, indents }: { lines: string[]; indents: number[] | null }) => (
  <div className="hidden print:block">
    {lines.map((line, i) => (
      <p key={i} className={cn(LINE, TAB)} style={indents ? { textIndent: `${indents[i]}cm` } : undefined}>{line}</p>
    ))}
  </div>
);

/**
 * ช่องเนื้อความ: แต่ละย่อหน้าเป็นช่องของตัวเอง จึงย่อหน้าบนจอได้ตรงกับตอนพิมพ์ทุกบรรทัด
 * Enter ขึ้นย่อหน้าใหม่ (ท้ายข้อต่อเลขข้อให้), Backspace ต้นย่อหน้ารวมกับย่อหน้าก่อน, Tab ใส่ระยะ
 * ค่าทั้งหมดยังเป็นข้อความเดียวคั่นบรรทัดด้วย \n เก็บในช่องซ่อนที่มี name เดิม
 */
const ParagraphField = ({ value, className, onChange, placeholder, name, id, ...props }: Omit<MemoFieldProps, "indent" | "numbered">) => {
  const hidden = React.useRef<HTMLTextAreaElement>(null);
  const refs = React.useRef<(HTMLTextAreaElement | null)[]>([]);
  // ตำแหน่งเคอร์เซอร์ที่ต้องคืนหลังข้อความเปลี่ยน (เช่น แปลงเป็นเลขไทย ขึ้นย่อหน้าใหม่)
  const caret = React.useRef<{ line: number; pos: number } | null>(null);
  const lines = value.split("\n");
  const indents = itemIndentsCm(lines);

  const commit = (next: string[], line: number, pos: number) => {
    caret.current = { line, pos };
    if (hidden.current) setNativeValue(hidden.current, next.join("\n"));
  };

  React.useLayoutEffect(() => {
    refs.current.forEach(autoResize);
    const c = caret.current;
    if (!c) return;
    caret.current = null;
    const el = refs.current[c.line];
    if (!el) return;
    if (document.activeElement !== el) el.focus();
    el.setSelectionRange(c.pos, c.pos);
  }, [value]);

  React.useEffect(() => {
    const resize = () => refs.current.forEach(autoResize);
    // ความสูงเปลี่ยนเมื่อฟอนต์โหลดเสร็จหรือหน้ากว้างเปลี่ยน
    document.fonts?.ready.then(resize);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const handleLineChange = (i: number, el: HTMLTextAreaElement) => {
    // วางข้อความหลายบรรทัด: แยกเป็นหลายย่อหน้า
    const parts = el.value.split(/\r?\n/);
    const next = [...lines.slice(0, i), ...parts, ...lines.slice(i + 1)];
    const last = i + parts.length - 1;
    const pos = parts.length > 1 ? parts[parts.length - 1].length - (el.value.length - el.selectionStart) : el.selectionStart;
    commit(next, last, Math.max(0, pos));
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (e.nativeEvent.isComposing) return;
    const { selectionStart: start, selectionEnd: end } = el;
    const text = el.value;
    if (e.key === "Enter") {
      e.preventDefault();
      // กด Enter ท้ายข้อ ขึ้นเลขข้อถัดไปให้ (แยกกลางย่อหน้า หรือ Shift+Enter ไม่ใส่เลข)
      const marker = !e.shiftKey && start === end && start === text.length ? parseItemMarker(text) : null;
      // ข้อที่มีแต่เลข กด Enter แล้วลบเลขออก
      if (marker && text.length === marker.length && start === text.length) {
        commit([...lines.slice(0, i), "", ...lines.slice(i + 1)], i, 0);
        return;
      }
      const prefix = marker ? marker.next : "";
      const next = [...lines.slice(0, i), text.slice(0, start), prefix + text.slice(end), ...lines.slice(i + 1)];
      commit(next, i + 1, prefix.length);
    } else if (e.key === "Backspace" && start === 0 && end === 0 && i > 0) {
      e.preventDefault();
      const prev = lines[i - 1];
      commit([...lines.slice(0, i - 1), prev + text, ...lines.slice(i + 1)], i - 1, prev.length);
    } else if (e.key === "Delete" && start === text.length && end === start && i < lines.length - 1) {
      e.preventDefault();
      commit([...lines.slice(0, i), text + lines[i + 1], ...lines.slice(i + 2)], i, text.length);
    } else if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      const next = [...lines];
      next[i] = text.slice(0, start) + "\t" + text.slice(end);
      commit(next, i, start + 1);
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && start === end && !e.shiftKey) {
      // ย้ายไปย่อหน้าก่อน/ถัดไปเมื่อเคอร์เซอร์อยู่บรรทัดแรก/บรรทัดสุดท้ายของย่อหน้า
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || el.clientHeight;
      const singleLine = el.scrollHeight <= lineHeight * 1.5;
      const up = e.key === "ArrowUp";
      const target = up ? i - 1 : i + 1;
      if (target < 0 || target >= lines.length) return;
      if (!singleLine && !(up ? start === 0 : start === text.length)) return;
      e.preventDefault();
      caret.current = null;
      const t = refs.current[target];
      t?.focus();
      const pos = Math.min(start, lines[target].length);
      t?.setSelectionRange(pos, pos);
    }
  };

  refs.current.length = lines.length;
  return (
    <div className={cn("min-w-0", !value && "print:hidden", className)}>
      <textarea ref={hidden} name={name} value={value} onChange={onChange} hidden readOnly={!onChange} aria-hidden tabIndex={-1} />
      <div className="rounded-sm focus-within:bg-blue-50 print:hidden" data-paragraphs={name}>
        {lines.map((line, i) => (
          <textarea
            key={i}
            id={i === 0 ? id : undefined}
            ref={el => { refs.current[i] = el; autoResize(el); }}
            rows={1}
            value={line}
            placeholder={i === 0 && !value ? placeholder : undefined}
            onChange={e => handleLineChange(i, e.currentTarget)}
            onKeyDown={e => handleKeyDown(i, e)}
            style={{ textIndent: `${indents[i]}cm` }}
            className={cn("block w-full resize-none overflow-hidden bg-transparent p-0 outline-none placeholder:italic placeholder:text-gray-400/80", LINE, TAB)}
            {...props}
          />
        ))}
      </div>
      <PrintLines lines={lines} indents={indents} />
    </div>
  );
};

/**
 * ช่องกรอกที่สูงตามข้อความ ตอนพิมพ์จะแสดงเป็นข้อความธรรมดา
 * เพื่อให้ขึ้นหน้าใหม่ได้โดยไม่ถูกตัด
 */
const MemoField = ({ value, indent, numbered, className, onKeyDown, ...props }: MemoFieldProps) => {
  const ref = React.useRef<HTMLTextAreaElement>(null);

  // กด Enter ท้ายบรรทัดที่ขึ้นต้นด้วยเลขหัวข้อ จะขึ้นเลขข้อถัดไปให้ ถ้าข้อนั้นว่างจะลบเลขออก
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    const el = e.currentTarget;
    if (!numbered || e.defaultPrevented || e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    if (el.selectionStart !== el.selectionEnd) return;
    const pos = el.selectionStart;
    const lineStart = el.value.lastIndexOf("\n", pos - 1) + 1;
    const line = el.value.slice(lineStart, pos);
    const marker = parseItemMarker(line);
    if (!marker) return;
    e.preventDefault();
    const empty = line.length === marker.length;
    const insert = empty ? "" : `\n${marker.next}`;
    const from = empty ? lineStart : pos;
    const updated = el.value.slice(0, from) + insert + el.value.slice(pos);
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(el, updated);
    el.setSelectionRange(from + insert.length, from + insert.length);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };

  React.useLayoutEffect(() => {
    autoResize(ref.current);
    // ความสูงเปลี่ยนเมื่อฟอนต์โหลดเสร็จ
    document.fonts?.ready.then(() => autoResize(ref.current));
  }, [value]);

  if (indent) return <ParagraphField value={value} className={className} {...props} />;

  return (
    <div className={cn("min-w-0", className)}>
      <textarea
        ref={ref}
        rows={1}
        value={value}
        onKeyDown={handleKeyDown}
        className="block w-full resize-none overflow-hidden bg-transparent p-0 outline-none placeholder:italic placeholder:text-gray-400/80 focus:bg-blue-50 print:hidden"
        {...props}
      />
      <PrintLines lines={value.split("\n")} indents={null} />
    </div>
  );
};

export default MemoField;

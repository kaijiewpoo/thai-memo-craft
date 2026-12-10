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
    if (!(indent || numbered) || e.defaultPrevented || e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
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
    // ตั้งค่าแบบที่ React รับรู้ แล้วส่ง input event ให้ onChange ทำงาน
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(el, updated);
    el.setSelectionRange(from + insert.length, from + insert.length);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };

  React.useLayoutEffect(() => {
    const resize = () => {
      const el = ref.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    resize();
    // ความสูงเปลี่ยนเมื่อฟอนต์โหลดเสร็จ
    document.fonts?.ready.then(resize);
  }, [value]);

  const indents = indent ? itemIndentsCm(value.split("\n")) : [];

  return (
    <div className={cn("min-w-0", indent && !value && "print:hidden", className)}>
      <textarea
        ref={ref}
        rows={1}
        value={value}
        onKeyDown={handleKeyDown}
        className={cn(
          "block w-full resize-none overflow-hidden bg-transparent p-0 outline-none placeholder:italic placeholder:text-gray-400/80 focus:bg-blue-50 print:hidden",
          indent && "[text-indent:2.5cm]",
        )}
        {...props}
      />
      <div className="hidden print:block">
        {value.split("\n").map((line, i) => (
          <p key={i} className="min-h-[1.35em] whitespace-pre-wrap break-words" style={indent ? { textIndent: `${indents[i]}cm` } : undefined}>
            {line}
          </p>
        ))}
      </div>
    </div>
  );
};

export default MemoField;

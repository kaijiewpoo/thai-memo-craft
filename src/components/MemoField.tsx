import * as React from "react";
import { cn } from "@/lib/utils";

type MemoFieldProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value"> & {
  value: string;
  /** ย่อหน้าแรกของทุกบรรทัด 2.5 ซม. สำหรับเนื้อความ */
  indent?: boolean;
};

/**
 * ช่องกรอกที่สูงตามข้อความ ตอนพิมพ์จะแสดงเป็นข้อความธรรมดา
 * เพื่อให้ขึ้นหน้าใหม่ได้โดยไม่ถูกตัด
 */
const MemoField = ({ value, indent, className, ...props }: MemoFieldProps) => {
  const ref = React.useRef<HTMLTextAreaElement>(null);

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

  return (
    <div className={cn("min-w-0", indent && !value && "print:hidden", className)}>
      <textarea
        ref={ref}
        rows={1}
        value={value}
        className={cn(
          "block w-full resize-none overflow-hidden bg-transparent p-0 outline-none placeholder:italic placeholder:text-gray-400/80 focus:bg-blue-50 print:hidden",
          indent && "[text-indent:2.5cm]",
        )}
        {...props}
      />
      <div className="hidden print:block">
        {value.split("\n").map((line, i) => (
          <p key={i} className={cn("min-h-[1.35em] whitespace-pre-wrap break-words", indent && "[text-indent:2.5cm]")}>
            {line}
          </p>
        ))}
      </div>
    </div>
  );
};

export default MemoField;

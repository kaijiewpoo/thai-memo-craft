import MemoField from "@/components/MemoField";
import { cn } from "@/lib/utils";
import { toThaiDigits } from "@/lib/thaiDate";

type MemoListProps = {
  label: string;
  items: string[];
  thaiDigits: boolean;
  onItemChange: (index: number, el: HTMLTextAreaElement) => void;
  onItemsChange: (items: string[]) => void;
};

/** รายการอ้างถึง / สิ่งที่ส่งมาด้วย: รายการเดียวไม่ใส่เลข หลายรายการใส่ ๑. ๒. */
const MemoList = ({ label, items, thaiDigits, onItemChange, onItemsChange }: MemoListProps) => {
  const filled = items.filter((item) => item.trim()).length;
  const numberText = (n: number) => `${thaiDigits ? toThaiDigits(n) : n}.`;
  let printNumber = 0;

  return (
    <div className={cn("mt-[6pt] flex items-start", !filled && "print:hidden")}>
      <span className="shrink-0">{label}</span>
      <div className="ml-2 min-w-0 flex-1">
        {items.map((item, i) => {
          const isFilled = Boolean(item.trim());
          if (isFilled) printNumber++;
          return (
            <div key={i} className={cn("flex items-start", !isFilled && "print:hidden")}>
              {items.length > 1 && <span className="mr-2 shrink-0 print:hidden">{numberText(i + 1)}</span>}
              {filled > 1 && <span className="mr-2 hidden shrink-0 print:inline">{numberText(printNumber)}</span>}
              <MemoField
                aria-label={`${label} รายการที่ ${i + 1}`}
                data-list={label}
                value={item}
                onChange={(e) => onItemChange(i, e.target)}
                className="flex-1"
                placeholder="กรอกข้อมูล (ถ้ามี)"
              />
              {items.length > 1 && (
                <button type="button" aria-label={`ลบ${label}รายการที่ ${i + 1}`} className="ml-2 text-gray-400 hover:text-red-600 print:hidden" onClick={() => onItemsChange(items.filter((_, j) => j !== i))}>
                  ✕
                </button>
              )}
            </div>
          );
        })}
        <button type="button" className="text-[13pt] text-blue-600 hover:underline print:hidden" onClick={() => onItemsChange([...items, ""])}>
          + เพิ่ม{label}
        </button>
      </div>
    </div>
  );
};

export default MemoList;

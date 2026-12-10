import * as React from "react";
import { useState } from "react";
import { th } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import MemoField from "@/components/MemoField";
import { buddhistYear, formatMemoDate } from "@/lib/thaiDate";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";

const ThaiMemoForm = () => {
  const {
    toast
  } = useToast();
  const initialData = {
    department: "",
    referenceNumber: "",
    date: undefined as Date | undefined,
    subject: "",
    salutation: "",
    referenceTo: "",
    attachments: "",
    reason: "",
    objective: "",
    conclusion: "",
    signerPrefix: "",
    signerName: "",
    signerPosition: ""
  };
  const [formData, setFormData] = useState(initialData);
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const {
      name,
      value
    } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };
  const handleDateChange = (date: Date | undefined) => {
    if (date) {
      setFormData(prev => ({
        ...prev,
        date
      }));
    }
  };
  const handleGeneratePdf = () => {
    console.log("Generating PDF with data:", JSON.stringify(formData, null, 2));
    toast({
      title: "เตรียมสร้าง PDF",
      description: "ข้อมูลถูกรวบรวมในคอนโซล และพร้อมส่งไปยังระบบหลังบ้านเพื่อสร้างเป็นไฟล์ PDF"
    });
  };
  const handleSaveData = () => {
    console.log("Saving data:", JSON.stringify(formData, null, 2));
    toast({
      title: "บันทึกข้อมูลสำเร็จ",
      description: "ข้อมูลถูกบันทึกเรียบร้อยแล้ว (จำลอง)"
    });
  };
  const handleClearForm = () => {
    setFormData(initialData);
    toast({
      title: "ล้างข้อมูล",
      description: "ข้อมูลในฟอร์มทั้งหมดถูกล้างแล้ว"
    });
  };
  const handlePrint = () => {
    window.print();
  };
  // ขนาดตัวอักษรและระยะตามระเบียบ ทบ. ว่าด้วยงานสารบรรณ พ.ศ. ๒๕๖๓ (ดู docs/army-saraban.md)
  const headLabel = "shrink-0 text-[20pt] font-bold leading-[1.1]";
  const dotted = "flex-1 ml-2 border-b border-dotted border-black";

  return <div className="min-h-screen bg-gray-200 p-8 font-sarabun text-[16pt] leading-[1.35] text-black overflow-x-auto print:min-h-0 print:overflow-visible print:bg-white print:p-0">
      {/* กระดาษ A4: ขอบบน 1.5 ซ้าย 3 ขวา 2 ล่าง 2 ซม. (ตอนพิมพ์ใช้ขอบจาก @page) */}
      <div className="mx-auto w-[21cm] min-h-[29.7cm] bg-white pt-[1.5cm] pr-[2cm] pb-[2cm] pl-[3cm] shadow-2xl print:w-auto print:min-h-0 print:p-0 print:shadow-none">

        <header className="relative flex h-[1.5cm] items-end justify-center">
          <img src="/garuda.png" alt="ตราครุฑ" className="absolute left-0 top-0 h-[1.5cm] w-[1.38cm] object-contain" />
          <h1 className="text-[29pt] font-bold leading-none">บันทึกข้อความ</h1>
        </header>

        <main>
          <div className="mt-[6pt]">
            <div className="flex items-end">
              <label htmlFor="department" className={headLabel}>ส่วนราชการ</label>
              <MemoField id="department" name="department" value={formData.department} onChange={handleInputChange} className={dotted} placeholder="หน่วย (หน่วยเจ้าของเรื่อง โทร. ...)" />
            </div>

            <div className="grid grid-cols-2 items-end">
              <div className="flex items-end">
                <label htmlFor="referenceNumber" className={headLabel}>ที่</label>
                <MemoField id="referenceNumber" name="referenceNumber" value={formData.referenceNumber} onChange={handleInputChange} className={dotted} placeholder="กห ..../...." />
              </div>
              <div className="flex items-end">
                <label htmlFor="date" className={headLabel}>วันที่</label>
                <div className={dotted}>
                  <Popover>
                    <PopoverTrigger asChild>
                      <button id="date" type="button" className="block w-full text-left">
                        {formData.date ? formatMemoDate(formData.date) : <span className="italic text-gray-400/80 print:invisible">วัน เดือน ปี</span>}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar mode="single" selected={formData.date} onSelect={handleDateChange} initialFocus locale={th} formatters={{
                      formatCaption: month => `${th.localize?.month(month.getMonth() as 0)} ${buddhistYear(month)}`
                    }} />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>

            <div className="flex items-end">
              <label htmlFor="subject" className={headLabel}>เรื่อง</label>
              <MemoField id="subject" name="subject" value={formData.subject} onChange={handleInputChange} className={dotted} placeholder="กรอกข้อมูล" />
            </div>
          </div>

          <div className="mt-[6pt] flex items-start">
            <label htmlFor="salutation" className="shrink-0">เรียน</label>
            <MemoField id="salutation" name="salutation" value={formData.salutation} onChange={handleInputChange} className="ml-2 flex-1" placeholder="กรอกข้อมูล" />
          </div>

          <div className={cn("mt-[6pt] flex items-start", !formData.referenceTo && "print:hidden")}>
            <label htmlFor="referenceTo" className="shrink-0">อ้างถึง</label>
            <MemoField id="referenceTo" name="referenceTo" value={formData.referenceTo} onChange={handleInputChange} className="ml-2 flex-1" placeholder="กรอกข้อมูล (ถ้ามี)" />
          </div>

          <div className={cn("mt-[6pt] flex items-start", !formData.attachments && "print:hidden")}>
            <label htmlFor="attachments" className="shrink-0">สิ่งที่ส่งมาด้วย</label>
            <MemoField id="attachments" name="attachments" value={formData.attachments} onChange={handleInputChange} className="ml-2 flex-1" placeholder="กรอกข้อมูล (ถ้ามี)" />
          </div>

          <MemoField indent name="reason" aria-label="ภาคเหตุ" value={formData.reason} onChange={handleInputChange} className="mt-[6pt]" placeholder="ภาคเหตุ..." />
          <MemoField indent name="objective" aria-label="ภาคความประสงค์" value={formData.objective} onChange={handleInputChange} className="mt-[6pt]" placeholder="ภาคความประสงค์..." />
          <MemoField indent name="conclusion" aria-label="ภาคสรุป" value={formData.conclusion} onChange={handleInputChange} className="mt-[6pt]" placeholder="ภาคสรุป..." />

          {/* เว้น 4 บรรทัดจากภาคสรุปถึงชื่อในวงเล็บ โดยยศอยู่บรรทัดลายมือชื่อ */}
          <div className="ml-auto mt-[2.7em] w-1/2 break-inside-avoid text-center">
            <input name="signerPrefix" aria-label="ยศ" value={formData.signerPrefix} onChange={handleInputChange} placeholder="ยศ" className="block w-24 bg-transparent outline-none placeholder:italic placeholder:text-gray-400/80 focus:bg-blue-50 print:placeholder:text-transparent" />
            <div className="flex items-baseline justify-center print:hidden">
              <span>(</span>
              <MemoField name="signerName" aria-label="ชื่อ สกุล" value={formData.signerName} onChange={handleInputChange} className="w-3/4 text-center [&_textarea]:text-center" placeholder="ชื่อ  สกุล" />
              <span>)</span>
            </div>
            {/* ตอนพิมพ์ วงเล็บต้องชิดชื่อ */}
            <p className="hidden whitespace-pre-wrap print:block">({formData.signerName})</p>
            <MemoField name="signerPosition" aria-label="ตำแหน่ง" value={formData.signerPosition} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="ตำแหน่ง" />
          </div>
        </main>
      </div>

      {/* ปุ่มเมนู UI (ไม่แสดงตอนพิมพ์) */}
      <div className="fixed bottom-4 right-4 flex flex-col gap-3 print:hidden">
        <Button onClick={handleClearForm} variant="destructive">ล้างข้อมูล</Button>
        <Button onClick={handlePrint} className="bg-zinc-600 hover:bg-zinc-700">พิมพ์</Button>
      </div>
    </div>;
};

export default ThaiMemoForm;

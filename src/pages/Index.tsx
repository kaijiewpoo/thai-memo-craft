import * as React from "react";
import { useEffect, useState } from "react";
import { th } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import MemoField from "@/components/MemoField";
import MemoList from "@/components/MemoList";
import { classificationPageCss } from "@/lib/classificationPage";
import { buddhistYear, formatFullDate, formatMemoDate, FULL_MONTHS, toThaiDigits } from "@/lib/thaiDate";
import { emptyMemo, loadDraft, memoToThaiDigits, saveDraft, isExternalType, CLASSIFICATIONS, CLOSINGS, DOC_TYPES, EXTERNAL_SALUTATIONS, SALUTATIONS, SIGN_MODES, URGENCIES } from "@/lib/memoDraft";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";

const ThaiMemoForm = () => {
  const {
    toast
  } = useToast();
  const [draft] = useState(loadDraft);
  const [formData, setFormData] = useState(draft.memo);
  const [thaiDigits, setThaiDigits] = useState(draft.thaiDigits);
  useEffect(() => {
    saveDraft({ memo: formData, thaiDigits });
  }, [formData, thaiDigits]);

  /** อ่านค่าจากช่องกรอก และแปลงเป็นเลขไทยถ้าเปิดไว้ */
  const readValue = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const converted = thaiDigits ? toThaiDigits(el.value) : el.value;
    if (converted !== el.value) {
      // เขียนค่าลงช่องเองแล้วคืนตำแหน่งเคอร์เซอร์ ไม่ให้เคอร์เซอร์กระโดดไปท้ายข้อความ
      const { selectionStart, selectionEnd } = el;
      el.value = converted;
      el.setSelectionRange(selectionStart, selectionEnd);
    }
    return converted;
  };
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const el = e.target;
    const { name } = el;
    const value = el instanceof HTMLSelectElement ? el.value : readValue(el);
    setFormData(prev => {
      const next = { ...prev, [name]: value };
      // เปลี่ยนแบบเอกสารแล้วคำขึ้นต้นเดิมใช้ไม่ได้ ให้กลับเป็น "เรียน"
      if (name === "docType") {
        const words = isExternalType(value) ? EXTERNAL_SALUTATIONS : SALUTATIONS;
        if (!words.some(w => w.word === prev.salutationWord)) next.salutationWord = "เรียน";
      }
      return next;
    });
  };
  const listProps = (key: "referenceTo" | "attachments") => ({
    items: formData[key],
    thaiDigits,
    onItemChange: (index: number, el: HTMLTextAreaElement) => {
      const value = readValue(el);
      setFormData(prev => ({ ...prev, [key]: prev[key].map((item, i) => i === index ? value : item) }));
    },
    onItemsChange: (items: string[]) => setFormData(prev => ({ ...prev, [key]: items }))
  });
  const handleThaiDigitsChange = (checked: boolean) => {
    setThaiDigits(checked);
    if (checked) setFormData(memoToThaiDigits);
  };
  const handleDateChange = (date: Date | undefined) => {
    if (date) {
      setFormData(prev => ({
        ...prev,
        date
      }));
    }
  };
  const handleClearForm = () => {
    setFormData(emptyMemo);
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
  const isOrder = formData.signMode === "รับคำสั่ง";
  const isActing = formData.signMode !== "" && !isOrder;
  // บันทึก: ลงวันที่ใต้ตำแหน่ง ไม่มีอ้างถึงและสิ่งที่ส่งมาด้วย
  const isNote = formData.docType === "note" || formData.docType === "note-plain";
  // บันทึกที่ไม่ใช้กระดาษบันทึกข้อความ (อนุผนวก ๑๓ ข้อ ๔.๓): ไม่มีหัวกระดาษ
  const isPlainNote = formData.docType === "note-plain";
  const isExternal = isExternalType(formData.docType);
  const isSeal = formData.docType === "seal";
  const isCommand = formData.docType === "order" || formData.docType === "order-special";
  // แบบที่ใช้กระดาษตราครุฑ: ครุฑ ๓ ซม. กึ่งกลาง
  const bigGaruda = isExternal || isSeal || isCommand;
  // หนังสือภายใน บันทึก และภายนอกที่ใช้ภายใน กห. ใช้เดือนย่อ แบบอื่นใช้เดือนเต็ม ปี ๔ หลัก
  const formatDate = isExternal && formData.docType !== "external" || formData.docType === "internal" || isNote ? formatMemoDate : formatFullDate;
  const contactPlaceholder: Record<string, string> = {
    external: "ส่วนราชการเจ้าของเรื่อง\nโทร. ...\nโทรสาร ...\nไปรษณีย์อิเล็กทรอนิกส์ ...",
    "external-mod": "ส่วนราชการเจ้าของเรื่อง\nโทร. ...\nโทร.ทหาร ...",
    seal: "ส่วนราชการเจ้าของเรื่อง\nโทร. ...\nโทร.ทบ. ...\nโทรสาร ...",
    order: "ส่วนราชการเจ้าของเรื่อง",
    "order-special": "ส่วนราชการเจ้าของเรื่อง",
  };
  // "สั่ง ณ วันที่" เว้นช่องไฟ ๔ ๔ ๑๒ ๔ ๑ (ผนวก ก อนุผนวก ๕)
  const orderDateLine = () => {
    const d = formData.date;
    const day = d && !formData.leaveDayBlank ? String(d.getDate()) : "";
    const gap = (n: number) => " ".repeat(n);
    const middle = day ? `${gap(4)}${day}${gap(Math.max(1, 8 - day.length))}` : gap(12);
    const text = `สั่ง${gap(4)}ณ${gap(4)}วันที่${middle}${d ? FULL_MONTHS[d.getMonth()] : gap(16)}${gap(4)}พ.ศ.${gap(1)}${d ? buddhistYear(d) : ""}`;
    return thaiDigits ? toThaiDigits(text) : text;
  };
  const salutations = isExternal ? EXTERNAL_SALUTATIONS : SALUTATIONS;
  const datePicker = <Popover>
      <PopoverTrigger asChild>
        <button id="date" type="button" aria-label="วันที่" className={cn("block w-full print:outline-none print:ring-0", isNote || isSeal ? "text-center" : "text-left")}>
          {formData.date ? formatDate(formData.date, thaiDigits) : <span className="italic text-gray-400/80 print:invisible">วัน เดือน ปี</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0 print:hidden">
        <Calendar mode="single" selected={formData.date} onSelect={handleDateChange} initialFocus locale={th} formatters={{
        formatCaption: month => `${th.localize?.month(month.getMonth() as 0)} ${buddhistYear(month)}`
      }} />
      </PopoverContent>
    </Popover>;

  return <div className="min-h-screen bg-gray-200 p-8 font-sarabun text-[16pt] leading-[1.35] text-black overflow-x-auto print:min-h-0 print:overflow-visible print:bg-white print:p-0">
      {/* กระดาษ A4: ขอบบน 1.5 ซ้าย 3 ขวา 2 ล่าง 2 ซม. (ตอนพิมพ์ใช้ขอบจาก @page) */}
      <div className="relative mx-auto w-[21cm] min-h-[29.7cm] bg-white pt-[1.5cm] pr-[2cm] pb-[2cm] pl-[3cm] shadow-2xl print:w-auto print:min-h-0 print:p-0 print:shadow-none">

        {/* ชั้นความลับ: ตัวแดงหนา 32 pt กึ่งกลางบนและล่าง บนจอแสดงในแผ่น ตอนพิมพ์อยู่ที่ขอบกระดาษทุกหน้า */}
        {formData.classification && <>
            <style>{classificationPageCss(formData.classification)}</style>
            {["top-[0.2cm]", "bottom-[0.6cm]"].map(pos => <p key={pos} className={cn("pointer-events-none absolute inset-x-0 text-center text-[32pt] font-bold leading-none text-[#e00] print:hidden", pos)}>{formData.classification}</p>)}
          </>}

        {bigGaruda ? <header className="relative flex h-[3cm] justify-center">
            {/* ครุฑสูง ๓ กว้าง ๒.๗ ซม. กึ่งกลาง */}
            <img src="/garuda.png" alt="ตราครุฑ" className="h-[3cm] w-[2.7cm] object-contain" />
            {/* ชั้นความเร็ว: ตัวแดง หนา 32 pt */}
            {formData.urgency && <p className={cn("absolute text-[32pt] font-bold leading-none text-[#e00] [print-color-adjust:exact]", bigGaruda ? "bottom-0 left-0" : "left-[1.8cm] top-0")}>{formData.urgency}</p>}
            {/* ด่วนภายใน: ระบุวันเวลาที่ต้องถึงผู้รับ มุมขวาบน */}
            {formData.urgency === "ด่วนภายใน" && formData.urgencyDeadline && <p className="absolute right-0 top-0 whitespace-nowrap text-[18pt] font-bold leading-tight text-[#e00] [print-color-adjust:exact]">{formData.urgencyDeadline}</p>}
          </header> : isPlainNote ? formData.urgency && <p className="text-[32pt] font-bold leading-none text-[#e00] [print-color-adjust:exact]">{formData.urgency}{formData.urgency === "ด่วนภายใน" && formData.urgencyDeadline && <span className="ml-4 text-[18pt]">{formData.urgencyDeadline}</span>}</p> : <header className="relative flex h-[1.5cm] items-end justify-center">
            <img src="/garuda.png" alt="ตราครุฑ" className="absolute left-0 top-0 h-[1.5cm] w-[1.38cm] object-contain" />
            {/* ชั้นความเร็ว: ตัวแดง หนา 32 pt */}
            {formData.urgency && <p className={cn("absolute text-[32pt] font-bold leading-none text-[#e00] [print-color-adjust:exact]", bigGaruda ? "bottom-0 left-0" : "left-[1.8cm] top-0")}>{formData.urgency}</p>}
            {/* ด่วนภายใน: ระบุวันเวลาที่ต้องถึงผู้รับ มุมขวาบน */}
            {formData.urgency === "ด่วนภายใน" && formData.urgencyDeadline && <p className="absolute right-0 top-0 whitespace-nowrap text-[18pt] font-bold leading-tight text-[#e00] [print-color-adjust:exact]">{formData.urgencyDeadline}</p>}
            <h1 className="text-[29pt] font-bold leading-none">บันทึกข้อความ</h1>
          </header>}

        <main>
          {isCommand ? <div className="mt-[1.35em] text-center">
              {/* คำสั่ง: ชื่อคำสั่ง (เฉพาะ) ที่ เรื่อง อยู่กึ่งกลาง */}
              <div className="flex justify-center print:hidden">
                <span className="shrink-0">คำสั่ง</span>
                <MemoField name="orderIssuer" aria-label="ผู้ออกคำสั่ง" value={formData.orderIssuer} onChange={handleInputChange} className="ml-2 w-[9cm]" placeholder="ชื่อเต็มส่วนราชการ หรือตำแหน่งผู้มีอำนาจ" />
              </div>
              <p className="hidden whitespace-pre-wrap print:block">คำสั่ง{formData.orderIssuer}</p>
              {formData.docType === "order-special" && <p>(เฉพาะ)</p>}
              <div className="flex justify-center print:hidden">
                <span className="shrink-0">ที่ </span>
                <MemoField name="referenceNumber" aria-label="ที่" value={formData.referenceNumber} onChange={handleInputChange} className="ml-2 w-[9cm]" placeholder={formData.docType === "order-special" ? "เลข/ปี ๒ หลัก" : "เลข/ปี ๔ หลัก"} />
              </div>
              <p className="hidden whitespace-pre-wrap print:block">ที่ {formData.referenceNumber}</p>
              <div className="flex justify-center print:hidden">
                <span className="shrink-0">เรื่อง </span>
                <MemoField name="subject" aria-label="เรื่อง" value={formData.subject} onChange={handleInputChange} className="ml-2 w-[9cm]" placeholder="กรอกข้อมูล" />
              </div>
              <p className="hidden whitespace-pre-wrap print:block">เรื่อง {formData.subject}</p>
            </div> : bigGaruda ? <>
              {/* ที่ อยู่ซ้าย ส่วนราชการเจ้าของหนังสือและที่ตั้งอยู่ขวา วันที่อยู่ใต้ที่ตั้ง (หนังสือประทับตราไม่มีที่ตั้งและวันที่ตรงนี้) */}
              <div className="mt-[6pt] grid grid-cols-[1fr_7cm] gap-x-4">
                <div className="flex items-start">
                  <label htmlFor="referenceNumber" className="shrink-0">ที่</label>
                  <MemoField id="referenceNumber" name="referenceNumber" value={formData.referenceNumber} onChange={handleInputChange} className="ml-2 flex-1" placeholder="กห ..../...." />
                </div>
                {isExternal && <>
                    <MemoField name="ownerAddress" aria-label="ส่วนราชการเจ้าของหนังสือและที่ตั้ง" value={formData.ownerAddress} onChange={handleInputChange} placeholder={"ส่วนราชการเจ้าของหนังสือ\nที่ตั้ง"} />
                    <div className="col-start-2 mt-[6pt]">{datePicker}</div>
                  </>}
              </div>

              {isExternal && <div className="mt-[6pt] flex items-start">
                  <label htmlFor="subject" className="shrink-0">เรื่อง</label>
                  <MemoField id="subject" name="subject" value={formData.subject} onChange={handleInputChange} className="ml-2 flex-1" placeholder="กรอกข้อมูล" />
                </div>}
            </> : isPlainNote ? null : <div className="mt-[6pt]">
              <div className="flex items-end">
                <label htmlFor="department" className={headLabel}>ส่วนราชการ</label>
                <MemoField id="department" name="department" value={formData.department} onChange={handleInputChange} className={dotted} placeholder="หน่วย (หน่วยเจ้าของเรื่อง โทร. ...)" />
              </div>

              {/* บันทึกแบบย่อมีเฉพาะส่วนราชการกับเรื่อง วันที่ย้ายไปท้ายบันทึก */}
              {!isNote && <div className="grid grid-cols-2 items-end">
                  <div className="flex items-end">
                    <label htmlFor="referenceNumber" className={headLabel}>ที่</label>
                    <MemoField id="referenceNumber" name="referenceNumber" value={formData.referenceNumber} onChange={handleInputChange} className={dotted} placeholder="กห ..../...." />
                  </div>
                  <div className="flex items-end">
                    <label htmlFor="date" className={headLabel}>วันที่</label>
                    <div className={dotted}>{datePicker}</div>
                  </div>
                </div>}

              <div className="flex items-end">
                <label htmlFor="subject" className={headLabel}>เรื่อง</label>
                <MemoField id="subject" name="subject" value={formData.subject} onChange={handleInputChange} className={dotted} placeholder="กรอกข้อมูล" />
              </div>
            </div>}

          {isSeal ? <div className="mt-[6pt] flex items-start">
              <label htmlFor="salutation" className="shrink-0">ถึง</label>
              <MemoField id="salutation" name="salutation" value={formData.salutation} onChange={handleInputChange} className="ml-2 flex-1" placeholder="ส่วนราชการ หน่วยงาน หรือบุคคลผู้รับ" />
            </div> : !isCommand && <div className="mt-[6pt] flex items-start">
              <select name="salutationWord" aria-label="คำขึ้นต้น" value={formData.salutationWord} onChange={handleInputChange} className="shrink-0 cursor-pointer bg-transparent outline-none focus:bg-blue-50 print:hidden">
                {salutations.map(({ word, use }) => <option key={word} value={word} title={use}>{word}</option>)}
              </select>
              <span className="hidden shrink-0 print:inline">{formData.salutationWord}</span>
              <MemoField id="salutation" name="salutation" value={formData.salutation} onChange={handleInputChange} className="ml-2 flex-1" placeholder="กรอกข้อมูล" />
            </div>}

          {/* อ้างถึงและสิ่งที่ส่งมาด้วยมีเฉพาะหนังสือภายในและภายนอก บันทึกให้กล่าวไว้ในเนื้อความ */}
          {!isNote && !isSeal && !isCommand && <>
              <MemoList label="อ้างถึง" {...listProps("referenceTo")} />
              <MemoList label="สิ่งที่ส่งมาด้วย" {...listProps("attachments")} />
            </>}

          <div className={cn(isSeal && "mt-[1.35em]")}>
            <MemoField indent name="reason" aria-label="ภาคเหตุ" value={formData.reason} onChange={handleInputChange} className="mt-[6pt]" placeholder={isCommand ? "เหตุที่ออกคำสั่ง และอำนาจที่ให้ออกคำสั่ง..." : isSeal ? "ข้อความ..." : "ภาคเหตุ..."} />
            <MemoField indent name="objective" aria-label="ภาคความประสงค์" value={formData.objective} onChange={handleInputChange} className="mt-[6pt]" placeholder={isCommand ? "ข้อความที่สั่ง..." : "ภาคความประสงค์..."} />
            <MemoField indent name="conclusion" aria-label="ภาคสรุป" value={formData.conclusion} onChange={handleInputChange} className="mt-[6pt]" placeholder={isCommand ? "(ถ้ามี)" : "ภาคสรุป..."} />
          </div>

          {isCommand && <>
              {/* ทั้งนี้ ตั้งแต่ ... */}
              <div className="mt-[6pt] flex pl-[2.5cm] print:hidden">
                <span className="shrink-0">ทั้งนี้ ตั้งแต่</span>
                <MemoField name="effectiveFrom" aria-label="ทั้งนี้ ตั้งแต่" value={formData.effectiveFrom} onChange={handleInputChange} className="ml-1 flex-1" placeholder="บัดนี้เป็นต้นไป" />
              </div>
              <p className="mt-[6pt] hidden whitespace-pre-wrap [text-indent:2.5cm] print:block">ทั้งนี้ ตั้งแต่{formData.effectiveFrom}</p>

              {/* สั่ง ณ วันที่: เริ่มกึ่งกลางระหว่างแนวย่อหน้ากับกึ่งกลางหน้ากระดาษ */}
              <div className="mt-[1.35em] flex items-baseline gap-2 pl-[5.25cm] print:hidden">
                <span className="shrink-0">สั่ง ณ วันที่</span>
                <div className="w-[5cm]">{datePicker}</div>
                <label className="flex shrink-0 cursor-pointer items-center gap-1 text-[12pt] text-gray-600">
                  <input type="checkbox" checked={formData.leaveDayBlank === "1"} onChange={e => setFormData(prev => ({ ...prev, leaveDayBlank: e.target.checked ? "1" : "" }))} />
                  เว้นเลขวันไว้เขียนเอง
                </label>
              </div>
              <p className="mt-[1.35em] hidden whitespace-pre pl-[5.25cm] print:block">{orderDateLine()}</p>
            </>}

          {/* คำลงท้าย: ห่างจากภาคสรุป 12 pt กึ่งกลางกลุ่มลงชื่อ */}
          {isExternal && <div className="ml-auto mt-[12pt] w-1/2 break-after-avoid text-center">
              <select name="closingWord" aria-label="คำลงท้าย" value={formData.closingWord} onChange={handleInputChange} className="cursor-pointer bg-transparent text-center outline-none focus:bg-blue-50 print:hidden">
                {CLOSINGS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
              <p className="hidden min-h-[1.35em] print:block">{formData.closingWord}</p>
            </div>}

          {/* หนังสือประทับตรา: เว้น 4 บรรทัด ชื่อส่วนราชการ (ประทับตราสีแดงทับ) วันที่ แล้วผู้รับผิดชอบลงลายมือชื่อกำกับตรา */}
          {isSeal && <div className="relative ml-auto mt-[4em] w-1/2 break-inside-avoid text-center">
              <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[4.5cm] w-[4.5cm] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-red-300 print:hidden">
                <span className="absolute inset-x-0 bottom-2 text-[11pt] text-red-400">ตำแหน่งประทับตรา</span>
              </div>
              <MemoField name="sealUnit" aria-label="ชื่อส่วนราชการที่ส่งหนังสือออก" value={formData.sealUnit} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="ชื่อส่วนราชการที่ส่งหนังสือออก" />
              {datePicker}
              <p className="min-h-[2.7em]" />
            </div>}

          {/* เว้น 4 บรรทัดจากภาคสรุป (หรือ 3 บรรทัดจากคำลงท้าย) ถึงบรรทัดลายมือชื่อ โดยยศอยู่บรรทัดลายมือชื่อ */}
          {!isSeal && <div className={cn("ml-auto w-1/2 break-inside-avoid text-center", isExternal ? "mt-[1.6em]" : isCommand ? "mt-[1.35em]" : "mt-[2.7em]")}>
            <select name="signMode" aria-label="รูปแบบการลงชื่อ" value={formData.signMode} onChange={handleInputChange} className="mb-1 max-w-full cursor-pointer rounded border border-gray-300 bg-white text-[13pt] print:hidden">
              {SIGN_MODES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
            {isOrder && <div className="flex items-baseline justify-center">
                <span className="shrink-0">รับคำสั่ง</span>
                <MemoField name="principalPosition" aria-label="ตำแหน่งผู้สั่ง" value={formData.principalPosition} onChange={handleInputChange} className="ml-2 w-1/2 print:w-auto" placeholder="ตำแหน่งผู้สั่ง" />
              </div>}
            <input name="signerPrefix" aria-label="ยศ" value={formData.signerPrefix} onChange={handleInputChange} placeholder="ยศ" className="block w-24 bg-transparent outline-none placeholder:italic placeholder:text-gray-400/80 focus:bg-blue-50 print:placeholder:text-transparent" />
            <div className="flex items-baseline justify-center print:hidden">
              <span>(</span>
              <MemoField name="signerName" aria-label="ชื่อ สกุล" value={formData.signerName} onChange={handleInputChange} className="w-3/4 text-center [&_textarea]:text-center" placeholder="ชื่อ  สกุล" />
              <span>)</span>
            </div>
            {/* ตอนพิมพ์ วงเล็บต้องชิดชื่อ */}
            <p className="hidden whitespace-pre-wrap print:block">({formData.signerName})</p>
            <MemoField name="signerPosition" aria-label="ตำแหน่ง" value={formData.signerPosition} onChange={handleInputChange} className={cn("[&_textarea]:text-center", isActing && "print:hidden")} placeholder="ตำแหน่ง" />
            {isActing && <>
                <p className="print:hidden">{formData.signMode}</p>
                {/* ตอนพิมพ์ คำว่ารักษาราชการ/ทำการแทน อยู่บรรทัดเดียวกับตำแหน่งผู้ลงชื่อ */}
                <p className="hidden print:block">{formData.signerPosition} {formData.signMode}</p>
                <MemoField name="principalPosition" aria-label="ตำแหน่งที่ลงแทน" value={formData.principalPosition} onChange={handleInputChange} className="[&_textarea]:text-center" placeholder="ตำแหน่งที่ลงแทน" />
              </>}
            {isNote && datePicker}
          </div>}

          {/* ส่วนราชการเจ้าของเรื่อง โทร. โทรสาร อีเมล มุมล่างซ้าย */}
          {(bigGaruda) && <MemoField name="contact" aria-label="ส่วนราชการเจ้าของเรื่องและการติดต่อ" value={formData.contact} onChange={handleInputChange} className="mt-[1.35em] w-1/2 break-inside-avoid" placeholder={contactPlaceholder[formData.docType]} />}
        </main>
      </div>

      {/* ปุ่มเมนู UI (ไม่แสดงตอนพิมพ์) */}
      <div className="fixed bottom-4 right-4 flex flex-col gap-3 print:hidden">
        <select name="classification" aria-label="ชั้นความลับ" value={formData.classification} onChange={handleInputChange} className={cn("cursor-pointer rounded-md px-3 py-1 shadow", formData.classification ? "bg-red-600 text-white" : "bg-white")}>
          <option value="">ไม่มีชั้นความลับ</option>
          {CLASSIFICATIONS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        {formData.classification && <p className="w-56 rounded-md bg-red-50 px-3 py-1 text-[11pt] leading-snug text-red-800 shadow">เอกสารลับจะไม่ถูกบันทึกไว้ในเครื่อง ปิดหรือรีเฟรชหน้าแล้วข้อมูลจะหาย</p>}
        <select name="docType" aria-label="แบบเอกสาร" value={formData.docType} onChange={handleInputChange} className="cursor-pointer rounded-md bg-white px-3 py-1 shadow">
          {DOC_TYPES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select name="urgency" aria-label="ชั้นความเร็ว" value={formData.urgency} onChange={handleInputChange} className="cursor-pointer rounded-md bg-white px-3 py-1 shadow">
          <option value="">ไม่มีชั้นความเร็ว</option>
          {URGENCIES.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
        {formData.urgency === "ด่วนภายใน" && <input name="urgencyDeadline" aria-label="ด่วนภายในวันเวลา" value={formData.urgencyDeadline} onChange={handleInputChange} placeholder="วัน เวลา เช่น ๑๕ ธ.ค. ๖๙ ๑๐.๐๐ น." className="w-56 rounded-md bg-white px-3 py-1 shadow outline-none" />}
        <label className="flex cursor-pointer items-center gap-2 rounded-md bg-white px-3 py-1 shadow">
          <input type="checkbox" checked={thaiDigits} onChange={e => handleThaiDigitsChange(e.target.checked)} />
          เลขไทย
        </label>
        <Button onClick={handleClearForm} variant="destructive">ล้างข้อมูล</Button>
        <Button onClick={handlePrint} className="bg-zinc-600 hover:bg-zinc-700">พิมพ์</Button>
      </div>
    </div>;
};

export default ThaiMemoForm;

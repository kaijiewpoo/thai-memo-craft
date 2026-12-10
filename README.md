# บันทึกข้อความราชการ (thai-memo-craft)

เว็บแอปสำหรับกรอกและพิมพ์ "บันทึกข้อความ" ตามรูปแบบหนังสือราชการไทย

## เทคโนโลยี

Vite · React 18 · TypeScript · Tailwind CSS · shadcn/ui

## เริ่มพัฒนา

ต้องมี Node.js 18 ขึ้นไป

```sh
npm install
npm run dev      # เปิดที่ http://localhost:8080
```

## คำสั่งอื่น ๆ

```sh
npm run build    # build สำหรับ production ไปที่ dist/
npm run preview  # ดูผล build
npm run lint     # ตรวจโค้ดด้วย ESLint
```

## โครงสร้าง

- `src/pages/Index.tsx` — หน้าหลัก (ฟอร์มและมุมมองพิมพ์)
- `src/components/ui/` — คอมโพเนนต์ shadcn/ui
- `src/lib/utils.ts` — ฟังก์ชันช่วย

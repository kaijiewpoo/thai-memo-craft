/**
 * CSS หน้ากระดาษสำหรับเอกสารที่มีชั้นความลับ: พิมพ์ชั้นความลับสีแดงกึ่งกลางขอบบนและขอบล่างของทุกหน้า
 *
 * ใช้ margin box ของ @page เพราะเป็นทางเดียวที่ทำให้ข้อความซ้ำทุกหน้าโดยไม่ทับเนื้อความ
 * ข้อความทำเป็นภาพ SVG เพื่อให้ตัวแดงอยู่กล่องเดียวกับเลขหน้าสีดำได้
 * ภาพ SVG ใช้ฟอนต์ที่ติดตั้งในเครื่อง (ไม่ใช่ฟอนต์ของหน้าเว็บ) ถ้าไม่มีจะใช้ Tahoma แทน
 */
export const classificationPageCss = (classification: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8cm" height="1.3cm"><text x="50%" y="1cm" text-anchor="middle" font-family="TH Sarabun PSK, TH Sarabun New, Tahoma, sans-serif" font-weight="bold" font-size="32pt" fill="#e00">${classification}</text></svg>`;
  const image = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  return `
@page {
  @top-center { content: ${image} "\\A- " counter(page, thai) " -"; white-space: pre; padding-bottom: 0.4cm; }
  @bottom-center { content: ${image}; vertical-align: top; }
}
@page :first {
  @top-center { content: ${image}; vertical-align: top; padding-bottom: 0; }
}`;
};

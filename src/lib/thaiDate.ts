const SHORT_MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

export const toThaiDigits = (value: string | number) =>
  String(value).replace(/\d/g, (d) => "๐๑๒๓๔๕๖๗๘๙"[Number(d)]);

export const buddhistYear = (date: Date) => date.getFullYear() + 543;

/** รูปแบบวันที่ในหนังสือภายใน เช่น ๑๐ ธ.ค. ๖๙ */
export const formatMemoDate = (date: Date, thaiDigits = true) => {
  const year = String(buddhistYear(date) % 100).padStart(2, "0");
  const text = `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${year}`;
  return thaiDigits ? toThaiDigits(text) : text;
};

export const FULL_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

/** รูปแบบวันที่ในหนังสือภายนอก: เดือนเต็มและปี พ.ศ. ๔ หลัก เช่น ๑๐ ธันวาคม ๒๕๖๙ */
export const formatFullDate = (date: Date, thaiDigits = true) => {
  const text = `${date.getDate()} ${FULL_MONTHS[date.getMonth()]} ${buddhistYear(date)}`;
  return thaiDigits ? toThaiDigits(text) : text;
};

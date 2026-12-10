import { useEffect, useRef } from "react";

/**
 * โหลดรายการใหม่เป็นระยะ (ทุก ๓๐ วินาที) และเมื่อกลับมาที่หน้าต่างนี้
 * ไม่ใช้การเชื่อมต่อค้าง (SSE) เพราะเปิดหลายแท็บแล้วการเชื่อมต่อของเบราว์เซอร์ไปที่เครื่องแม่ข่ายเต็ม
 * จนคำขออื่นค้าง
 */
export const useRealtime = (onChange: () => void, intervalMs = 30_000) => {
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") cb.current(); };
    const timer = window.setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);
};

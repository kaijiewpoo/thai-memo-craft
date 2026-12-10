/// <reference path="../pb_data/types.d.ts" />

// สำรองข้อมูลอัตโนมัติทุกคืน ๐๒.๐๐ น. เก็บไว้ ๑๔ ชุดล่าสุด (ใน pb_data/backups)
// ถ้าผู้ดูแลตั้งเวลาเองไว้แล้วจะไม่เปลี่ยน
migrate((app) => {
  const settings = app.settings();
  if (!settings.backups.cron) {
    settings.backups.cron = "0 2 * * *";
    settings.backups.cronMaxKeep = 14;
    app.save(settings);
  }
}, (app) => {
  const settings = app.settings();
  if (settings.backups.cron === "0 2 * * *") {
    settings.backups.cron = "";
    app.save(settings);
  }
});

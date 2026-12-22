import { buildIcs, type Reminder } from '../core/calendar'

/**
 * Hand the .ics to the phone. A home-screen web app on iOS has no download manager, so the share sheet comes first there;
 * everywhere else a plain link lets the browser open it in the calendar app.
 */
export async function saveCalendar(reminders: Reminder[], day: string): Promise<string> {
  const file = new File([buildIcs(reminders, day, new Date())], 'reminders.ics', { type: 'text/calendar' })
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (standalone && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'اختر «التقويم» من القائمة. إذا ما ظهر لك، اختر «حفظ في الملفات» ثم افتح الملف من هناك واضغط إضافة الكل.' } catch (e) {
      if ((e as Error).name === 'AbortError') return 'ما انضاف شي. تقدر تجرب مرة ثانية.'
    }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a')
  a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'نزل ملف التذكيرات. افتحه واضغط «إضافة الكل».'
}

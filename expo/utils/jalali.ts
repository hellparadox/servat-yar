import jalaali from 'jalaali-js';

const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

const shamsiMonths = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

const weekDays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

export function toPersianDigits(num: number | string): string {
  return String(num).replace(/[0-9]/g, (d) => persianDigits[parseInt(d)]);
}

export function getShamsiToday(): { jy: number; jm: number; jd: number } {
  const now = new Date();
  return jalaali.toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function formatShamsiDate(jy: number, jm: number, jd: number): string {
  const y = toPersianDigits(jy);
  const m = toPersianDigits(jm < 10 ? `0${jm}` : jm);
  const d = toPersianDigits(jd < 10 ? `0${jd}` : jd);
  return `${y}/${m}/${d}`;
}

export function formatShamsiDateFull(jy: number, jm: number, jd: number): string {
  const gDate = jalaali.toGregorian(jy, jm, jd);
  const date = new Date(gDate.gy, gDate.gm - 1, gDate.gd);
  let dayOfWeek = date.getDay();
  const weekDayIndex = dayOfWeek === 6 ? 0 : dayOfWeek + 1;
  const dayName = weekDays[weekDayIndex];
  const monthName = shamsiMonths[jm - 1];
  return `${dayName} ${toPersianDigits(jd)} ${monthName} ${toPersianDigits(jy)}`;
}

export function getTodayFormatted(): { shamsi: string; shamsiFull: string; gregorian: string } {
  const { jy, jm, jd } = getShamsiToday();
  const now = new Date();
  const gregorian = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
  return {
    shamsi: formatShamsiDate(jy, jm, jd),
    shamsiFull: formatShamsiDateFull(jy, jm, jd),
    gregorian,
  };
}

export function shamsiToGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  return jalaali.toGregorian(jy, jm, jd);
}

export function gregorianToShamsi(gy: number, gm: number, gd: number): { jy: number; jm: number; jd: number } {
  return jalaali.toJalaali(gy, gm, gd);
}

export function getShamsiMonthName(month: number): string {
  return shamsiMonths[month - 1] || '';
}

export function getShamsiMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jalaali.isLeapJalaaliYear(jy) ? 30 : 29;
}

export function getWeekDayName(index: number): string {
  return weekDays[index] || '';
}

export { shamsiMonths, weekDays };

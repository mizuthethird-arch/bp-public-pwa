import type { Lang } from '../i18n'

const ZONE = 'Europe/Madrid'
const LOCALE: Record<Lang, string> = {
  es: 'es-ES',
  gl: 'gl-ES',
  en: 'en-GB',
  pt: 'pt-PT',
}

const GL_WEEKDAYS = ['luns', 'martes', 'mércores', 'xoves', 'venres', 'sábado', 'domingo']
const GL_MONTHS = [
  'xaneiro',
  'febreiro',
  'marzo',
  'abril',
  'maio',
  'xuño',
  'xullo',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'decembro',
]

/** The names of a day in Galician, which Chromium browsers do not have. */
function galicianDay(iso: string) {
  const date = new Date(dayKey(iso))
  return {
    weekday: GL_WEEKDAYS[(date.getUTCDay() + 6) % 7] as string,
    day: String(date.getUTCDate()),
    month: GL_MONTHS[date.getUTCMonth()] as string,
  }
}

function part(iso: string, lang: Lang, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LOCALE[lang], { ...options, timeZone: ZONE })
    .format(new Date(iso))
    .replace(/[.,]/g, '')
}

/** The parts of the date tile of an event: weekday, day and month, short. */
export function dateTile(iso: string, lang: Lang) {
  if (lang === 'gl') {
    const { weekday, day, month } = galicianDay(iso)
    return { weekday: weekday.slice(0, 3), day, month: month.slice(0, 3) }
  }
  return {
    weekday: part(iso, lang, { weekday: 'short' }).slice(0, 3),
    day: part(iso, lang, { day: 'numeric' }),
    month: part(iso, lang, { month: 'short' }),
  }
}

/** The calendar day of an instant at the venue: "2026-12-18". */
export function dayKey(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date(iso))
}

/** The day of an instant in words: "viernes, 18 de diciembre". */
export function dayTitle(iso: string, lang: Lang): string {
  if (lang === 'gl') {
    const { weekday, day, month } = galicianDay(iso)
    return `${weekday}, ${day} de ${month}`
  }
  return new Intl.DateTimeFormat(LOCALE[lang], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: ZONE,
  }).format(new Date(iso))
}

/** The name of an ISO weekday, 1 is Monday: "Lunes" or "Lun". */
export function weekdayName(weekday: number, lang: Lang, style: 'long' | 'short'): string {
  const iso = new Date(Date.UTC(2024, 0, weekday, 12)).toISOString()
  const long = lang === 'gl' ? galicianDay(iso).weekday : part(iso, lang, { weekday: 'long' })
  const name = style === 'long' ? long : dateTile(iso, lang).weekday
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/** The ISO weekday and the clock time of an instant at the venue. */
export function businessNow(now: Date): { weekday: number; time: string } {
  const iso = now.toISOString()
  return { weekday: new Date(dayKey(iso)).getUTCDay() || 7, time: clockTime(iso) }
}

/** The venue clock time of an instant: "21:00". */
export function clockTime(iso: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: ZONE,
  }).format(new Date(iso))
}

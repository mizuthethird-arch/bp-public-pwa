import type { Lang } from '../i18n'

const ZONE = 'Europe/Madrid'
const LOCALE: Record<Lang, string> = { es: 'es-ES', gl: 'gl-ES' }

function part(iso: string, lang: Lang, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LOCALE[lang], { ...options, timeZone: ZONE })
    .format(new Date(iso))
    .replace(/[.,]/g, '')
}

/** The parts of the date tile of an event: weekday, day and month, short. */
export function dateTile(iso: string, lang: Lang) {
  return {
    weekday: part(iso, lang, { weekday: 'short' }),
    day: part(iso, lang, { day: 'numeric' }),
    month: part(iso, lang, { month: 'short' }),
  }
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

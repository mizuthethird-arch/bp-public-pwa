import es from './i18n/es.json'
import gl from './i18n/gl.json'

export type Lang = 'es' | 'gl'

type Tracking = typeof es.tracking

export type Texts = Omit<Tracking, 'status' | 'agenda'> & {
  status: Record<string, string>
  agenda: Omit<Tracking['agenda'], 'categories'> & { categories: Record<string, string> }
}

export const TEXTS: Record<Lang, Texts> = { es: es.tracking, gl: gl.tracking }

/** "21:30" in the bar's time zone. */
export function clock(iso: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Madrid',
  }).format(new Date(iso))
}

/** "25,50 €" */
export function euros(cents: number): string {
  return `${(cents / 100).toFixed(2).replace('.', ',')} €`
}

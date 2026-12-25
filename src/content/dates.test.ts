import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dateTile, dayTitle, weekdayName } from './dates'

const FRIDAY = '2026-12-18T12:00:00Z'
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7]
const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Date(Date.UTC(2026, month, 15, 12)).toISOString(),
)
const januaryDay = (day: number) => new Date(Date.UTC(2024, 0, day, 12)).toISOString()

describe('the dates in Galician, in a browser without Galician', () => {
  beforeEach(() => {
    const RealFormat = Intl.DateTimeFormat
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locales, options) {
      if (String(locales).startsWith('gl')) throw new RangeError('no Galician here')
      return new RealFormat(locales, options)
    })
  })
  afterEach(() => vi.restoreAllMocks())

  it('names the short weekdays', () => {
    const names = ['lun', 'mar', 'mér', 'xov', 'ven', 'sáb', 'dom']
    expect(WEEKDAYS.map((day) => dateTile(januaryDay(day), 'gl').weekday)).toEqual(names)
    expect(WEEKDAYS.map((day) => weekdayName(day, 'gl', 'short'))).toEqual([
      'Lun',
      'Mar',
      'Mér',
      'Xov',
      'Ven',
      'Sáb',
      'Dom',
    ])
  })

  it('names the long weekdays', () => {
    const names = ['luns', 'martes', 'mércores', 'xoves', 'venres', 'sábado', 'domingo']
    expect(WEEKDAYS.map((day) => dayTitle(januaryDay(day), 'gl'))).toEqual(
      names.map((name, index) => `${name}, ${String(index + 1)} de xaneiro`),
    )
    expect(WEEKDAYS.map((day) => weekdayName(day, 'gl', 'long'))).toEqual([
      'Luns',
      'Martes',
      'Mércores',
      'Xoves',
      'Venres',
      'Sábado',
      'Domingo',
    ])
  })

  it('names the short months', () => {
    expect(MONTHS.map((iso) => dateTile(iso, 'gl').month).join(' ')).toBe(
      'xan feb mar abr mai xuñ xul ago set out nov dec',
    )
  })

  it('names the long months', () => {
    expect(MONTHS.map((iso) => dayTitle(iso, 'gl').split(' de ')[1])).toEqual([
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
    ])
  })

  it.each([
    ['2026-12-17T22:59:00Z', 'xov', '17', 'dec', 'xoves, 17 de decembro'],
    ['2026-12-17T23:00:00Z', 'ven', '18', 'dec', 'venres, 18 de decembro'],
    ['2026-06-30T21:59:00Z', 'mar', '30', 'xuñ', 'martes, 30 de xuño'],
    ['2026-06-30T22:00:00Z', 'mér', '1', 'xul', 'mércores, 1 de xullo'],
    ['2026-12-31T23:30:00Z', 'ven', '1', 'xan', 'venres, 1 de xaneiro'],
  ])('uses the day in Madrid at %s', (iso, weekday, day, month, title) => {
    expect(dateTile(iso, 'gl')).toEqual({ weekday, day, month })
    expect(dayTitle(iso, 'gl')).toBe(title)
  })
})

describe('the dates in Portuguese', () => {
  it('shortens the weekdays to three letters', () => {
    expect(WEEKDAYS.map((day) => dateTile(januaryDay(day), 'pt').weekday)).toEqual([
      'seg',
      'ter',
      'qua',
      'qui',
      'sex',
      'sáb',
      'dom',
    ])
    expect(weekdayName(3, 'pt', 'short')).toBe('Qua')
  })

  it('uses the day in Madrid near midnight', () => {
    expect(dateTile('2026-12-17T23:30:00Z', 'pt')).toEqual({
      weekday: 'sex',
      day: '18',
      month: 'dez',
    })
  })

  it('keeps the long names', () => {
    expect(dayTitle(FRIDAY, 'pt')).toBe('sexta-feira, 18 de dezembro')
    expect(weekdayName(3, 'pt', 'long')).toBe('Quarta-feira')
  })
})

describe('the dates in Spanish and English', () => {
  it('stay as they are', () => {
    expect(dateTile(FRIDAY, 'es')).toEqual({ weekday: 'vie', day: '18', month: 'dic' })
    expect(dayTitle(FRIDAY, 'es')).toBe('viernes, 18 de diciembre')
    expect(weekdayName(3, 'es', 'short')).toBe('Mié')
    expect(dateTile(FRIDAY, 'en')).toEqual({ weekday: 'Fri', day: '18', month: 'Dec' })
    expect(dayTitle(FRIDAY, 'en')).toMatch(/^Friday,? 18 December$/)
    expect(weekdayName(3, 'en', 'long')).toBe('Wednesday')
  })
})

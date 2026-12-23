import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountApi } from '../account/api'
import { ACCOUNT_TEXTS } from '../account/texts'
import { AllergenFilter } from './AllergenFilter'
import { readFilter, writeFilter } from './allergen-filter'
import { CHOICES_FIXTURE } from './fixtures'
import { LANGS } from './lang'
import { PageBody } from './pages'
import { TEXTS } from './texts'
import type { Lang } from './types'

const texts = (lang: Lang = 'es') => TEXTS[lang].carta.filter
const countText = (shown: number, hidden: number) =>
  texts().count.replace('{shown}', String(shown)).replace('{hidden}', String(hidden))
const showText = (n: number) => texts().show.replace('{n}', String(n))

function fakeApi(filter: string[] = [], isSaved = true) {
  return {
    preferences: vi.fn(() => Promise.resolve({ ok: true, value: { allergen_filter: filter } })),
    updatePreferences: vi.fn(() =>
      Promise.resolve(
        isSaved ? { ok: true, value: {} } : { ok: false, status: 0, code: 'network' },
      ),
    ),
  }
}

async function show(options: { lang?: Lang; api?: object; signedIn?: boolean } = {}) {
  const { lang = 'es', api = fakeApi(), signedIn = false } = options
  document.body.innerHTML = renderToStaticMarkup(
    <PageBody route="carta" lang={lang} data={CHOICES_FIXTURE} />,
  )
  const { container } = render(
    <AllergenFilter
      lang={lang}
      doc={document}
      api={api as AccountApi}
      storage={localStorage}
      signedIn={signedIn}
    />,
  )
  await act(() => Promise.resolve())
  return container
}

const open = (lang: Lang = 'es') =>
  userEvent.click(screen.getByRole('button', { name: texts(lang).open }))
const dialog = () => screen.getByRole('dialog')
const toggle = (name: string) => within(dialog()).getByRole('button', { name })
const pulpo = () => document.querySelector('[data-dish="p-1"]') as HTMLElement

/** The text of the filter outside its dialog. */
function outside(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement
  copy.querySelector('dialog')?.remove()
  return copy.textContent
}

beforeEach(() => localStorage.clear())

describe('the allergen filter', () => {
  it.each(LANGS)('opens a dialog with the 14 allergens in %s', async (lang) => {
    await show({ lang })
    expect(screen.queryByRole('dialog')).toBeNull()
    await open(lang)
    expect(within(dialog()).getByRole('heading', { name: texts(lang).title })).toBeVisible()
    const toggles = [...dialog().querySelectorAll('button[aria-pressed]')]
    expect(toggles.map((button) => button.textContent)).toEqual(
      Object.values(ACCOUNT_TEXTS[lang].allergenNames),
    )
    for (const button of toggles) expect(button).toHaveAttribute('aria-pressed', 'false')
  })

  it('filters at once and keeps the choice of a guest in the browser, without a call', async () => {
    const api = fakeApi()
    const container = await show({ api })
    expect(screen.queryByRole('status')).toBeNull()
    await open()
    await userEvent.click(toggle('Moluscos'))
    expect(toggle('Moluscos')).toHaveAttribute('aria-pressed', 'true')
    expect(pulpo().hidden).toBe(true)
    expect(readFilter(localStorage)).toEqual({ codes: ['moluscos'], saved: false })
    await userEvent.click(within(dialog()).getByRole('button', { name: showText(3) }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(countText(3, 1))
    expect(outside(container)).toContain('Moluscos')
    expect(api.preferences).not.toHaveBeenCalled()
    expect(api.updatePreferences).not.toHaveBeenCalled()
  })

  it('shows a dish again when its allergen is pressed again', async () => {
    await show()
    await open()
    await userEvent.click(toggle('Moluscos'))
    await userEvent.click(toggle('Moluscos'))
    expect(toggle('Moluscos')).toHaveAttribute('aria-pressed', 'false')
    expect(pulpo().hidden).toBe(false)
    expect(readFilter(localStorage).codes).toEqual([])
  })

  it('clears every allergen', async () => {
    writeFilter(localStorage, { codes: ['moluscos', 'sulfitos'], saved: false })
    const container = await show()
    expect(pulpo().hidden).toBe(true)
    await open()
    await userEvent.click(within(dialog()).getByRole('button', { name: texts().clear }))
    expect(dialog().querySelectorAll('[aria-pressed="true"]')).toHaveLength(0)
    expect(pulpo().hidden).toBe(false)
    expect(outside(container)).not.toContain('Moluscos')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('applies the filter of the profile and saves the changes when the dialog closes', async () => {
    const api = fakeApi(['molluscs'])
    await show({ api, signedIn: true })
    await waitFor(() => expect(pulpo().hidden).toBe(true))
    await open()
    expect(toggle('Moluscos')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(toggle('Gluten'))
    expect(api.updatePreferences).not.toHaveBeenCalled()
    act(() => (dialog() as HTMLDialogElement).close())
    await waitFor(() =>
      expect(api.updatePreferences).toHaveBeenCalledWith({
        allergen_filter: expect.arrayContaining(['gluten', 'molluscs']),
      }),
    )
    await waitFor(() => expect(readFilter(localStorage).saved).toBe(true))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('removes one allergen from its chip and saves it at once', async () => {
    const api = fakeApi(['gluten', 'molluscs'])
    await show({ api, signedIn: true })
    await userEvent.click(
      await screen.findByRole('button', { name: texts().remove.replace('{name}', 'moluscos') }),
    )
    expect(pulpo().hidden).toBe(false)
    expect(api.updatePreferences).toHaveBeenCalledWith({ allergen_filter: ['gluten'] })
  })

  it('closes from its corner, without a call when nothing changed', async () => {
    const api = fakeApi(['molluscs'])
    await show({ api, signedIn: true })
    await open()
    await userEvent.click(within(dialog()).getByRole('button', { name: texts().close }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.updatePreferences).not.toHaveBeenCalled()
  })

  it('says when the profile was not saved, and keeps the filter on', async () => {
    await show({ api: fakeApi([], false), signedIn: true })
    await open()
    await userEvent.click(toggle('Moluscos'))
    act(() => (dialog() as HTMLDialogElement).close())
    expect(await screen.findByRole('alert')).toHaveTextContent(texts().saveError)
    expect(pulpo().hidden).toBe(true)
    expect(readFilter(localStorage)).toEqual({ codes: ['moluscos'], saved: false })
  })

  it('filters again when the live menu changes the allergens', async () => {
    writeFilter(localStorage, { codes: ['gluten'], saved: false })
    await show()
    expect(screen.getByRole('status')).toHaveTextContent(countText(4, 0))
    pulpo().dataset['allergens'] = 'gluten'
    act(() => {
      document.dispatchEvent(new Event('bp-menu'))
    })
    expect(pulpo().hidden).toBe(true)
    expect(screen.getByRole('status')).toHaveTextContent(countText(3, 1))
  })

  it('ignores a tampered filter in the browser', async () => {
    localStorage.setItem('bp-allergens', '{"codes":["<img src=x onerror=alert(1)>"],"saved":1}')
    const container = await show()
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).not.toContain('onerror')
    expect(screen.queryByRole('status')).toBeNull()
  })
})

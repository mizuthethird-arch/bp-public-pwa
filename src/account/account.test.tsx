import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Account, viewOf } from './Account'
import type { AccountApi, Result } from './api'
import { ResetPassword } from './ResetPassword'
import { SignIn } from './SignIn'
import { ACCOUNT_TEXTS } from './texts'
import type { Lang } from '../site/types'

const ok = <T,>(value: T): Promise<Result<T>> => Promise.resolve({ ok: true, value })
const fail = (status: number, code: string): Promise<Result<never>> =>
  Promise.resolve({ ok: false, status, code })

const ME = { id: 'u1', email: 'lucia@example.es', display_name: 'Lucía', phone: '+34612345678' }
const PREFS = {
  notify_ready: false,
  preferred_payment: 'at_pickup' as const,
  language: 'es' as const,
  allergen_filter: ['gluten'],
}

function fakeApi(changes: Partial<Record<keyof AccountApi, unknown>> = {}): AccountApi {
  return {
    register: vi.fn(() => ok({ user: ME })),
    login: vi.fn(() => ok({ user: ME })),
    forgot: vi.fn(() => ok({})),
    reset: vi.fn(() => ok({})),
    logout: vi.fn(() => ok({})),
    me: vi.fn(() => ok(ME)),
    updateMe: vi.fn(() => ok(ME)),
    preferences: vi.fn(() => ok(PREFS)),
    updatePreferences: vi.fn(() => ok(PREFS)),
    consents: vi.fn(() =>
      ok({
        consents: [
          { kind: 'privacy', granted: true },
          { kind: 'marketing', granted: true },
        ],
      }),
    ),
    setConsent: vi.fn(() => ok({ kind: 'push', granted: true })),
    orders: vi.fn(() =>
      ok({
        data: [
          {
            id: 'o-41',
            number: '41',
            status: 'collected',
            placed_at: '2026-11-14T20:00:00.000Z',
            total_cents: 2540,
            items_summary: '1× Pulpo á feira, 2× Albariño',
          },
          {
            id: 'o-50',
            number: '50',
            status: 'weird',
            placed_at: '2026-11-15T20:00:00.000Z',
            total_cents: 500,
            items_summary: '',
          },
        ],
      }),
    ),
    repeat: vi.fn(() =>
      ok({
        items: [
          { variant_id: 'v1', name: 'Pulpo á feira', qty: 1, unit_price_cents: 1500 },
          { variant_id: 'v2', name: 'Albariño', qty: 2, unit_price_cents: 520 },
        ],
        dropped: [{ variant_id: 'v3', name: 'Empanada', reason: 'archived' }],
      }),
    ),
    requestExport: vi.fn(() => ok({})),
    deleteAccount: vi.fn(() => ok({})),
    cards: vi.fn(() =>
      ok({
        payment_methods: [
          { id: 'c-1', brand: 'visa', last4: '4242', created_at: '2026-12-21T08:00:00.000Z' },
          { id: 'c-2', brand: 'mastercard', last4: '4444', created_at: '2026-12-20T08:00:00.000Z' },
        ],
      }),
    ),
    addCard: vi.fn(() => ok({ setup_id: 's-1', redirect_url: 'https://pay.test/setup/seti_1' })),
    removeCard: vi.fn(() => ok({})),
    ...changes,
  } as AccountApi
}

function showAccount(view: Parameters<typeof viewOf>[0], api = fakeApi(), lang: Lang = 'es') {
  const go = vi.fn()
  render(
    <Account
      lang={lang}
      api={api}
      view={viewOf(view)}
      session={sessionStorage}
      local={localStorage}
      go={go}
    />,
  )
  return { go, api }
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

describe('SignIn', () => {
  it('signs in and goes back to the return path', async () => {
    const api = fakeApi()
    const go = vi.fn()
    render(<SignIn lang="es" api={api} returnTo="/cuenta?v=pedidos" go={go} />)
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'lucia@example.es')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'secret-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(api.login).toHaveBeenCalledWith('lucia@example.es', 'secret-pass-1')
    expect(go).toHaveBeenCalledWith('/cuenta?v=pedidos')
  })

  it('shows a refused sign-in and stays on the page', async () => {
    const go = vi.fn()
    const api = fakeApi({ login: vi.fn(() => fail(401, 'invalid_credentials')) })
    render(<SignIn lang="es" api={api} returnTo="/cuenta" go={go} />)
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'a@b.es')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.')
    expect(go).not.toHaveBeenCalled()
  })

  it.each(['en', 'pt'] as const)('creates an account from the %s page in Spanish', async (lang) => {
    const texts = ACCOUNT_TEXTS[lang]
    const api = fakeApi()
    render(<SignIn lang={lang} api={api} returnTo={`/${lang}/cuenta`} go={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: texts.toRegister }))
    await userEvent.type(screen.getByLabelText(texts.name), 'Ana')
    await userEvent.type(screen.getByLabelText(texts.email), 'ana@example.es')
    await userEvent.type(screen.getByLabelText(texts.password), 'secret-pass-1')
    await userEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)
    await userEvent.click(screen.getByRole('button', { name: texts.register }))
    expect(api.register).toHaveBeenCalledWith('ana@example.es', 'secret-pass-1', 'Ana', false, 'es')
  })

  it('creates an account with the privacy box and the optional marketing choice, in Galician', async () => {
    const api = fakeApi()
    const go = vi.fn()
    render(<SignIn lang="gl" api={api} returnTo="/gl/cuenta" go={go} />)
    await userEvent.click(screen.getByRole('button', { name: 'Non tes conta? Créaa' }))
    expect(screen.getByRole('heading')).toHaveTextContent('Crea a túa conta')
    expect(screen.getByRole('link', { name: 'política de privacidade' })).toHaveAttribute(
      'href',
      '/gl/privacidad',
    )
    await userEvent.type(screen.getByLabelText('Nome'), 'Lucía')
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'lucia@example.es')
    await userEvent.type(screen.getByLabelText('Contrasinal'), 'secret-pass-1')
    const [privacy, marketing] = screen.getAllByRole('checkbox')
    await userEvent.click(privacy as HTMLElement)
    await userEvent.click(marketing as HTMLElement)
    await userEvent.click(screen.getByRole('button', { name: 'Crear conta' }))
    expect(api.register).toHaveBeenCalledWith(
      'lucia@example.es',
      'secret-pass-1',
      'Lucía',
      true,
      'gl',
    )
    expect(go).toHaveBeenCalledWith('/gl/cuenta')
    await userEvent.click(screen.getByRole('button', { name: 'Xa tes conta? Entra' }))
    expect(screen.getByRole('heading')).toHaveTextContent('Entra co teu contrasinal')
  })

  it('sends the password link and says so without telling whether the account exists', async () => {
    const api = fakeApi()
    const go = vi.fn()
    render(<SignIn lang="es" api={api} returnTo="/cuenta" go={go} />)
    await userEvent.click(screen.getByRole('button', { name: '¿Olvidaste la contraseña?' }))
    expect(screen.queryByLabelText('Contraseña')).toBeNull()
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'a@b.es')
    await userEvent.click(screen.getByRole('button', { name: 'Enviarme un enlace' }))
    expect(api.forgot).toHaveBeenCalledWith('a@b.es')
    expect(await screen.findByRole('status')).toHaveTextContent('Si hay una cuenta')
    expect(go).not.toHaveBeenCalled()
  })
})

describe('ResetPassword', () => {
  it('saves the new password with the token of the link and offers to sign in', async () => {
    const api = fakeApi()
    render(<ResetPassword lang="es" api={api} token="tok-123" />)
    await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'another-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
    expect(api.reset).toHaveBeenCalledWith('tok-123', 'another-pass-1')
    expect(await screen.findByRole('status')).toHaveTextContent('Contraseña cambiada')
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/entrar?next=%2Fcuenta',
    )
  })

  it('shows an expired link and blocks a page without a token', async () => {
    const api = fakeApi({ reset: vi.fn(() => fail(410, 'link_expired')) })
    const { unmount } = render(<ResetPassword lang="gl" api={api} token="tok" />)
    await userEvent.type(screen.getByLabelText('Contrasinal novo'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Gardar contrasinal' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('A ligazón caducou')
    unmount()
    render(<ResetPassword lang="es" api={api} token="" />)
    expect(screen.getByRole('alert')).toHaveTextContent('El enlace no es válido')
    expect(screen.getByRole('button', { name: 'Guardar contraseña' })).toBeDisabled()
  })
})

describe('ResetPassword with a link that does not work', () => {
  const save = async (lang: Lang, code: string) => {
    const api = fakeApi({ reset: vi.fn(() => fail(400, code)) })
    const { container } = render(<ResetPassword lang={lang} api={api} token="tok" />)
    await userEvent.type(container.querySelector('input') as HTMLInputElement, 'x')
    await userEvent.click(screen.getByRole('button'))
    await screen.findByRole('alert')
  }

  it.each([
    ['es', 'Pedir un enlace nuevo', '/entrar'],
    ['gl', 'Pedir unha ligazón nova', '/gl/entrar'],
    ['en', 'Ask for a new link', '/en/entrar'],
    ['pt', 'Pedir uma nova ligação', '/pt/entrar'],
  ] as const)('links to the sign-in page without a token in %s', (lang, name, href) => {
    render(<ResetPassword lang={lang} api={fakeApi()} token="" />)
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
  })

  it.each(['link_expired', 'invalid_link'])('offers a new link after %s', async (code) => {
    await save('es', code)
    expect(screen.getByRole('link', { name: 'Pedir un enlace nuevo' })).toHaveAttribute(
      'href',
      '/entrar',
    )
  })

  it.each(['weak_password', 'network'])('offers no new link after %s', async (code) => {
    await save('es', code)
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('offers no new link before an error', () => {
    render(<ResetPassword lang="es" api={fakeApi()} token="tok" />)
    expect(screen.queryByRole('link')).toBeNull()
  })
})

describe('Account', () => {
  it('answers the summary for an unknown view', () => {
    expect(viewOf(null)).toBe('resumen')
    expect(viewOf('nope')).toBe('resumen')
    expect(viewOf('pedidos')).toBe('pedidos')
  })

  it('sends a visitor without a customer session to sign in with the return path', async () => {
    const { go } = showAccount(
      'pedidos',
      fakeApi({ me: vi.fn(() => fail(401, 'session_expired')) }),
    )
    await waitFor(() => expect(go).toHaveBeenCalledWith('/entrar?next=%2Fcuenta%3Fv%3Dpedidos'))
    expect(screen.getByText('Cargando…')).toBeInTheDocument()
  })

  it('shows the summary with its links and signs out leaving no customer data behind', async () => {
    sessionStorage.setItem('bp-cart', '[{"variant_id":"v1"}]')
    localStorage.setItem('bp-last-order', '{"id":"o1"}')
    const { go, api } = showAccount(null)
    expect(await screen.findByRole('heading', { name: 'Cuenta' })).toBeInTheDocument()
    expect(screen.getByText('Lucía')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mis pedidos' })).toHaveAttribute(
      'href',
      '/cuenta?v=pedidos',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(api.logout).toHaveBeenCalled()
    expect(sessionStorage.length).toBe(0)
    expect(localStorage.length).toBe(0)
    expect(go).toHaveBeenCalledWith('/')
  })

  it('shows the email when the customer has no name and signs out to the Galician home', async () => {
    const { go } = showAccount(
      null,
      fakeApi({ me: vi.fn(() => ok({ id: 'u1', email: 'x@y.es', display_name: null })) }),
      'gl',
    )
    expect(await screen.findAllByText('x@y.es')).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Pechar sesión' }))
    expect(go).toHaveBeenCalledWith('/gl/')
  })

  it.each(['en', 'pt'] as const)('signs out to the %s home', async (lang) => {
    const { go } = showAccount(null, fakeApi(), lang)
    const name = ACCOUNT_TEXTS[lang].signOut
    await userEvent.click(await screen.findByRole('button', { name }))
    expect(go).toHaveBeenCalledWith(`/${lang}/`)
  })

  it.each(['en', 'pt'] as const)('links the %s cart after a repeat', async (lang) => {
    const texts = ACCOUNT_TEXTS[lang]
    showAccount('pedidos', fakeApi(), lang)
    const [repeat] = await screen.findAllByRole('button', { name: texts.repeat })
    await userEvent.click(repeat as HTMLElement)
    expect(await screen.findByRole('link', { name: texts.goToCart })).toHaveAttribute(
      'href',
      `/${lang}/pedir`,
    )
  })

  it('offers only Spanish and Galician as the language of the messages', async () => {
    showAccount('datos', fakeApi(), 'en')
    const select = await screen.findByLabelText(ACCOUNT_TEXTS.en.language)
    const options = [...select.querySelectorAll('option')].map((option) => option.value)
    expect(options).toEqual(['es', 'gl'])
    expect(select).toHaveValue('es')
  })

  it('lists the orders and repeats one into the cart, naming what is gone', async () => {
    sessionStorage.setItem(
      'bp-cart',
      JSON.stringify([
        { variant_id: 'v1', name: 'Pulpo á feira', price_cents: 1500, qty: 3 },
        { variant_id: 'v9', name: 'Tarta', price_cents: 450, qty: 1 },
      ]),
    )
    showAccount('pedidos')
    expect(await screen.findByText('#41')).toBeInTheDocument()
    expect(screen.getByText('Recogido', { exact: false })).toBeInTheDocument()
    expect(screen.getByText('weird', { exact: false })).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Repetir' })[0] as HTMLElement)
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Hemos puesto el pedido en tu carrito. Ya no están disponibles: Empanada.',
    )
    expect(screen.getByRole('link', { name: 'Ver el carrito' })).toHaveAttribute('href', '/pedir')
    expect(JSON.parse(sessionStorage.getItem('bp-cart') as string)).toEqual([
      { variant_id: 'v9', name: 'Tarta', price_cents: 450, qty: 1 },
      { variant_id: 'v1', name: 'Pulpo á feira', price_cents: 1500, qty: 1 },
      { variant_id: 'v2', name: 'Albariño', price_cents: 520, qty: 2 },
    ])
  })

  it('repeats a dish with its choices and replaces only the line with the same ones', async () => {
    const chosen = (id: string, name: string, qty: number) => ({
      variant_id: 'v1',
      name: 'Raxo',
      price_cents: 1050,
      qty,
      modifiers: [{ id, name }],
    })
    sessionStorage.setItem(
      'bp-cart',
      JSON.stringify([chosen('m-1', 'Dulce', 3), chosen('m-2', 'Picante', 3)]),
    )
    const repeat = vi.fn(() =>
      ok({
        items: [
          {
            variant_id: 'v1',
            name: 'Raxo',
            qty: 1,
            unit_price_cents: 1050,
            modifiers: [{ id: 'm-2', group_name: 'Salsa', name: 'Picante', price_delta_cents: 50 }],
          },
        ],
        dropped: [{ variant_id: 'v3', name: 'Menú del día', reason: 'modifiers_changed' }],
      }),
    )
    showAccount('pedidos', fakeApi({ repeat }))
    await userEvent.click(
      (await screen.findAllByRole('button', { name: 'Repetir' }))[0] as HTMLElement,
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Menú del día')
    expect(JSON.parse(sessionStorage.getItem('bp-cart') as string)).toEqual([
      chosen('m-1', 'Dulce', 3),
      chosen('m-2', 'Picante', 1),
    ])
  })

  it('repeats without a dropped note, links the Galician cart and shows a refused repeat', async () => {
    const repeat = vi
      .fn()
      .mockImplementationOnce(() => ok({ items: [], dropped: [] }))
      .mockImplementationOnce(() => fail(404, 'not_found'))
    showAccount('pedidos', fakeApi({ repeat }), 'gl')
    await userEvent.click(
      (await screen.findAllByRole('button', { name: 'Repetir' }))[0] as HTMLElement,
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Puxemos o pedido no teu carriño.')
    expect(screen.getByRole('status')).not.toHaveTextContent('Xa non')
    expect(screen.getByRole('link', { name: 'Ver o carriño' })).toHaveAttribute('href', '/gl/pedir')
    await userEvent.click(screen.getAllByRole('button', { name: 'Repetir' })[0] as HTMLElement)
    expect(await screen.findByRole('alert')).toHaveTextContent('Non atopamos ese pedido.')
  })

  it('shows an empty order list and a failed list', async () => {
    showAccount('pedidos', fakeApi({ orders: vi.fn(() => ok({ data: [] })) }))
    expect(await screen.findByText('Todavía no has hecho ningún pedido.')).toBeInTheDocument()
  })

  it('shows the error of an order list that cannot be read', async () => {
    showAccount('pedidos', fakeApi({ orders: vi.fn(() => fail(0, 'network')) }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No hay conexión')
  })

  it('sends to sign in when the session ends on any account call', async () => {
    const { go } = showAccount(
      'pedidos',
      fakeApi({ orders: vi.fn(() => fail(401, 'session_expired')) }),
    )
    await waitFor(() => expect(go).toHaveBeenCalledWith('/entrar?next=%2Fcuenta%3Fv%3Dpedidos'))
  })

  it('offers the ready push for this device next to the notice choice', async () => {
    showAccount('datos')
    await screen.findByLabelText('Idioma')
    expect(document.querySelector('[data-push]')).not.toBeNull()
  })

  it('saves only the changed details and the preferences', async () => {
    const { api } = showAccount('datos')
    const name = await screen.findByLabelText('Nombre')
    await screen.findByLabelText('Idioma')
    await userEvent.clear(name)
    await userEvent.type(name, 'Lucía M.')
    await userEvent.selectOptions(screen.getByLabelText('Idioma'), 'gl')
    await userEvent.click(screen.getByLabelText('Avisarme cuando esté listo'))
    await userEvent.click(screen.getByLabelText('Gluten'))
    await userEvent.click(screen.getByLabelText('Lácteos'))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(api.updateMe).toHaveBeenCalledWith({ display_name: 'Lucía M.' })
    expect(api.updatePreferences).toHaveBeenCalledWith({
      ...PREFS,
      language: 'gl',
      notify_ready: true,
      allergen_filter: ['milk'],
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Preferencias guardadas')
  })

  it('removes the phone, changes the email and says a confirmation link is on its way', async () => {
    const api = fakeApi({
      updateMe: vi.fn(() => ok({ status: 'pending_confirmation', pending_email: 'n@y.es' })),
    })
    showAccount('datos', api)
    await screen.findByLabelText('Idioma')
    await userEvent.clear(screen.getByLabelText('Teléfono'))
    await userEvent.clear(screen.getByLabelText('Correo electrónico'))
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'n@y.es')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(api.updateMe).toHaveBeenCalledWith({ phone: null, email: 'n@y.es' })
    expect(await screen.findByRole('status')).toHaveTextContent('confirmar el correo nuevo')
  })

  it('adds a phone to a profile without one and shows refused saves', async () => {
    const api = fakeApi({
      me: vi.fn(() => ok({ id: 'u1', email: 'a@b.es', display_name: null })),
      updateMe: vi.fn(() => fail(409, 'email_taken')),
    })
    showAccount('datos', api)
    await screen.findByLabelText('Idioma')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.type(screen.getByLabelText('Teléfono'), '+34600111222')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(api.updateMe).toHaveBeenCalledWith({ display_name: 'Ana', phone: '+34600111222' })
    expect(await screen.findByRole('alert')).toHaveTextContent('Otra cuenta usa ese correo.')
  })

  it('shows refused preferences and saves the details alone when they cannot be read', async () => {
    const refused = fakeApi({ updatePreferences: vi.fn(() => fail(400, 'validation_error')) })
    const { unmount } = render(
      <Account
        lang="es"
        api={refused}
        view="datos"
        session={sessionStorage}
        local={localStorage}
        go={vi.fn()}
      />,
    )
    await screen.findByLabelText('Idioma')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(refused.updateMe).not.toHaveBeenCalled()
    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos')
    unmount()
    const unread = fakeApi({ preferences: vi.fn(() => fail(503, 'error')) })
    showAccount('datos', unread)
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo ha fallado')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(unread.updatePreferences).not.toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent('Preferencias guardadas')
  })

  it('shows the consents and changes one', async () => {
    const { api } = showAccount('privacidad')
    const marketing = await screen.findByLabelText('Plato del día y eventos por correo')
    await waitFor(() => expect(marketing).toBeChecked())
    const push = screen.getByLabelText('Notificaciones en este móvil')
    expect(push).not.toBeChecked()
    await userEvent.click(push)
    expect(api.setConsent).toHaveBeenCalledWith('push', true)
    await waitFor(() => expect(push).toBeChecked())
  })

  it('keeps the switches off when the consents cannot be read and shows a refused change', async () => {
    showAccount(
      'privacidad',
      fakeApi({
        consents: vi.fn(() => fail(500, 'error')),
        setConsent: vi.fn(() => fail(400, 'validation_error')),
      }),
    )
    const marketing = await screen.findByLabelText('Plato del día y eventos por correo')
    await userEvent.click(marketing)
    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos')
    expect(marketing).not.toBeChecked()
  })

  it('asks for the data export and shows an open one', async () => {
    const requestExport = vi
      .fn()
      .mockImplementationOnce(() => ok({}))
      .mockImplementationOnce(() => fail(409, 'request_open'))
    showAccount('privacidad', fakeApi({ requestExport }))
    await userEvent.click(await screen.findByRole('button', { name: 'Descargar mis datos' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Solicitud recibida')
    await userEvent.click(screen.getByRole('button', { name: 'Descargar mis datos' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya tienes una descarga en camino.')
  })

  it('deletes the account only after the typed word and clears the browser', async () => {
    localStorage.setItem('bp-last-order', '{}')
    const { api } = showAccount('privacidad')
    const button = await screen.findByRole('button', { name: 'Borrar cuenta para siempre' })
    expect(button).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Escribe BORRAR para confirmar'), 'borrar')
    expect(button).toBeDisabled()
    await userEvent.clear(screen.getByLabelText('Escribe BORRAR para confirmar'))
    await userEvent.type(screen.getByLabelText('Escribe BORRAR para confirmar'), 'BORRAR')
    await userEvent.click(button)
    expect(api.deleteAccount).toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent('Tu cuenta se está borrando')
    expect(localStorage.length).toBe(0)
  })

  it('asks for a fresh sign-in before deleting and shows any other refusal', async () => {
    const deleteAccount = vi
      .fn()
      .mockImplementationOnce(() => fail(403, 'recent_signin_required'))
      .mockImplementationOnce(() => fail(502, 'erasure_unavailable'))
    const { go } = showAccount('privacidad', fakeApi({ deleteAccount }))
    await userEvent.type(await screen.findByLabelText('Escribe BORRAR para confirmar'), 'BORRAR')
    await userEvent.click(screen.getByRole('button', { name: 'Borrar cuenta para siempre' }))
    await waitFor(() => expect(go).toHaveBeenCalledWith('/entrar?next=%2Fcuenta%3Fv%3Dprivacidad'))
    await userEvent.click(screen.getByRole('button', { name: 'Borrar cuenta para siempre' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo ha fallado')
  })

  it('links back to the summary from a section', async () => {
    showAccount('datos')
    expect(await screen.findByRole('link', { name: 'Volver a la cuenta' })).toHaveAttribute(
      'href',
      '/cuenta',
    )
  })
})

describe('Pago guardado', () => {
  it('is linked from the summary of the account', async () => {
    showAccount(null)
    expect(await screen.findByRole('link', { name: 'Pago guardado' })).toHaveAttribute(
      'href',
      '/cuenta?v=tarjetas',
    )
  })

  it('lists the saved cards with brand and last 4 only', async () => {
    showAccount('tarjetas')
    expect(await screen.findByText('Visa')).toBeInTheDocument()
    expect(screen.getByText('Mastercard')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')[0]?.textContent).toContain('4242')
    expect(screen.getAllByRole('listitem')[1]?.textContent).toContain('4444')
  })

  it('removes a card and says so', async () => {
    const { api } = showAccount('tarjetas')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Quitar Visa acabada en 4242' }),
    )
    expect(api.removeCard).toHaveBeenCalledWith('c-1')
    expect(await screen.findByRole('status')).toHaveTextContent('Tarjeta quitada.')
    expect(screen.queryByText('Visa')).toBeNull()
    expect(screen.getByText('Mastercard')).toBeInTheDocument()
  })

  it('shows the error of a removal that fails and keeps the card', async () => {
    showAccount('tarjetas', fakeApi({ removeCard: vi.fn(() => fail(404, 'not_found')) }))
    await userEvent.click(
      await screen.findByRole('button', { name: 'Quitar Visa acabada en 4242' }),
    )
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Visa')).toBeInTheDocument()
  })

  it('opens the provider page to add a card', async () => {
    const { go } = showAccount('tarjetas')
    await userEvent.click(await screen.findByRole('button', { name: 'Añadir tarjeta' }))
    expect(go).toHaveBeenCalledWith('https://pay.test/setup/seti_1')
  })

  it('says why a card cannot be added and lets the customer try again', async () => {
    const { go } = showAccount(
      'tarjetas',
      fakeApi({ addCard: vi.fn(() => fail(503, 'online_payments_off')) }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Añadir tarjeta' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(go).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Añadir tarjeta' })).not.toBeDisabled()
  })

  it('says there are no cards, and shows the error when they cannot be read', async () => {
    showAccount('tarjetas', fakeApi({ cards: vi.fn(() => ok({ payment_methods: [] })) }))
    expect(await screen.findByText('No tienes tarjetas guardadas.')).toBeInTheDocument()
  })

  it('shows the error when the cards cannot be read', async () => {
    showAccount('tarjetas', fakeApi({ cards: vi.fn(() => fail(500, 'error')) }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('sends a visitor whose session ended to sign in', async () => {
    const { go } = showAccount(
      'tarjetas',
      fakeApi({ cards: vi.fn(() => fail(401, 'unauthorized')) }),
    )
    await waitFor(() => expect(go).toHaveBeenCalledWith('/entrar?next=%2Fcuenta%3Fv%3Dtarjetas'))
  })

  it('speaks Galician', async () => {
    showAccount('tarjetas', fakeApi(), 'gl')
    expect(await screen.findByRole('button', { name: 'Engadir tarxeta' })).toBeInTheDocument()
  })
})

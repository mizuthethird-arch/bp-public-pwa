export type Lang = 'es' | 'gl'

const es = {
  home: 'Bar Praza, inicio',
  language: 'Idioma',
  ticketLabel: 'Tu número de recogida',
  forPickup: 'Pedido para recoger',
  live: 'En directo',
  yourNumber: 'Tu número',
  pickup: 'Recoger',
  privateLink: 'Enlace privado de seguimiento · no lo compartas',
  stepsLabel: 'Estado del pedido',
  reconnecting: 'Reconectando… el estado se actualiza al volver.',
  yourOrder: 'Tu pedido',
  total: 'Total',
  readyTitle: '¡Pedido listo!',
  readyHint: 'Pasa por la barra y di tu número',
  cancelledBanner: 'El bar ha cancelado tu pedido #',
  sorry: 'Lo sentimos',
  cancelled: 'Cancelado',
  notFoundTitle: 'No encontramos ese pedido',
  notFoundHint: 'Abre el enlace privado que recibiste al pedir.',
  pageNotFound: 'No encontramos esa página',
  loadError: 'No pudimos cargar tu pedido.',
  retry: 'Reintentar',
  loading: 'Cargando tu pedido…',
  status: {
    new: 'Recibido',
    preparing: 'Preparando',
    ready: 'Listo',
    collected: 'Recogido',
    open: 'Abierto',
    paid: 'Pagado',
    cancelled: 'Cancelado',
  } as Record<string, string>,
  steps: [
    { title: 'Recibido', hint: 'La barra tiene tu pedido' },
    { title: 'En la cocina', hint: 'Preparando tus platos' },
    { title: 'Listo', hint: 'Pasa por la barra con tu número' },
    { title: 'Recogido', hint: '¡Que aproveche!' },
  ],
  agenda: {
    title: 'Agenda',
    heading: 'Próximo en la praza',
    filter: 'Tipo de evento',
    categories: {
      all: 'Todo',
      football: 'Fútbol',
      music: 'Música',
      special_menu: 'Comida',
      party: 'Fiesta',
    } as Record<string, string>,
    loading: 'Cargando…',
    error: 'No pudimos cargar la agenda.',
    empty: 'No hay eventos a la vista. Vuelve pronto.',
    missing: 'No encontramos ese evento',
    back: '← Toda la agenda',
    capacity: 'Aforo',
    addToCalendar: 'Añadir al calendario',
  },
  homeNext: {
    all: 'Toda la agenda',
  },
  pages: {
    missing: 'Esta página aún no está publicada',
    error: 'No pudimos cargar esta página.',
  },
  footer: {
    label: 'Más del bar',
    agenda: 'Agenda',
    historia: 'Historia',
    aviso: 'Aviso legal',
    privacidad: 'Privacidad',
    cookies: 'Cookies',
  },
}

export type Texts = typeof es

const gl: Texts = {
  home: 'Bar Praza, inicio',
  language: 'Idioma',
  ticketLabel: 'O teu número de recollida',
  forPickup: 'Pedido para recoller',
  live: 'En directo',
  yourNumber: 'O teu número',
  pickup: 'Recoller',
  privateLink: 'Ligazón privada de seguimento · non a compartas',
  stepsLabel: 'Estado do pedido',
  reconnecting: 'Reconectando… o estado actualízase ao volver.',
  yourOrder: 'O teu pedido',
  total: 'Total',
  readyTitle: 'Pedido listo!',
  readyHint: 'Pasa pola barra e di o teu número',
  cancelledBanner: 'O bar cancelou o teu pedido #',
  sorry: 'Sentímolo',
  cancelled: 'Cancelado',
  notFoundTitle: 'Non atopamos ese pedido',
  notFoundHint: 'Abre a ligazón privada que recibiches ao pedir.',
  pageNotFound: 'Non atopamos esa páxina',
  loadError: 'Non puidemos cargar o teu pedido.',
  retry: 'Tentar de novo',
  loading: 'Cargando o teu pedido…',
  status: {
    new: 'Recibido',
    preparing: 'Preparando',
    ready: 'Listo',
    collected: 'Recollido',
    open: 'Aberto',
    paid: 'Pagado',
    cancelled: 'Cancelado',
  },
  steps: [
    { title: 'Recibido', hint: 'A barra ten o teu pedido' },
    { title: 'Na cociña', hint: 'Preparando os teus pratos' },
    { title: 'Listo', hint: 'Pasa pola barra co teu número' },
    { title: 'Recollido', hint: 'Bo proveito!' },
  ],
  agenda: {
    title: 'Axenda',
    heading: 'Próximo na praza',
    filter: 'Tipo de evento',
    categories: {
      all: 'Todo',
      football: 'Fútbol',
      music: 'Música',
      special_menu: 'Comida',
      party: 'Festa',
    } as Record<string, string>,
    loading: 'Cargando…',
    error: 'Non puidemos cargar a axenda.',
    empty: 'Non hai eventos á vista. Volve pronto.',
    missing: 'Non atopamos ese evento',
    back: '← Toda a axenda',
    capacity: 'Aforo',
    addToCalendar: 'Engadir ao calendario',
  },
  homeNext: {
    all: 'Toda a axenda',
  },
  pages: {
    missing: 'Esta páxina aínda non está publicada',
    error: 'Non puidemos cargar esta páxina.',
  },
  footer: {
    label: 'Máis do bar',
    agenda: 'Axenda',
    historia: 'Historia',
    aviso: 'Aviso legal',
    privacidad: 'Privacidade',
    cookies: 'Cookies',
  },
}

export const TEXTS: Record<Lang, Texts> = { es, gl }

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

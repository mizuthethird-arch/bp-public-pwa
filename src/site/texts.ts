import { LEGAL } from './legal'
import type { Lang, Route } from './types'

export interface SiteTexts {
  siteName: string
  nav: Record<Route, string>
  navLabel: string
  legalLabel: string
  languageLabel: string
  cart: string
  title: Record<Route, string>
  description: Record<Route, string>
  inicio: { tagline: string; todayTitle: string; cartaButton: string; hoyButton: string }
  carta: {
    heading: string
    allergens: string
    noAllergens: string
    soldOut: string
    add: string
    empty: string
    categories: string
    search: string
    searchPlaceholder: string
    noResults: string
    sheet: string
    pairs: string
    sizes: string
    banners: {
      demo: string
      paused: string
      pausedOpen: string
      closed: string
      closedNoTime: string
      closedToday: string
    }
  }
  hoy: { heading: string; dish: string; season: string; house: string; empty: string }
  visitanos: {
    heading: string
    address: string
    phone: string
    map: string
    amenities: string
    noAddress: string
  }
  amenity: Record<string, string>
  footer: string
}

const es: SiteTexts = {
  siteName: 'Bar Praza',
  nav: {
    inicio: 'Inicio',
    carta: 'Carta',
    hoy: 'Hoy',
    visitanos: 'Visítanos',
    pedir: 'Tu pedido',
    pedido: 'Sigue tu pedido',
    cuenta: 'Cuenta',
    entrar: 'Entrar',
    restablecer: 'Contraseña nueva',
    privacidad: LEGAL.es.privacidad.title,
    'aviso-legal': LEGAL.es['aviso-legal'].title,
    cookies: LEGAL.es.cookies.title,
  },
  navLabel: 'Secciones',
  legalLabel: 'Información legal',
  languageLabel: 'Idioma',
  cart: 'Ver pedido',
  title: {
    inicio: 'Bar Praza · Raciones gallegas para llevar y en la barra',
    carta: 'La carta · Bar Praza',
    hoy: 'Hoy en la barra · Bar Praza',
    visitanos: 'Visítanos · Bar Praza',
    pedir: 'Tu pedido · Bar Praza',
    pedido: 'Sigue tu pedido · Bar Praza',
    cuenta: 'Tu cuenta · Bar Praza',
    entrar: 'Entrar · Bar Praza',
    restablecer: 'Contraseña nueva · Bar Praza',
    privacidad: `${LEGAL.es.privacidad.title} · Bar Praza`,
    'aviso-legal': `${LEGAL.es['aviso-legal'].title} · Bar Praza`,
    cookies: `${LEGAL.es.cookies.title} · Bar Praza`,
  },
  description: {
    inicio:
      'Bar Praza: cocina gallega de siempre, pulpo, tortilla y vino de la casa. Pide para recoger en la barra.',
    carta: 'Toda la carta del Bar Praza con precios, alérgenos y lo que está agotado ahora mismo.',
    hoy: 'El plato del día, lo de temporada y lo de la casa que sirve hoy el Bar Praza.',
    visitanos: 'Dónde está el Bar Praza, cómo llamar y cómo llegar a la barra.',
    pedir: 'Revisa tu pedido, elige la hora de recogida y paga al recoger en la barra.',
    pedido: 'El estado de tu pedido en directo hasta que lo recojas en la barra.',
    cuenta: 'Tus pedidos, tus datos y tus preferencias en el Bar Praza.',
    entrar: 'Entra o crea tu cuenta del Bar Praza.',
    restablecer: 'Elige una contraseña nueva para tu cuenta del Bar Praza.',
    privacidad: LEGAL.es.privacidad.description,
    'aviso-legal': LEGAL.es['aviso-legal'].description,
    cookies: LEGAL.es.cookies.description,
  },
  inicio: {
    tagline: 'Cocina gallega en la praza',
    todayTitle: 'Hoy en la barra',
    cartaButton: 'Ver la carta',
    hoyButton: 'Ver lo de hoy',
  },
  carta: {
    heading: 'La carta',
    allergens: 'Alérgenos',
    noAllergens: 'Sin alérgenos declarados',
    soldOut: 'Agotado',
    add: 'Añadir',
    empty: 'La carta no está disponible ahora mismo.',
    categories: 'Categorías',
    search: 'Buscar en la carta',
    searchPlaceholder: 'Pulpo, tortilla, albariño…',
    noResults: 'No hay platos con esa búsqueda.',
    sheet: 'Detalle',
    pairs: 'Va bien con',
    sizes: 'Tamaños',
    banners: {
      demo: 'CARTA DE PRUEBA',
      paused: 'Pedidos en pausa hasta {time}',
      pausedOpen: 'Pedidos en pausa',
      closed: 'Cerrado · abrimos a las {time}',
      closedNoTime: 'Cerrado',
      closedToday: 'Cerrado hoy',
    },
  },
  hoy: {
    heading: 'Hoy en la barra',
    dish: 'Plato del día',
    season: 'De temporada',
    house: 'De la casa',
    empty: 'Hoy no hay platos destacados. Mira toda la carta.',
  },
  visitanos: {
    heading: 'Visítanos',
    address: 'Dirección',
    phone: 'Teléfono',
    map: 'Cómo llegar',
    amenities: 'En el bar',
    noAddress: 'Pronto pondremos aquí la dirección.',
  },
  amenity: { wifi: 'Wifi gratis', terrace: 'Terraza', accessible: 'Acceso sin escalones' },
  footer: 'Bar Praza',
}

const gl: SiteTexts = {
  ...es,
  nav: {
    inicio: 'Inicio',
    carta: 'Carta',
    hoy: 'Hoxe',
    visitanos: 'Visítanos',
    pedir: 'O teu pedido',
    pedido: 'Segue o teu pedido',
    cuenta: 'Conta',
    entrar: 'Entrar',
    restablecer: 'Contrasinal novo',
    privacidad: LEGAL.gl.privacidad.title,
    'aviso-legal': LEGAL.gl['aviso-legal'].title,
    cookies: LEGAL.gl.cookies.title,
  },
  navLabel: 'Seccións',
  legalLabel: 'Información legal',
  languageLabel: 'Idioma',
  cart: 'Ver pedido',
  title: {
    inicio: 'Bar Praza · Racións galegas para levar e na barra',
    carta: 'A carta · Bar Praza',
    hoy: 'Hoxe na barra · Bar Praza',
    visitanos: 'Visítanos · Bar Praza',
    pedir: 'O teu pedido · Bar Praza',
    pedido: 'Segue o teu pedido · Bar Praza',
    cuenta: 'A túa conta · Bar Praza',
    entrar: 'Entrar · Bar Praza',
    restablecer: 'Contrasinal novo · Bar Praza',
    privacidad: `${LEGAL.gl.privacidad.title} · Bar Praza`,
    'aviso-legal': `${LEGAL.gl['aviso-legal'].title} · Bar Praza`,
    cookies: `${LEGAL.gl.cookies.title} · Bar Praza`,
  },
  description: {
    inicio:
      'Bar Praza: cociña galega de sempre, polbo, tortilla e viño da casa. Pide para recoller na barra.',
    carta: 'Toda a carta do Bar Praza con prezos, alérxenos e o que está esgotado agora mesmo.',
    hoy: 'O prato do día, o de tempada e o da casa que serve hoxe o Bar Praza.',
    visitanos: 'Onde está o Bar Praza, como chamar e como chegar á barra.',
    pedir: 'Revisa o teu pedido, escolle a hora de recollida e paga ao recoller na barra.',
    pedido: 'O estado do teu pedido en directo ata que o recollas na barra.',
    cuenta: 'Os teus pedidos, os teus datos e as túas preferencias no Bar Praza.',
    entrar: 'Entra ou crea a túa conta do Bar Praza.',
    restablecer: 'Escolle un contrasinal novo para a túa conta do Bar Praza.',
    privacidad: LEGAL.gl.privacidad.description,
    'aviso-legal': LEGAL.gl['aviso-legal'].description,
    cookies: LEGAL.gl.cookies.description,
  },
  inicio: {
    tagline: 'Cociña galega na praza',
    todayTitle: 'Hoxe na barra',
    cartaButton: 'Ver a carta',
    hoyButton: 'Ver o de hoxe',
  },
  carta: {
    heading: 'A carta',
    allergens: 'Alérxenos',
    noAllergens: 'Sen alérxenos declarados',
    soldOut: 'Esgotado',
    add: 'Engadir',
    empty: 'A carta non está dispoñible agora mesmo.',
    categories: 'Categorías',
    search: 'Buscar na carta',
    searchPlaceholder: 'Polbo, tortilla, albariño…',
    noResults: 'Non hai pratos con esa busca.',
    sheet: 'Detalle',
    pairs: 'Vai ben con',
    sizes: 'Tamaños',
    banners: {
      demo: 'CARTA DE PROBA',
      paused: 'Pedidos en pausa ata as {time}',
      pausedOpen: 'Pedidos en pausa',
      closed: 'Pechado · abrimos ás {time}',
      closedNoTime: 'Pechado',
      closedToday: 'Pechado hoxe',
    },
  },
  hoy: {
    heading: 'Hoxe na barra',
    dish: 'Prato do día',
    season: 'De tempada',
    house: 'Da casa',
    empty: 'Hoxe non hai pratos destacados. Mira toda a carta.',
  },
  visitanos: {
    heading: 'Visítanos',
    address: 'Enderezo',
    phone: 'Teléfono',
    map: 'Como chegar',
    amenities: 'No bar',
    noAddress: 'Pronto poñeremos aquí o enderezo.',
  },
  amenity: { wifi: 'Wifi de balde', terrace: 'Terraza', accessible: 'Acceso sen chanzos' },
}

export const TEXTS: Record<Lang, SiteTexts> = { es, gl }

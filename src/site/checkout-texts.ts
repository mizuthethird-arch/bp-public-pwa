import type { Lang } from './types'

export interface CheckoutTexts {
  heading: string
  empty: string
  backToCarta: string
  more: string
  less: string
  pickup: string
  asap: string
  left: string
  closed: string
  details: string
  name: string
  phone: string
  email: string
  notes: string
  payment: string
  payAtPickup: string
  payHelp: string
  total: string
  place: string
  sending: string
  done: string
  number: string
  pickupAt: string
  doneHelp: string
  follow: string
  privacyNote: string
  privacyLink: string
  errors: Record<string, string>
}

const es: CheckoutTexts = {
  heading: 'Tu pedido',
  empty: 'Tu pedido está vacío.',
  backToCarta: 'Ver la carta',
  more: 'Uno más de {name}',
  less: 'Uno menos de {name}',
  pickup: 'Hora de recogida',
  asap: 'Lo antes posible',
  left: 'quedan {n}',
  closed: 'Ahora mismo no aceptamos pedidos.',
  details: 'Tus datos',
  name: 'Nombre',
  phone: 'Teléfono (opcional)',
  email: 'Email (opcional)',
  notes: 'Notas para la cocina (opcional)',
  payment: 'Pago',
  payAtPickup: 'Pago al recoger',
  payHelp: 'En efectivo o con tarjeta en la barra.',
  total: 'Total',
  place: 'Hacer el pedido',
  sending: 'Enviando…',
  done: 'Pedido hecho',
  number: 'Número de pedido',
  pickupAt: 'Recógelo a las {time}',
  doneHelp: 'Dinos el número en la barra y paga al recoger.',
  follow: 'Seguir mi pedido',
  privacyNote: 'Usamos tu nombre y teléfono solo para este pedido. Más en la',
  privacyLink: 'política de privacidad',
  errors: {
    product_unavailable: 'Un plato de tu pedido se ha agotado. Quítalo para seguir.',
    slot_full: 'Esa hora se acaba de llenar. Elige otra.',
    not_accepting_orders: 'Ahora mismo no aceptamos pedidos.',
    rate_limited: 'Demasiados intentos. Espera un minuto y vuelve a probar.',
    network: 'No hemos podido conectar. Vuelve a probar.',
    other: 'Algo no ha ido bien. Revisa tu pedido y vuelve a probar.',
  },
}

const gl: CheckoutTexts = {
  heading: 'O teu pedido',
  empty: 'O teu pedido está baleiro.',
  backToCarta: 'Ver a carta',
  more: 'Un máis de {name}',
  less: 'Un menos de {name}',
  pickup: 'Hora de recollida',
  asap: 'O antes posible',
  left: 'quedan {n}',
  closed: 'Agora mesmo non aceptamos pedidos.',
  details: 'Os teus datos',
  name: 'Nome',
  phone: 'Teléfono (opcional)',
  email: 'Email (opcional)',
  notes: 'Notas para a cociña (opcional)',
  payment: 'Pagamento',
  payAtPickup: 'Pago ao recoller',
  payHelp: 'En efectivo ou con tarxeta na barra.',
  total: 'Total',
  place: 'Facer o pedido',
  sending: 'Enviando…',
  done: 'Pedido feito',
  number: 'Número de pedido',
  pickupAt: 'Recólleo ás {time}',
  doneHelp: 'Dinos o número na barra e paga ao recoller.',
  follow: 'Seguir o meu pedido',
  privacyNote: 'Usamos o teu nome e teléfono só para este pedido. Máis na',
  privacyLink: 'política de privacidade',
  errors: {
    product_unavailable: 'Un prato do teu pedido esgotouse. Quítao para seguir.',
    slot_full: 'Esa hora acaba de encherse. Escolle outra.',
    not_accepting_orders: 'Agora mesmo non aceptamos pedidos.',
    rate_limited: 'Demasiados intentos. Agarda un minuto e volve probar.',
    network: 'Non puidemos conectar. Volve probar.',
    other: 'Algo non foi ben. Revisa o teu pedido e volve probar.',
  },
}

export const CHECKOUT_TEXTS: Record<Lang, CheckoutTexts> = { es, gl }

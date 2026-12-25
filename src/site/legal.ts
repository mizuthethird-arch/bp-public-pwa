import { prefixOf } from './lang'
import type { Lang } from './types'

export type LegalPage = 'privacidad' | 'aviso-legal' | 'cookies'

export interface LegalSection {
  heading: string
  paragraphs: string[]
  list?: string[]
  /** Shows the data of the page under this section: who keeps what, or what the browser stores. */
  facts?: true
}

export interface LegalText {
  title: string
  description: string
  sections: LegalSection[]
}

/** The version of the privacy policy. bp-customers stores it on every consent; change both together. */
export const POLICY_VERSION = '2027-01'

/** The privacy policy page in the given language. */
export function privacyPath(lang: Lang): string {
  return `${prefixOf(lang)}/privacidad`
}

/** Marks the demo values of the legal pages. The bar gives the real ones before launch. */
export const DEMO_NOTICE = 'DEMO, pendiente de confirmar'

const IN_FORCE: Record<Lang, string> = {
  es: `borrador, en vigor desde el 1 de enero de 2027 (${DEMO_NOTICE})`,
  gl: `borrador, en vigor desde o 1 de xaneiro de 2027 (${DEMO_NOTICE})`,
  en: `draft, in force from 1 January 2027 (${DEMO_NOTICE})`,
  pt: `rascunho, em vigor desde 1 de janeiro de 2027 (${DEMO_NOTICE})`,
}

const PROVIDERS = `Alojamiento Ejemplo, Correo Ejemplo, Pagos Ejemplo, Mensajes Ejemplo (${DEMO_NOTICE})`

const PREVAILS = {
  en: 'This is a translation. If there is any difference, the Spanish version prevails.',
  pt: 'Este texto é uma tradução. Se houver diferenças, a versão em espanhol prevalece.',
}

/** The controller of the site, with demo values. The control digit of the NIF is wrong on purpose. */
export const LEGAL_OWNER = {
  name: 'Bar Praza Demo, S. L.',
  nif: 'B00000001',
  address: 'Calle Ejemplo, 1, 00000 Ciudad Ejemplo',
  email: 'privacidad@example.com',
  registry: 'Registro Mercantil de Ejemplo, tomo 0, folio 0, hoja XX-0',
}

export const PROCESSORS: ({ service: string } & Record<Lang, string>)[] = [
  {
    service: 'identity',
    es: 'cuenta y acceso: correo, nombre, teléfono, contraseña cifrada y sesiones',
    gl: 'conta e acceso: correo, nome, teléfono, contrasinal cifrado e sesións',
    en: 'account and sign-in: email, name, phone, encrypted password and sessions',
    pt: 'conta e acesso: email, nome, telefone, palavra-passe cifrada e sessões',
  },
  {
    service: 'customers',
    es: 'ficha de cliente, preferencias y consentimientos; el teléfono se guarda cifrado con sus 3 últimas cifras',
    gl: 'ficha de cliente, preferencias e consentimentos; o teléfono gárdase cifrado coas súas 3 últimas cifras',
    en: 'customer record, preferences and consents; the phone is stored encrypted with its last 3 digits',
    pt: 'ficha de cliente, preferências e consentimentos; o telefone é guardado cifrado com os seus 3 últimos dígitos',
  },
  {
    service: 'ordering',
    es: 'pedidos: nombre, correo, hora de recogida, productos y notas',
    gl: 'pedidos: nome, correo, hora de recollida, produtos e notas',
    en: 'orders: name, email, pickup time, products and notes',
    pt: 'pedidos: nome, email, hora de levantamento, produtos e notas',
  },
  {
    service: 'payments',
    es: 'cobros al recoger y online: importe y forma de pago; de una tarjeta guardada, solo la marca, las 4 últimas cifras y su referencia en el proveedor de pago',
    gl: 'cobros ao recoller e online: importe e forma de pagamento; dunha tarxeta gardada, só a marca, as 4 últimas cifras e a súa referencia no provedor de pagamento',
    en: 'payments at pickup and online: amount and payment method; for a saved card, only the brand, the last 4 digits and its reference at the payment provider',
    pt: 'pagamentos ao levantar e online: valor e forma de pagamento; de um cartão guardado, só a marca, os 4 últimos dígitos e a sua referência no fornecedor de pagamento',
  },
  {
    service: 'notify',
    es: 'avisos: correo, teléfono y suscripción a notificaciones, con el registro de lo enviado por correo, notificación, SMS o WhatsApp',
    gl: 'avisos: correo, teléfono e subscrición a notificacións, co rexistro do enviado por correo, notificación, SMS ou WhatsApp',
    en: 'messages: email, phone and notification subscription, with a record of what was sent by email, notification, SMS or WhatsApp',
    pt: 'avisos: email, telefone e subscrição de notificações, com o registo do que foi enviado por email, notificação, SMS ou WhatsApp',
  },
  {
    service: 'channels',
    es: 'conversaciones de WhatsApp: teléfono cifrado con sus 2 últimas cifras, tu último mensaje y el pedido relacionado',
    gl: 'conversas de WhatsApp: teléfono cifrado coas súas 2 últimas cifras, a túa última mensaxe e o pedido relacionado',
    en: 'WhatsApp conversations: encrypted phone with its last 2 digits, your last message and the related order',
    pt: 'conversas de WhatsApp: telefone cifrado com os seus 2 últimos dígitos, a tua última mensagem e o pedido relacionado',
  },
  {
    service: 'booking',
    es: 'reservas (nombre y teléfono, 90 días), apuntados a eventos y avisos de apertura (30 días)',
    gl: 'reservas (nome e teléfono, 90 días), apuntados a eventos e avisos de apertura (30 días)',
    en: 'bookings (name and phone, 90 days), event sign-ups and opening notices (30 days)',
    pt: 'reservas (nome e telefone, 90 dias), inscrições em eventos e avisos de abertura (30 dias)',
  },
  {
    service: 'growth',
    es: 'tarjetas regalo: correo de quien la recibe y mensaje, además de sellos y valoraciones',
    gl: 'tarxetas regalo: correo de quen a recibe e mensaxe, ademais de selos e valoracións',
    en: 'gift cards: email of the person who receives it and message, as well as stamps and ratings',
    pt: 'cartões-presente: email de quem o recebe e mensagem, além de selos e avaliações',
  },
  {
    service: 'ops',
    es: 'registro de seguridad: quién cambió qué y una huella cifrada de la IP',
    gl: 'rexistro de seguridade: quen cambiou que e unha pegada cifrada da IP',
    en: 'security log: who changed what and an encrypted fingerprint of the IP address',
    pt: 'registo de segurança: quem mudou o quê e uma impressão cifrada do IP',
  },
]

export const STORAGE: ({ name: string; kind: string } & Record<Lang, string>)[] = [
  {
    name: '__Host-bp_c_at',
    kind: 'cookie',
    es: 'mantiene tu sesión abierta (15 minutos)',
    gl: 'mantén a túa sesión aberta (15 minutos)',
    en: 'keeps your session open (15 minutes)',
    pt: 'mantém a tua sessão aberta (15 minutos)',
  },
  {
    name: 'bp_c_rt',
    kind: 'cookie',
    es: 'renueva la sesión sin volver a entrar (12 horas)',
    gl: 'renova a sesión sen volver entrar (12 horas)',
    en: 'renews the session without signing in again (12 hours)',
    pt: 'renova a sessão sem voltar a entrar (12 horas)',
  },
  {
    name: '__Host-bp_csrf',
    kind: 'cookie',
    es: 'protege los formularios contra envíos falsos (12 horas)',
    gl: 'protexe os formularios contra envíos falsos (12 horas)',
    en: 'protects the forms against forged requests (12 hours)',
    pt: 'protege os formulários contra envios falsos (12 horas)',
  },
  {
    name: 'bp_track',
    kind: 'cookie',
    es: 'te deja ver en directo el estado del pedido que acabas de hacer (24 horas)',
    gl: 'permíteche ver en directo o estado do pedido que acabas de facer (24 horas)',
    en: 'lets you see the status of the order you just placed live (24 hours)',
    pt: 'deixa-te ver em direto o estado do pedido que acabaste de fazer (24 horas)',
  },
  {
    name: 'bp-cart',
    kind: 'sessionStorage',
    es: 'guarda tu pedido mientras lo preparas; se borra al cerrar la pestaña',
    gl: 'garda o teu pedido mentres o preparas; bórrase ao pechar a lapela',
    en: 'keeps your order while you prepare it; it is deleted when you close the tab',
    pt: 'guarda o teu pedido enquanto o preparas; apaga-se ao fechar o separador',
  },
  {
    name: 'bp-last-order',
    kind: 'localStorage',
    es: 'te deja seguir tu último pedido hasta recogerlo',
    gl: 'permíteche seguir o teu último pedido ata recollelo',
    en: 'lets you track your last order until you collect it',
    pt: 'deixa-te acompanhar o teu último pedido até o levantares',
  },
  {
    name: 'bp-allergens',
    kind: 'localStorage',
    es: 'recuerda los alérgenos que excluyes en la carta; se borra al cerrar la sesión o desde tu navegador',
    gl: 'lembra os alérxenos que exclúes na carta; bórrase ao pechar a sesión ou desde o teu navegador',
    en: 'remembers the allergens you exclude from the menu; it is deleted when you sign out or from your browser',
    pt: 'lembra os alergénios que excluis na ementa; apaga-se ao terminar a sessão ou a partir do teu navegador',
  },
  {
    name: 'bp-rsvp',
    kind: 'localStorage',
    es: 'recuerda los eventos a los que te apuntas para que puedas borrarte',
    gl: 'lembra os eventos aos que te apuntas para que poidas borrarte',
    en: 'remembers the events you sign up for so you can take it back',
    pt: 'lembra os eventos em que te inscreves para poderes cancelar',
  },
  {
    name: 'bp-table',
    kind: 'sessionStorage',
    es: 'recuerda la mesa cuyo código QR has leído (4 horas); se borra al cerrar la pestaña',
    gl: 'lembra a mesa cuxo código QR liches (4 horas); bórrase ao pechar a lapela',
    en: 'remembers the table whose QR code you scanned (4 hours); it is deleted when you close the tab',
    pt: 'lembra a mesa cujo código QR leste (4 horas); apaga-se ao fechar o separador',
  },
  {
    name: 'bp_push_*',
    kind: 'localStorage',
    es: 'recuerda que has activado los avisos en este dispositivo; se borra al desactivarlos',
    gl: 'lembra que activaches os avisos neste dispositivo; bórrase ao desactivalos',
    en: 'remembers that you turned on notifications on this device; it is deleted when you turn them off',
    pt: 'lembra que ativaste os avisos neste dispositivo; apaga-se ao desativá-los',
  },
  {
    name: 'bp_rated_*',
    kind: 'localStorage',
    es: 'recuerda que ya has valorado un pedido para no volver a preguntarte',
    gl: 'lembra que xa valoraches un pedido para non volver preguntarche',
    en: 'remembers that you already rated an order so we do not ask again',
    pt: 'lembra que já avaliaste um pedido para não voltarmos a perguntar',
  },
]

const owner = `${LEGAL_OWNER.name}, NIF ${LEGAL_OWNER.nif}, ${LEGAL_OWNER.address}. ${LEGAL_OWNER.email}. ${DEMO_NOTICE}.`

const es: Record<LegalPage, LegalText> = {
  privacidad: {
    title: 'Política de privacidad',
    description:
      'Qué datos trata el Bar Praza cuando pides o tienes cuenta, para qué y cuáles son tus derechos.',
    sections: [
      { heading: 'Quién trata tus datos', paragraphs: [owner] },
      {
        heading: 'Para qué y con qué base',
        paragraphs: [],
        list: [
          'Preparar y entregarte el pedido para recoger: ejecución del contrato (art. 6.1.b RGPD).',
          'Tu cuenta, tus pedidos anteriores y tus preferencias: ejecución del contrato (art. 6.1.b RGPD).',
          'Pago online y tarjetas guardadas: ejecución del contrato (art. 6.1.b RGPD).',
          'Avisos sobre tu pedido o tu reserva por correo o SMS: ejecución del contrato (art. 6.1.b RGPD).',
          'Notificaciones en tu dispositivo, WhatsApp y comunicaciones del bar: tu consentimiento, que puedes retirar cuando quieras (art. 6.1.a RGPD). En WhatsApp lo das al escribirnos y lo retiras escribiendo BAJA.',
          'Reservas de mesa, eventos y tarjetas regalo: ejecución de lo que nos pides (art. 6.1.b RGPD).',
          'Seguridad del servicio y prevención de abusos: interés legítimo (art. 6.1.f RGPD).',
          'Contabilidad y obligaciones fiscales: obligación legal (art. 6.1.c RGPD).',
        ],
      },
      {
        heading: 'Cuánto tiempo los guardamos',
        paragraphs: [],
        list: [
          'Cuenta y preferencias: hasta que borres la cuenta.',
          'Pedidos y cobros: 6 años por obligación contable. El nombre, el correo y las notas se borran 30 días después de terminar el pedido.',
          'Ficha de quien pide sin cuenta, con el teléfono cifrado y sus 3 últimas cifras: 12 meses desde su último pedido.',
          'Correo y teléfono para avisarte, y registro de los avisos enviados: 90 días.',
          'Conversaciones de WhatsApp: 30 días desde tu último mensaje. Tu permiso, hasta que escribas BAJA.',
          'Tarjetas guardadas: hasta que las quites o borres la cuenta. Entonces se borran en el proveedor de pago; aquí quedan la marca y las 4 últimas cifras, sin usarse, 30 días más.',
          'Tarjetas regalo: el correo y el mensaje, 30 días después de gastarse o caducar.',
          'Registros de seguridad e intentos de acceso: 12 meses.',
          'Sesiones: se eliminan 30 días después de caducar.',
        ],
      },
      {
        heading: 'Dónde están tus datos',
        facts: true,
        paragraphs: [
          'Cada parte del sistema guarda solo los datos que necesita, en su propia base de datos:',
        ],
      },
      {
        heading: 'Proveedores',
        paragraphs: [
          `Los proveedores de alojamiento, correo, pago online, SMS y WhatsApp reciben solo los datos que necesitan para su servicio. Se nombrarán aquí antes de abrir el servicio: ${PROVIDERS}. El número completo de tu tarjeta solo lo ve el proveedor de pago.`,
        ],
      },
      {
        heading: 'Tus derechos',
        paragraphs: [
          'Puedes acceder a tus datos, corregirlos, borrarlos, oponerte, limitar su uso, llevártelos y retirar tu consentimiento. Desde Cuenta › Mis datos y privacidad puedes descargarlos o borrar la cuenta; también puedes escribir al correo de arriba. Respondemos en un mes como máximo.',
          'Si no estás de acuerdo con la respuesta, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).',
        ],
      },
      { heading: 'Versión', paragraphs: [`Versión ${POLICY_VERSION}, ${IN_FORCE.es}.`] },
    ],
  },
  'aviso-legal': {
    title: 'Aviso legal',
    description: 'Titular del sitio del Bar Praza y condiciones de uso.',
    sections: [
      {
        heading: 'Titular',
        paragraphs: [
          `${LEGAL_OWNER.name} NIF: ${LEGAL_OWNER.nif}. Domicilio: ${LEGAL_OWNER.address}. Correo: ${LEGAL_OWNER.email}. ${LEGAL_OWNER.registry}. ${DEMO_NOTICE}.`,
          'Datos ofrecidos según el artículo 10 de la Ley 34/2002 de servicios de la sociedad de la información (LSSI).',
        ],
      },
      {
        heading: 'Uso del sitio',
        paragraphs: [
          'Este sitio sirve para consultar la carta y hacer pedidos para recoger en el bar. Los precios incluyen IVA. Puedes pagar al recoger o, cuando esté disponible, online con tarjeta, Bizum o cartera digital en la página segura del proveedor de pago; el bar no ve el número de tu tarjeta. No uses el sitio para fines ilícitos ni para dañar el servicio.',
        ],
      },
      {
        heading: 'Contenidos',
        paragraphs: [
          'Textos, fotos y marca del Bar Praza son de su titular. No se pueden copiar ni usar sin permiso.',
        ],
      },
      {
        heading: 'Ley aplicable',
        paragraphs: ['Se aplica la ley española.'],
      },
    ],
  },
  cookies: {
    title: 'Cookies',
    description: 'El sitio del Bar Praza solo usa cookies técnicas necesarias.',
    sections: [
      {
        heading: 'Solo lo necesario',
        paragraphs: [
          'Este sitio no usa cookies de publicidad ni de analítica. Solo guarda lo estrictamente necesario para que funcione, por eso no te pedimos permiso (art. 22.2 LSSI).',
          'Contamos cuántas páginas se abren y cuántos pedidos se empiezan, sin cookies, sin tu dirección IP y sin nada que te identifique.',
        ],
      },
      { heading: 'Qué guardamos', paragraphs: [], facts: true },
      {
        heading: 'Cómo borrarlas',
        paragraphs: [
          'Puedes borrarlas desde los ajustes de tu navegador. Si lo haces, se cerrará tu sesión y se vaciará el pedido en curso.',
        ],
      },
    ],
  },
}

const gl: Record<LegalPage, LegalText> = {
  privacidad: {
    title: 'Política de privacidade',
    description:
      'Que datos trata o Bar Praza cando pides ou tes conta, para que e cales son os teus dereitos.',
    sections: [
      { heading: 'Quen trata os teus datos', paragraphs: [owner] },
      {
        heading: 'Para que e con que base',
        paragraphs: [],
        list: [
          'Preparar e entregarche o pedido para recoller: execución do contrato (art. 6.1.b RXPD).',
          'A túa conta, os teus pedidos anteriores e as túas preferencias: execución do contrato (art. 6.1.b RXPD).',
          'Pagamento online e tarxetas gardadas: execución do contrato (art. 6.1.b RXPD).',
          'Avisos sobre o teu pedido ou a túa reserva por correo ou SMS: execución do contrato (art. 6.1.b RXPD).',
          'Notificacións no teu dispositivo, WhatsApp e comunicacións do bar: o teu consentimento, que podes retirar cando queiras (art. 6.1.a RXPD). En WhatsApp dálo ao escribirnos e retíralo escribindo BAJA.',
          'Reservas de mesa, eventos e tarxetas regalo: execución do que nos pides (art. 6.1.b RXPD).',
          'Seguridade do servizo e prevención de abusos: interese lexítimo (art. 6.1.f RXPD).',
          'Contabilidade e obrigas fiscais: obriga legal (art. 6.1.c RXPD).',
        ],
      },
      {
        heading: 'Canto tempo os gardamos',
        paragraphs: [],
        list: [
          'Conta e preferencias: ata que borres a conta.',
          'Pedidos e cobros: 6 anos por obriga contable. O nome, o correo e as notas bórranse 30 días despois de rematar o pedido.',
          'Ficha de quen pide sen conta, co teléfono cifrado e as súas 3 últimas cifras: 12 meses desde o seu último pedido.',
          'Correo e teléfono para avisarte, e rexistro dos avisos enviados: 90 días.',
          'Conversas de WhatsApp: 30 días desde a túa última mensaxe. O teu permiso, ata que escribas BAJA.',
          'Tarxetas gardadas: ata que as quites ou borres a conta. Entón bórranse no provedor de pagamento; aquí quedan a marca e as 4 últimas cifras, sen usarse, 30 días máis.',
          'Tarxetas regalo: o correo e a mensaxe, 30 días despois de gastarse ou caducar.',
          'Rexistros de seguridade e intentos de acceso: 12 meses.',
          'Sesións: elimínanse 30 días despois de caducar.',
        ],
      },
      {
        heading: 'Onde están os teus datos',
        facts: true,
        paragraphs: [
          'Cada parte do sistema garda só os datos que precisa, na súa propia base de datos:',
        ],
      },
      {
        heading: 'Provedores',
        paragraphs: [
          `Os provedores de aloxamento, correo, pagamento online, SMS e WhatsApp reciben só os datos que precisan para o seu servizo. Nomearanse aquí antes de abrir o servizo: ${PROVIDERS}. O número completo da túa tarxeta só o ve o provedor de pagamento.`,
        ],
      },
      {
        heading: 'Os teus dereitos',
        paragraphs: [
          'Podes acceder aos teus datos, corrixilos, borralos, opoñerte, limitar o seu uso, levalos e retirar o teu consentimento. Desde Conta › Os meus datos e privacidade podes descargalos ou borrar a conta; tamén podes escribir ao correo de arriba. Respondemos nun mes como máximo.',
          'Se non estás de acordo coa resposta, podes reclamar ante a Axencia Española de Protección de Datos (aepd.es).',
        ],
      },
      { heading: 'Versión', paragraphs: [`Versión ${POLICY_VERSION}, ${IN_FORCE.gl}.`] },
    ],
  },
  'aviso-legal': {
    title: 'Aviso legal',
    description: 'Titular do sitio do Bar Praza e condicións de uso.',
    sections: [
      {
        heading: 'Titular',
        paragraphs: [
          `${LEGAL_OWNER.name} NIF: ${LEGAL_OWNER.nif}. Domicilio: ${LEGAL_OWNER.address}. Correo: ${LEGAL_OWNER.email}. ${LEGAL_OWNER.registry}. ${DEMO_NOTICE}.`,
          'Datos ofrecidos segundo o artigo 10 da Lei 34/2002 de servizos da sociedade da información (LSSI).',
        ],
      },
      {
        heading: 'Uso do sitio',
        paragraphs: [
          'Este sitio serve para consultar a carta e facer pedidos para recoller no bar. Os prezos inclúen IVE. Podes pagar ao recoller ou, cando estea dispoñible, online con tarxeta, Bizum ou carteira dixital na páxina segura do provedor de pagamento; o bar non ve o número da túa tarxeta. Non uses o sitio para fins ilícitos nin para danar o servizo.',
        ],
      },
      {
        heading: 'Contidos',
        paragraphs: [
          'Textos, fotos e marca do Bar Praza son do seu titular. Non se poden copiar nin usar sen permiso.',
        ],
      },
      {
        heading: 'Lei aplicable',
        paragraphs: ['Aplícase a lei española.'],
      },
    ],
  },
  cookies: {
    title: 'Cookies',
    description: 'O sitio do Bar Praza só usa cookies técnicas necesarias.',
    sections: [
      {
        heading: 'Só o necesario',
        paragraphs: [
          'Este sitio non usa cookies de publicidade nin de analítica. Só garda o estritamente necesario para que funcione, por iso non che pedimos permiso (art. 22.2 LSSI).',
          'Contamos cantas páxinas se abren e cantos pedidos se comezan, sen cookies, sen o teu enderezo IP e sen nada que te identifique.',
        ],
      },
      { heading: 'Que gardamos', paragraphs: [], facts: true },
      {
        heading: 'Como borralas',
        paragraphs: [
          'Podes borralas desde os axustes do teu navegador. Se o fas, pecharase a túa sesión e baleirarase o pedido en curso.',
        ],
      },
    ],
  },
}

const en: Record<LegalPage, LegalText> = {
  privacidad: {
    title: 'Privacy policy',
    description:
      'What data Bar Praza processes when you order or have an account, why, and what your rights are.',
    sections: [
      { heading: 'Who processes your data', paragraphs: [owner] },
      {
        heading: 'Why and on what legal basis',
        paragraphs: [],
        list: [
          'To prepare and hand over your pickup order: performance of the contract (art. 6.1.b GDPR).',
          'Your account, your past orders and your preferences: performance of the contract (art. 6.1.b GDPR).',
          'Online payment and saved cards: performance of the contract (art. 6.1.b GDPR).',
          'Messages about your order or your booking by email or SMS: performance of the contract (art. 6.1.b GDPR).',
          'Notifications on your device, WhatsApp and messages from the bar: your consent, which you can withdraw at any time (art. 6.1.a GDPR). On WhatsApp you give it by writing to us and withdraw it by writing BAJA.',
          'Table bookings, events and gift cards: doing what you ask us for (art. 6.1.b GDPR).',
          'Security of the service and prevention of abuse: legitimate interest (art. 6.1.f GDPR).',
          'Accounting and tax duties: legal obligation (art. 6.1.c GDPR).',
        ],
      },
      {
        heading: 'How long we keep it',
        paragraphs: [],
        list: [
          'Account and preferences: until you delete the account.',
          'Orders and payments: 6 years because of accounting rules. The name, the email and the notes are deleted 30 days after the order ends.',
          'Record of a person who orders without an account, with the phone encrypted and its last 3 digits: 12 months from their last order.',
          'Email and phone used to message you, and the record of messages sent: 90 days.',
          'WhatsApp conversations: 30 days from your last message. Your permission, until you write BAJA.',
          'Saved cards: until you remove them or delete the account. They are then deleted at the payment provider; the brand and the last 4 digits stay here, unused, for 30 more days.',
          'Gift cards: the email and the message, 30 days after the card is used up or expires.',
          'Security logs and sign-in attempts: 12 months.',
          'Sessions: deleted 30 days after they expire.',
        ],
      },
      {
        heading: 'Where your data is',
        facts: true,
        paragraphs: ['Each part of the system keeps only the data it needs, in its own database:'],
      },
      {
        heading: 'Providers',
        paragraphs: [
          `The hosting, email, online payment, SMS and WhatsApp providers receive only the data they need for their service. They will be named here before the service opens: ${PROVIDERS}. Only the payment provider sees your full card number.`,
        ],
      },
      {
        heading: 'Your rights',
        paragraphs: [
          'You can access, correct and delete your data, object to its use, restrict it, take it with you and withdraw your consent. In Account › My data and privacy you can download it or delete the account; you can also write to the email above. We answer within one month at most.',
          'If you do not agree with the answer, you can complain to the Spanish Data Protection Agency (aepd.es).',
        ],
      },
      {
        heading: 'Version',
        paragraphs: [`Version ${POLICY_VERSION}, ${IN_FORCE.en}.`, PREVAILS.en],
      },
    ],
  },
  'aviso-legal': {
    title: 'Legal notice',
    description: 'Owner of the Bar Praza site and terms of use.',
    sections: [
      {
        heading: 'Owner',
        paragraphs: [
          `${LEGAL_OWNER.name} NIF (tax number): ${LEGAL_OWNER.nif}. Registered address: ${LEGAL_OWNER.address}. Email: ${LEGAL_OWNER.email}. ${LEGAL_OWNER.registry}. ${DEMO_NOTICE}.`,
          'Details given under article 10 of the Spanish Law 34/2002 on information society services (LSSI).',
        ],
      },
      {
        heading: 'Use of the site',
        paragraphs: [
          'This site is for reading the menu and placing orders to pick up at the bar. Prices include VAT. You can pay at pickup or, when available, online by card, Bizum or digital wallet on the secure page of the payment provider; the bar does not see your card number. Do not use the site for unlawful purposes or to harm the service.',
        ],
      },
      {
        heading: 'Content',
        paragraphs: [
          'The texts, photos and brand of Bar Praza belong to their owner. They may not be copied or used without permission.',
        ],
      },
      { heading: 'Applicable law', paragraphs: ['Spanish law applies.', PREVAILS.en] },
    ],
  },
  cookies: {
    title: 'Cookies',
    description: 'The Bar Praza site only uses the technical cookies it needs.',
    sections: [
      {
        heading: 'Only what is needed',
        paragraphs: [
          'This site uses no advertising or analytics cookies. It only stores what is strictly necessary for it to work, so we do not ask for your permission (art. 22.2 LSSI).',
          'We count how many pages are opened and how many orders are started, without cookies, without your IP address and without anything that identifies you.',
        ],
      },
      { heading: 'What we store', paragraphs: [], facts: true },
      {
        heading: 'How to delete it',
        paragraphs: [
          'You can delete it in the settings of your browser. If you do, you will be signed out and your current order will be emptied.',
          PREVAILS.en,
        ],
      },
    ],
  },
}

const pt: Record<LegalPage, LegalText> = {
  privacidad: {
    title: 'Política de privacidade',
    description:
      'Que dados trata o Bar Praza quando pedes ou tens conta, para quê e quais são os teus direitos.',
    sections: [
      { heading: 'Quem trata os teus dados', paragraphs: [owner] },
      {
        heading: 'Para quê e com que base',
        paragraphs: [],
        list: [
          'Preparar e entregar-te o pedido para levantar: execução do contrato (art. 6.1.b RGPD).',
          'A tua conta, os teus pedidos anteriores e as tuas preferências: execução do contrato (art. 6.1.b RGPD).',
          'Pagamento online e cartões guardados: execução do contrato (art. 6.1.b RGPD).',
          'Avisos sobre o teu pedido ou a tua reserva por email ou SMS: execução do contrato (art. 6.1.b RGPD).',
          'Notificações no teu dispositivo, WhatsApp e comunicações do bar: o teu consentimento, que podes retirar quando quiseres (art. 6.1.a RGPD). No WhatsApp dás o consentimento ao escrever-nos e retira-lo escrevendo BAJA.',
          'Reservas de mesa, eventos e cartões-presente: execução do que nos pedes (art. 6.1.b RGPD).',
          'Segurança do serviço e prevenção de abusos: interesse legítimo (art. 6.1.f RGPD).',
          'Contabilidade e obrigações fiscais: obrigação legal (art. 6.1.c RGPD).',
        ],
      },
      {
        heading: 'Quanto tempo os guardamos',
        paragraphs: [],
        list: [
          'Conta e preferências: até apagares a conta.',
          'Pedidos e pagamentos: 6 anos por obrigação contabilística. O nome, o email e as notas são apagados 30 dias depois de o pedido terminar.',
          'Ficha de quem pede sem conta, com o telefone cifrado e os seus 3 últimos dígitos: 12 meses desde o seu último pedido.',
          'Email e telefone para te avisar, e registo dos avisos enviados: 90 dias.',
          'Conversas de WhatsApp: 30 dias desde a tua última mensagem. A tua autorização, até escreveres BAJA.',
          'Cartões guardados: até os removeres ou apagares a conta. São então apagados no fornecedor de pagamento; aqui ficam a marca e os 4 últimos dígitos, sem uso, mais 30 dias.',
          'Cartões-presente: o email e a mensagem, 30 dias depois de o cartão se gastar ou expirar.',
          'Registos de segurança e tentativas de acesso: 12 meses.',
          'Sessões: são eliminadas 30 dias depois de expirarem.',
        ],
      },
      {
        heading: 'Onde estão os teus dados',
        facts: true,
        paragraphs: [
          'Cada parte do sistema guarda só os dados de que precisa, na sua própria base de dados:',
        ],
      },
      {
        heading: 'Fornecedores',
        paragraphs: [
          `Os fornecedores de alojamento, email, pagamento online, SMS e WhatsApp recebem só os dados de que precisam para o seu serviço. Serão indicados aqui antes de o serviço abrir: ${PROVIDERS}. Só o fornecedor de pagamento vê o número completo do teu cartão.`,
        ],
      },
      {
        heading: 'Os teus direitos',
        paragraphs: [
          'Podes aceder aos teus dados, corrigi-los, apagá-los, opor-te, limitar o seu uso, levá-los contigo e retirar o teu consentimento. Em Conta › Os meus dados e privacidade podes descarregá-los ou apagar a conta; também podes escrever para o email acima. Respondemos no prazo máximo de um mês.',
          'Se não concordares com a resposta, podes reclamar junto da Agência Espanhola de Proteção de Dados (aepd.es).',
        ],
      },
      { heading: 'Versão', paragraphs: [`Versão ${POLICY_VERSION}, ${IN_FORCE.pt}.`, PREVAILS.pt] },
    ],
  },
  'aviso-legal': {
    title: 'Aviso legal',
    description: 'Titular do site do Bar Praza e condições de utilização.',
    sections: [
      {
        heading: 'Titular',
        paragraphs: [
          `${LEGAL_OWNER.name} NIF: ${LEGAL_OWNER.nif}. Morada: ${LEGAL_OWNER.address}. Email: ${LEGAL_OWNER.email}. ${LEGAL_OWNER.registry}. ${DEMO_NOTICE}.`,
          'Dados prestados nos termos do artigo 10 da Lei espanhola 34/2002 dos serviços da sociedade da informação (LSSI).',
        ],
      },
      {
        heading: 'Utilização do site',
        paragraphs: [
          'Este site serve para consultar a ementa e fazer pedidos para levantar no bar. Os preços incluem IVA. Podes pagar ao levantar ou, quando estiver disponível, online com cartão, Bizum ou carteira digital na página segura do fornecedor de pagamento; o bar não vê o número do teu cartão. Não uses o site para fins ilícitos nem para prejudicar o serviço.',
        ],
      },
      {
        heading: 'Conteúdos',
        paragraphs: [
          'Os textos, as fotos e a marca do Bar Praza pertencem ao seu titular. Não podem ser copiados nem usados sem autorização.',
        ],
      },
      { heading: 'Lei aplicável', paragraphs: ['Aplica-se a lei espanhola.', PREVAILS.pt] },
    ],
  },
  cookies: {
    title: 'Cookies',
    description: 'O site do Bar Praza só usa cookies técnicos necessários.',
    sections: [
      {
        heading: 'Só o necessário',
        paragraphs: [
          'Este site não usa cookies de publicidade nem de análise. Só guarda o estritamente necessário para funcionar, por isso não te pedimos autorização (art. 22.2 LSSI).',
          'Contamos quantas páginas se abrem e quantos pedidos se começam, sem cookies, sem o teu endereço IP e sem nada que te identifique.',
        ],
      },
      { heading: 'O que guardamos', paragraphs: [], facts: true },
      {
        heading: 'Como apagar',
        paragraphs: [
          'Podes apagar tudo nas definições do teu navegador. Se o fizeres, a tua sessão termina e o pedido em curso fica vazio.',
          PREVAILS.pt,
        ],
      },
    ],
  },
}

export const LEGAL: Record<Lang, Record<LegalPage, LegalText>> = { es, gl, en, pt }

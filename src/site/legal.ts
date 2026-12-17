import type { Lang } from './types'

export type LegalPage = 'privacidad' | 'aviso-legal' | 'cookies'

export interface LegalSection {
  heading: string
  paragraphs: string[]
  list?: string[]
}

export interface LegalText {
  title: string
  description: string
  sections: LegalSection[]
}

/** The version of the privacy policy. bp-customers stores it on every consent; change both together. */
export const POLICY_VERSION = '2026-12'

/** The privacy policy page in the given language. */
export function privacyPath(lang: Lang): string {
  return lang === 'es' ? '/privacidad' : '/gl/privacidad'
}

const IN_FORCE: Record<Lang, string> = {
  es: 'en vigor desde el 17 de diciembre de 2026',
  gl: 'en vigor desde o 17 de decembro de 2026',
}

/** The controller of the site. The client must supply the real values before launch. */
export const LEGAL_OWNER = {
  name: '[Razón social pendiente]',
  nif: '[NIF pendiente]',
  address: '[Domicilio pendiente]',
  email: '[Correo de contacto pendiente]',
  registry: '[Datos registrales pendientes]',
}

export const PROCESSORS: { service: string; es: string; gl: string }[] = [
  {
    service: 'identity',
    es: 'cuenta y acceso: correo, nombre, teléfono, contraseña cifrada y sesiones',
    gl: 'conta e acceso: correo, nome, teléfono, contrasinal cifrado e sesións',
  },
  {
    service: 'customers',
    es: 'ficha de cliente, preferencias y consentimientos; el teléfono se guarda cifrado con sus 3 últimas cifras',
    gl: 'ficha de cliente, preferencias e consentimentos; o teléfono gárdase cifrado coas súas 3 últimas cifras',
  },
  {
    service: 'ordering',
    es: 'pedidos: nombre, teléfono, hora de recogida, productos y notas',
    gl: 'pedidos: nome, teléfono, hora de recollida, produtos e notas',
  },
  {
    service: 'payments',
    es: 'cobros al recoger: importe y forma de pago, nunca datos de tarjeta',
    gl: 'cobros ao recoller: importe e forma de pagamento, nunca datos de tarxeta',
  },
  {
    service: 'notify',
    es: 'avisos: correo y suscripción a notificaciones, con su registro de envíos',
    gl: 'avisos: correo e subscrición a notificacións, co seu rexistro de envíos',
  },
  {
    service: 'ops',
    es: 'registro de seguridad: quién cambió qué y una huella cifrada de la IP',
    gl: 'rexistro de seguridade: quen cambiou que e unha pegada cifrada da IP',
  },
]

export const STORAGE: { name: string; kind: string; es: string; gl: string }[] = [
  {
    name: '__Host-bp_c_at',
    kind: 'cookie',
    es: 'mantiene tu sesión abierta (15 minutos)',
    gl: 'mantén a túa sesión aberta (15 minutos)',
  },
  {
    name: 'bp_c_rt',
    kind: 'cookie',
    es: 'renueva la sesión sin volver a entrar (12 horas)',
    gl: 'renova a sesión sen volver entrar (12 horas)',
  },
  {
    name: '__Host-bp_csrf',
    kind: 'cookie',
    es: 'protege los formularios contra envíos falsos (12 horas)',
    gl: 'protexe os formularios contra envíos falsos (12 horas)',
  },
  {
    name: 'bp-cart',
    kind: 'sessionStorage',
    es: 'guarda tu pedido mientras lo preparas; se borra al cerrar la pestaña',
    gl: 'garda o teu pedido mentres o preparas; bórrase ao pechar a lapela',
  },
  {
    name: 'bp-last-order',
    kind: 'localStorage',
    es: 'te deja seguir tu último pedido hasta recogerlo',
    gl: 'permíteche seguir o teu último pedido ata recollelo',
  },
]

const owner = `${LEGAL_OWNER.name}, NIF ${LEGAL_OWNER.nif}, ${LEGAL_OWNER.address}. ${LEGAL_OWNER.email}.`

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
          'Avisos de pedido listo y comunicaciones del bar: tu consentimiento, que puedes retirar cuando quieras (art. 6.1.a RGPD).',
          'Seguridad del servicio y prevención de abusos: interés legítimo (art. 6.1.f RGPD).',
          'Contabilidad y obligaciones fiscales: obligación legal (art. 6.1.c RGPD).',
        ],
      },
      {
        heading: 'Cuánto tiempo los guardamos',
        paragraphs: [],
        list: [
          'Cuenta y preferencias: hasta que borres la cuenta.',
          'Pedidos: 6 años por obligación contable, con el teléfono reducido a sus 3 últimas cifras.',
          'Registros de seguridad e intentos de acceso: 12 meses.',
          'Sesiones: se eliminan 30 días después de caducar.',
        ],
      },
      {
        heading: 'Dónde están tus datos',
        paragraphs: [
          'Cada parte del sistema guarda solo los datos que necesita, en su propia base de datos:',
        ],
      },
      {
        heading: 'Proveedores',
        paragraphs: [
          'Los proveedores de alojamiento y correo actúan como encargados del tratamiento con contrato firmado. Se nombrarán aquí antes de abrir el servicio. No hay transferencias fuera del Espacio Económico Europeo.',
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
          `${LEGAL_OWNER.name}. NIF: ${LEGAL_OWNER.nif}. Domicilio: ${LEGAL_OWNER.address}. Correo: ${LEGAL_OWNER.email}. ${LEGAL_OWNER.registry}.`,
          'Datos ofrecidos según el artículo 10 de la Ley 34/2002 de servicios de la sociedad de la información (LSSI).',
        ],
      },
      {
        heading: 'Uso del sitio',
        paragraphs: [
          'Este sitio sirve para consultar la carta y hacer pedidos para recoger en el bar. Los precios incluyen IVA y se pagan al recoger. No uses el sitio para fines ilícitos ni para dañar el servicio.',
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
        ],
      },
      { heading: 'Qué guardamos', paragraphs: [] },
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
          'Avisos de pedido listo e comunicacións do bar: o teu consentimento, que podes retirar cando queiras (art. 6.1.a RXPD).',
          'Seguridade do servizo e prevención de abusos: interese lexítimo (art. 6.1.f RXPD).',
          'Contabilidade e obrigas fiscais: obriga legal (art. 6.1.c RXPD).',
        ],
      },
      {
        heading: 'Canto tempo os gardamos',
        paragraphs: [],
        list: [
          'Conta e preferencias: ata que borres a conta.',
          'Pedidos: 6 anos por obriga contable, co teléfono reducido ás súas 3 últimas cifras.',
          'Rexistros de seguridade e intentos de acceso: 12 meses.',
          'Sesións: elimínanse 30 días despois de caducar.',
        ],
      },
      {
        heading: 'Onde están os teus datos',
        paragraphs: [
          'Cada parte do sistema garda só os datos que precisa, na súa propia base de datos:',
        ],
      },
      {
        heading: 'Provedores',
        paragraphs: [
          'Os provedores de aloxamento e correo actúan como encargados do tratamento con contrato asinado. Nomearanse aquí antes de abrir o servizo. Non hai transferencias fóra do Espazo Económico Europeo.',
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
          `${LEGAL_OWNER.name}. NIF: ${LEGAL_OWNER.nif}. Domicilio: ${LEGAL_OWNER.address}. Correo: ${LEGAL_OWNER.email}. ${LEGAL_OWNER.registry}.`,
          'Datos ofrecidos segundo o artigo 10 da Lei 34/2002 de servizos da sociedade da información (LSSI).',
        ],
      },
      {
        heading: 'Uso do sitio',
        paragraphs: [
          'Este sitio serve para consultar a carta e facer pedidos para recoller no bar. Os prezos inclúen IVE e págase ao recoller. Non uses o sitio para fins ilícitos nin para danar o servizo.',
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
        ],
      },
      { heading: 'Que gardamos', paragraphs: [] },
      {
        heading: 'Como borralas',
        paragraphs: [
          'Podes borralas desde os axustes do teu navegador. Se o fas, pecharase a túa sesión e baleirarase o pedido en curso.',
        ],
      },
    ],
  },
}

export const LEGAL: Record<Lang, Record<LegalPage, LegalText>> = { es, gl }

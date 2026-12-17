import type { Lang } from '../site/types'

export interface AccountTexts {
  signInTitle: string
  registerTitle: string
  forgotTitle: string
  resetTitle: string
  registerHelp: string
  name: string
  email: string
  password: string
  newPassword: string
  acceptPrivacy: string
  privacyLink: string
  marketing: string
  signIn: string
  register: string
  forgotLink: string
  toRegister: string
  toSignIn: string
  sendLink: string
  linkSent: string
  saveNewPassword: string
  passwordSaved: string
  account: string
  orders: string
  profile: string
  privacy: string
  signOut: string
  back: string
  loading: string
  noOrders: string
  repeat: string
  repeated: string
  dropped: string
  goToCart: string
  phone: string
  language: string
  notifyReady: string
  allergens: string
  save: string
  saved: string
  emailPending: string
  consents: string
  consentMarketing: string
  consentPush: string
  myData: string
  exportHelp: string
  exportData: string
  exportRequested: string
  deleteTitle: string
  deleteHelp: string
  deleteConfirm: string
  deleteWord: string
  deleteButton: string
  deleted: string
  status: Record<string, string>
  allergenNames: Record<string, string>
  errors: Record<string, string> & { error: string }
}

const ALLERGENS_ES = {
  gluten: 'Gluten',
  crustaceans: 'Crustáceos',
  eggs: 'Huevo',
  fish: 'Pescado',
  peanuts: 'Cacahuetes',
  soy: 'Soja',
  milk: 'Lácteos',
  nuts: 'Frutos de cáscara',
  celery: 'Apio',
  mustard: 'Mostaza',
  sesame: 'Sésamo',
  sulphites: 'Sulfitos',
  lupin: 'Altramuces',
  molluscs: 'Moluscos',
}

const es: AccountTexts = {
  signInTitle: 'Entra con tu contraseña',
  registerTitle: 'Crea tu cuenta',
  forgotTitle: 'Recupera tu contraseña',
  resetTitle: 'Elige una contraseña nueva',
  registerHelp: 'Solo te pediremos lo necesario para tus pedidos.',
  name: 'Nombre',
  email: 'Correo electrónico',
  password: 'Contraseña',
  newPassword: 'Contraseña nueva',
  acceptPrivacy: 'He leído y acepto la',
  privacyLink: 'política de privacidad',
  marketing: 'Quiero recibir el plato del día y avisos de eventos por correo (opcional)',
  signIn: 'Entrar',
  register: 'Crear cuenta',
  forgotLink: '¿Olvidaste la contraseña?',
  toRegister: '¿No tienes cuenta? Créala',
  toSignIn: '¿Ya tienes cuenta? Entra',
  sendLink: 'Enviarme un enlace',
  linkSent: 'Si hay una cuenta con ese correo, te hemos enviado un enlace para entrar.',
  saveNewPassword: 'Guardar contraseña',
  passwordSaved: 'Contraseña cambiada. Ya puedes entrar.',
  account: 'Cuenta',
  orders: 'Mis pedidos',
  profile: 'Datos y preferencias',
  privacy: 'Mis datos y privacidad',
  signOut: 'Cerrar sesión',
  back: 'Volver a la cuenta',
  loading: 'Cargando…',
  noOrders: 'Todavía no has hecho ningún pedido.',
  repeat: 'Repetir',
  repeated: 'Hemos puesto el pedido en tu carrito.',
  dropped: 'Ya no están disponibles: ',
  goToCart: 'Ver el carrito',
  phone: 'Teléfono',
  language: 'Idioma',
  notifyReady: 'Avisarme cuando esté listo',
  allergens: 'Filtro de alérgenos',
  save: 'Guardar cambios',
  saved: 'Preferencias guardadas',
  emailPending: 'Te hemos enviado un enlace para confirmar el correo nuevo.',
  consents: 'Avisos y consentimientos',
  consentMarketing: 'Plato del día y eventos por correo',
  consentPush: 'Notificaciones en este móvil',
  myData: 'Mis datos',
  exportHelp:
    'Te enviamos un archivo con tu perfil, pedidos y consentimientos. Tenemos hasta un mes, normalmente es en el día.',
  exportData: 'Descargar mis datos',
  exportRequested: 'Solicitud recibida. Te enviaremos el enlace por correo.',
  deleteTitle: 'Borrar mi cuenta',
  deleteHelp:
    'Borramos tu perfil, tarjetas guardadas y sellos. Las facturas se conservan anonimizadas el tiempo que exige la ley.',
  deleteConfirm: 'Escribe BORRAR para confirmar',
  deleteWord: 'BORRAR',
  deleteButton: 'Borrar cuenta para siempre',
  deleted: 'Tu cuenta se está borrando. Gracias por pasar por la praza.',
  status: {
    placed: 'Recibido',
    accepted: 'Aceptado',
    preparing: 'Preparando',
    ready: 'Listo',
    collected: 'Recogido',
    paid: 'Pagado',
    cancelled: 'Cancelado',
  },
  allergenNames: ALLERGENS_ES,
  errors: {
    invalid_credentials: 'Correo o contraseña incorrectos.',
    weak_password: 'La contraseña necesita de 10 a 128 caracteres y no puede ser tu correo.',
    validation_error: 'Revisa los datos del formulario.',
    email_taken: 'Otra cuenta usa ese correo.',
    rate_limited: 'Demasiados intentos. Espera un poco y vuelve a probar.',
    invalid_link: 'El enlace no es válido. Pide otro.',
    link_expired: 'El enlace caducó o ya se usó. Pide otro.',
    request_open: 'Ya tienes una descarga en camino.',
    recent_signin_required: 'Por seguridad, vuelve a entrar y repite el borrado.',
    not_found: 'No encontramos ese pedido.',
    network: 'No hay conexión. Prueba otra vez.',
    error: 'Algo ha fallado. Prueba otra vez.',
  },
}

const gl: AccountTexts = {
  signInTitle: 'Entra co teu contrasinal',
  registerTitle: 'Crea a túa conta',
  forgotTitle: 'Recupera o teu contrasinal',
  resetTitle: 'Escolle un contrasinal novo',
  registerHelp: 'Só che pediremos o necesario para os teus pedidos.',
  name: 'Nome',
  email: 'Correo electrónico',
  password: 'Contrasinal',
  newPassword: 'Contrasinal novo',
  acceptPrivacy: 'Lin e acepto a',
  privacyLink: 'política de privacidade',
  marketing: 'Quero recibir o prato do día e avisos de eventos por correo (opcional)',
  signIn: 'Entrar',
  register: 'Crear conta',
  forgotLink: 'Esqueciches o contrasinal?',
  toRegister: 'Non tes conta? Créaa',
  toSignIn: 'Xa tes conta? Entra',
  sendLink: 'Enviarme unha ligazón',
  linkSent: 'Se hai unha conta con ese correo, enviámosche unha ligazón para entrar.',
  saveNewPassword: 'Gardar contrasinal',
  passwordSaved: 'Contrasinal cambiado. Xa podes entrar.',
  account: 'Conta',
  orders: 'Os meus pedidos',
  profile: 'Datos e preferencias',
  privacy: 'Os meus datos e privacidade',
  signOut: 'Pechar sesión',
  back: 'Volver á conta',
  loading: 'Cargando…',
  noOrders: 'Aínda non fixeches ningún pedido.',
  repeat: 'Repetir',
  repeated: 'Puxemos o pedido no teu carriño.',
  dropped: 'Xa non están dispoñibles: ',
  goToCart: 'Ver o carriño',
  phone: 'Teléfono',
  language: 'Idioma',
  notifyReady: 'Avisarme cando estea listo',
  allergens: 'Filtro de alérxenos',
  save: 'Gardar cambios',
  saved: 'Preferencias gardadas',
  emailPending: 'Enviámosche unha ligazón para confirmar o correo novo.',
  consents: 'Avisos e consentimentos',
  consentMarketing: 'Prato do día e eventos por correo',
  consentPush: 'Notificacións neste móbil',
  myData: 'Os meus datos',
  exportHelp:
    'Enviámosche un arquivo co teu perfil, pedidos e consentimentos. Temos ata un mes, normalmente é no día.',
  exportData: 'Descargar os meus datos',
  exportRequested: 'Solicitude recibida. Enviarémosche a ligazón por correo.',
  deleteTitle: 'Borrar a miña conta',
  deleteHelp:
    'Borramos o teu perfil, tarxetas gardadas e selos. As facturas consérvanse anonimizadas o tempo que esixe a lei.',
  deleteConfirm: 'Escribe BORRAR para confirmar',
  deleteWord: 'BORRAR',
  deleteButton: 'Borrar a conta para sempre',
  deleted: 'A túa conta estase a borrar. Grazas por pasar pola praza.',
  status: {
    placed: 'Recibido',
    accepted: 'Aceptado',
    preparing: 'Preparando',
    ready: 'Listo',
    collected: 'Recollido',
    paid: 'Pagado',
    cancelled: 'Cancelado',
  },
  allergenNames: {
    ...ALLERGENS_ES,
    crustaceans: 'Crustáceos',
    eggs: 'Ovo',
    fish: 'Peixe',
    peanuts: 'Cacahuetes',
    milk: 'Lácteos',
    nuts: 'Froitos de casca',
    sesame: 'Sésamo',
    lupin: 'Chícharos de raposo',
  },
  errors: {
    invalid_credentials: 'Correo ou contrasinal incorrectos.',
    weak_password: 'O contrasinal precisa de 10 a 128 caracteres e non pode ser o teu correo.',
    validation_error: 'Revisa os datos do formulario.',
    email_taken: 'Outra conta usa ese correo.',
    rate_limited: 'Demasiados intentos. Agarda un pouco e volve probar.',
    invalid_link: 'A ligazón non é válida. Pide outra.',
    link_expired: 'A ligazón caducou ou xa se usou. Pide outra.',
    request_open: 'Xa tes unha descarga en camiño.',
    recent_signin_required: 'Por seguridade, volve entrar e repite o borrado.',
    not_found: 'Non atopamos ese pedido.',
    network: 'Non hai conexión. Proba outra vez.',
    error: 'Algo fallou. Proba outra vez.',
  },
}

export const ACCOUNT_TEXTS: Record<Lang, AccountTexts> = { es, gl }

/** The message for an error code, or the general one for a code we do not know. */
export function errorText(texts: AccountTexts, code: string): string {
  return texts.errors[code] ?? texts.errors.error
}

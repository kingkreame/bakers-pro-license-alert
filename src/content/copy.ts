import { ABOVE_FOLD, HERO_LINE, TAGLINE } from "@/config";

export type LandingCopy = {
  locale: "en" | "es";
  tagline: string;
  hero: string;
  aboveFold: string;
  heroSupport: string;
  apply: string;
  login: string;
  howNav: string;
  questionsNav: string;
  guidesNav: string;
  pricingNav: string;
  helpNav: string;
  whatTitle: string;
  whatCards: { title: string; body: string }[];
  howTitle: string;
  howSteps: { title: string; body: string }[];
  boundaryTitle: string;
  weDoTitle: string;
  weDo: string[];
  weDontTitle: string;
  weDont: string[];
  typesTitle: string;
  typesMore: string;
  healthTitle: string;
  healthIntro: string;
  colors: { name: string; health: "green" | "yellow" | "red" | "gray"; body: string }[];
  priceTitle: string;
  workerPrice: string;
  workerBody: string;
  employerPrice: string;
  employerBody: string;
  faqTitle: string;
  faqs: { q: string; a: string }[];
  questionsTitle: string;
  questionsBody: string;
  finalTitle: string;
};

const cards = {
  en: [
    { title: "Daily license health check", body: "Each license gets a color: Green, Yellow, Red, or Gray. You can get that check by email every day." },
    { title: "Renewal reminders by email", body: "We write before the date: 90, 60, 30, and 7 days out, and on the day it expires." },
    { title: "One place for licenses and cards", body: "Keep the type, state, number, dates, and a photo or PDF of the card together." },
    { title: "Links to the official agency", body: "We show the public lookup page. You open it and record the day you checked." },
    { title: "Employer roster", body: "A company can see workers who agree to share. Colors show who needs attention." },
    { title: "Free for workers", body: "Workers pay nothing. You can leave a tip if you want. Employers pick a low price per worker." },
  ],
  es: [
    { title: "Chequeo diario de la licencia", body: "Cada licencia tiene un color: Verde, Amarillo, Rojo o Gris. Puede recibirlo por correo cada día." },
    { title: "Avisos de renovación por correo", body: "Escribimos 90, 60, 30 y 7 días antes, y el día que vence." },
    { title: "Un solo lugar para sus licencias", body: "Guarde el tipo, el estado, el número, las fechas y una foto o PDF de la tarjeta." },
    { title: "Enlaces a la agencia oficial", body: "Mostramos la página pública. Usted la abre y anota el día en que revisó." },
    { title: "Lista para el empleador", body: "La empresa ve solo a quienes aceptan compartir. Los colores muestran quién necesita atención." },
    { title: "Gratis para trabajadores", body: "El trabajador no paga. Puede dejar una propina si quiere. El empleador elige un precio bajo por persona." },
  ],
};

export const en: LandingCopy = {
  locale: "en",
  tagline: TAGLINE,
  hero: HERO_LINE,
  aboveFold: ABOVE_FOLD,
  heroSupport: "A daily color tells you if a license is in good shape, due soon, expired, or needs a person to look.",
  apply: "Apply free",
  login: "Log in",
  howNav: "How it works",
  questionsNav: "Questions",
  guidesNav: "Getting started",
  pricingNav: "Pricing",
  helpNav: "Need help?",
  whatTitle: "What you get",
  whatCards: cards.en,
  howTitle: "How it works",
  howSteps: [
    { title: "Apply free", body: "Tell us who you are and which licenses you hold. It is free for workers." },
    { title: "Add your licenses", body: "Enter the state, the number if you have it, the expiration date, or upload the card." },
    { title: "Get reminders", body: "We email you before the date and send a health check on the schedule you pick." },
  ],
  boundaryTitle: "What we do and what we don't",
  weDoTitle: "What we do",
  weDo: [
    "Remind you before a license or certification expires.",
    "Keep your licenses and card files in one private place.",
    "Link you to the official public lookup so you can check status.",
    "Show an employer a roster only after the worker agrees.",
  ],
  weDontTitle: "What we don't do",
  weDont: [
    "We don't issue or renew licenses.",
    "We are not a government agency.",
    "We don't pull driving records.",
    "We never sell your data.",
    "We don't run background checks or exclusion screening.",
  ],
  typesTitle: "Licenses we cover",
  typesMore: "and more",
  healthTitle: "Daily license health check",
  healthIntro: "The color is a reminder. It is not a decision by the agency that issued the license.",
  colors: [
    { name: "Green", health: "green", body: "Valid, with more than 90 days left." },
    { name: "Yellow", health: "yellow", body: "Expiring in 90 days or fewer, or the card file is missing or not reviewed." },
    { name: "Red", health: "red", body: "Expired." },
    { name: "Gray", health: "gray", body: "Needs a manual check." },
  ],
  priceTitle: "Pricing",
  workerPrice: "Free for workers",
  workerBody: "The worker account is free. Pay what you can with an optional tip. A tip does not buy a special review.",
  employerPrice: "$1.50, $3, or $5 per worker each month",
  employerBody: "Same roster tools on every plan. Pay with your payment link, or request an invoice and we mark the account paid by hand.",
  faqTitle: "Questions people ask",
  faqs: [
    { q: "Is this free?", a: "Yes for workers. You can leave a tip if you want. Employers pay a small price per worker each month. Billing uses a payment link or an invoice until card checkout is turned on." },
    { q: "Do you renew my license?", a: "No. We remind you and show you where to check. You renew with the agency that issued it." },
    { q: "Are you the government?", a: "No. We are not part of any government agency. Always confirm status with the agency that issued the license." },
    { q: "Do you pull my driving record?", a: "No. We never pull driving records. Those files are restricted. You can open your state site yourself." },
    { q: "Do you run a background check?", a: "No. We do not screen exclusion lists for employers. You can open an official lookup yourself and save the date you looked." },
    { q: "Can my boss see my license?", a: "Only if you say yes. An invite does nothing until you agree. You can say no." },
    { q: "What do the colors mean?", a: "Green means more than 90 days left. Yellow means it is due soon or the card file is not ready. Red means it is expired. Gray means a person needs to look, often because the date is missing." },
    { q: "Can I get texts?", a: "Not yet on the free launch. Texting has a fee, so it stays off until it is turned on. You can still use email. If texts are on later, you must opt in, and you can reply STOP." },
    { q: "Do you sell my data?", a: "No. We do not sell your data." },
    { q: "How do I delete my account?", a: "Log in, open your dashboard, and choose Delete my account. You can also download a copy of your data first." },
  ],
  questionsTitle: "Ask in public",
  questionsBody: "Have a question other people might share? Post it on the questions page. We answer it, then publish the answer. We never publish your email.",
  finalTitle: "Ready when you are",
};

export const es: LandingCopy = {
  locale: "es",
  tagline: "Avisos gratis para mantener su licencia vigente.",
  hero: "No deje que su licencia se venza",
  aboveFold: "Le avisamos antes de que su licencia o certificación se venza, y le ayudamos a comprobar que sigue vigente, gratis para los trabajadores.",
  heroSupport: "Un color diario dice si la licencia está bien, si vence pronto, si ya venció o si hace falta que una persona la revise.",
  apply: "Solicitar gratis",
  login: "Entrar",
  howNav: "Cómo funciona",
  questionsNav: "Preguntas",
  guidesNav: "Primeros pasos",
  pricingNav: "Precios",
  helpNav: "¿Necesita ayuda?",
  whatTitle: "Qué recibe",
  whatCards: cards.es,
  howTitle: "Cómo funciona",
  howSteps: [
    { title: "Solicite gratis", body: "Díganos quién es y qué licencias tiene. Es gratis para trabajadores." },
    { title: "Agregue sus licencias", body: "Escriba el estado, el número si lo tiene, la fecha de vencimiento, o suba la tarjeta." },
    { title: "Reciba avisos", body: "Le escribimos antes de la fecha y le enviamos el color de salud según el horario que elija." },
  ],
  boundaryTitle: "Qué hacemos y qué no hacemos",
  weDoTitle: "Qué hacemos",
  weDo: [
    "Le avisamos antes de que venza una licencia o certificación.",
    "Guardamos sus licencias y archivos en un lugar privado.",
    "Le damos el enlace público oficial para que usted revise el estado.",
    "Mostramos una lista al empleador solo si el trabajador acepta.",
  ],
  weDontTitle: "Qué no hacemos",
  weDont: [
    "No emitimos ni renovamos licencias.",
    "No somos una agencia del gobierno.",
    "No pedimos su historial de manejo.",
    "Nunca vendemos sus datos.",
    "No hacemos verificaciones de antecedentes ni listas de exclusión.",
  ],
  typesTitle: "Licencias que cubrimos",
  typesMore: "y más",
  healthTitle: "Chequeo diario de la licencia",
  healthIntro: "El color es un aviso. No es una decisión de la agencia que emitió la licencia.",
  colors: [
    { name: "Verde", health: "green", body: "Vigente, con más de 90 días." },
    { name: "Amarillo", health: "yellow", body: "Vence en 90 días o menos, o falta la tarjeta o no está revisada." },
    { name: "Rojo", health: "red", body: "Vencida." },
    { name: "Gris", health: "gray", body: "Necesita una revisión manual." },
  ],
  priceTitle: "Precios",
  workerPrice: "Gratis para trabajadores",
  workerBody: "La cuenta del trabajador es gratis. Pague lo que pueda con una propina opcional. La propina no compra una revisión especial.",
  employerPrice: "$1.50, $3 o $5 por trabajador al mes",
  employerBody: "Las mismas herramientas en cada plan. Pague con su enlace, o pida una factura y marcamos la cuenta como pagada a mano.",
  faqTitle: "Preguntas frecuentes",
  faqs: [
    { q: "¿Es gratis?", a: "Sí para trabajadores. Puede dejar una propina si quiere. El empleador paga un precio bajo por trabajador al mes." },
    { q: "¿Ustedes renuevan mi licencia?", a: "No. Le avisamos y le mostramos dónde revisar. Usted renueva con la agencia que la emitió." },
    { q: "¿Son del gobierno?", a: "No. No pertenecemos a ninguna agencia del gobierno. Confirme siempre con la agencia que emitió la licencia." },
    { q: "¿Piden mi historial de manejo?", a: "No. Nunca pedimos historiales de manejo. Usted puede abrir el sitio de su estado." },
    { q: "¿Mi jefe puede ver mi licencia?", a: "Solo si usted dice que sí. La invitación no hace nada hasta que usted acepta." },
    { q: "¿Venden mis datos?", a: "No. No vendemos sus datos." },
  ],
  questionsTitle: "Pregunte en público",
  questionsBody: "¿Tiene una pregunta que otros también tendrían? Escríbala en la página de preguntas. Publicamos la respuesta, nunca su correo.",
  finalTitle: "Cuando usted quiera",
};

export function errorText(code: string | undefined, locale: "en" | "es" = "en"): string {
  const messages: Record<string, string> = {
    invalid: "Check the form and try again.",
    email: "Enter a valid email.",
    password: "Use a password of at least 10 characters with a letter and a number.",
    match: "The passwords do not match.",
    exists: "That email already has an account. Log in instead.",
    rate: "Too many tries. Wait a bit and try again.",
    bad_login: "That email and password do not match.",
    terms: "Agree to the terms and privacy draft to continue.",
    consent: "Check the reminder and verification boxes to continue.",
    spam: "Thanks. If this was a real note, we have it.",
    sms_off: "Texts are turned off on this server.",
    sms_consent: "Check the text-message consent box first.",
    phone: "Enter a valid mobile number.",
    code: "That code does not match or it expired.",
    stripe_off: "Card checkout is not the launch payment method.",
    file: "That file must be a JPG, PNG, WEBP, or PDF under 4 MB.",
    forbidden: "You cannot view that.",
    config: "This server needs a session secret before anyone can log in.",
  };
  if (locale === "es" && code === "invalid") return "Revise el formulario e intente de nuevo.";
  return messages[code ?? ""] ?? "Something went wrong. Try again.";
}

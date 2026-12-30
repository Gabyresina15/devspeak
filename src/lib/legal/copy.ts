import type { LegalLocale } from "@/lib/legal/constants";

export const LEGAL_CHECKBOX_COPY = {
  es: {
    termsPrivacyAge:
      "He leído y acepto los Términos y Condiciones y la Política de Privacidad. Declaro ser mayor de 18 años.",
    termsLink: "Términos y Condiciones",
    privacyLink: "Política de Privacidad",
    usTransfer:
      "Acepto que mis datos se transfieran a EE. UU. (Supabase, Vercel y Meta; Meta puede usarlos para mejorar sus productos).",
    usTransferDetailsToggle: "Ver qué significa",
    usTransferDetailsIntro:
      "DevSpeak funciona con proveedores en Estados Unidos, un país que la autoridad argentina de datos (AAIP) no considera con protección adecuada, por eso te pedimos tu consentimiento expreso.",
    usTransferDetailsClose:
      "Podés retirar este consentimiento cuando quieras desde Configuración, eliminando tu cuenta, o escribiendo a gabyresina15+devspeak@gmail.com. Sin estos proveedores no podemos prestarte el servicio. Más detalle en la Política de Privacidad.",
    orgAdmin:
      "Declaro que tengo facultades para aceptar los Términos y Condiciones en nombre de mi organización y que informaré a los participantes del piloto que la organización verá el reporte de avance descrito en la Política de Privacidad (nivel, puntajes, actividad completada y si estuvieron activos en la última semana), sin transcripciones ni emails.",
    spanishPrevails:
      "Si hay diferencias entre las versiones, prevalece la versión en español.",
    workContextNotice:
      "No pegues código, credenciales ni datos de clientes.",
    checkBothBoxes: "Marcá las dos casillas para continuar",
    trustLine: "No guardamos audio. Podés borrar tu cuenta cuando quieras.",
    withdrawTransfer:
      "Retirar el consentimiento de transferencia a EE. UU. implica eliminar tu cuenta.",
  },
  en: {
    termsPrivacyAge:
      "I have read and agree to the Terms and Conditions and the Privacy Policy. I confirm that I am at least 18 years old.",
    termsLink: "Terms and Conditions",
    privacyLink: "Privacy Policy",
    usTransfer:
      "I agree to my data being transferred to the US (Supabase, Vercel and Meta; Meta may use it to improve its products).",
    usTransferDetailsToggle: "See what this means",
    usTransferDetailsIntro:
      "DevSpeak runs on providers in the United States, a country that Argentina's data protection authority (AAIP) does not consider to provide adequate protection, so we ask for your express consent.",
    usTransferDetailsClose:
      "You can withdraw this consent at any time from Settings, by deleting your account, or by writing to gabyresina15+devspeak@gmail.com. Without these providers we cannot provide the service. More details in the Privacy Policy.",
    orgAdmin:
      "I confirm that I am authorized to accept the Terms and Conditions on behalf of my organization, and that I will inform pilot participants that the organization will see the progress report described in the Privacy Policy (level, scores, completed activity and whether they were active in the last week), without transcripts or emails.",
    spanishPrevails:
      "If there is any difference between the English and Spanish versions, the Spanish version prevails.",
    workContextNotice: "Don't paste code, credentials or client data.",
    checkBothBoxes: "Check both boxes to continue",
    trustLine: "We don't store audio. You can delete your account anytime.",
    withdrawTransfer:
      "Withdrawing consent to the US transfer means deleting your account.",
  },
} as const satisfies Record<
  LegalLocale,
  {
    termsPrivacyAge: string;
    termsLink: string;
    privacyLink: string;
    usTransfer: string;
    usTransferDetailsToggle: string;
    usTransferDetailsIntro: string;
    usTransferDetailsClose: string;
    orgAdmin: string;
    spanishPrevails: string;
    workContextNotice: string;
    checkBothBoxes: string;
    trustLine: string;
    withdrawTransfer: string;
  }
>;

export const US_TRANSFER_DETAIL_BULLETS = {
  es: [
    {
      name: "Supabase",
      text: "(Oregón): guarda tu cuenta, prácticas y progreso, y gestiona el inicio de sesión.",
    },
    {
      name: "Vercel",
      text: "(Virginia): aloja la web y mide visitas sin cookies.",
    },
    {
      name: "Meta",
      text: "(Model API): recibe el texto de tus prácticas y el contexto que pegues para generar y evaluar ejercicios. Según la modalidad del servicio que use DevSpeak, Meta puede usar ese contenido para mejorar sus productos, incluidos sus modelos. No pegues información confidencial, código de clientes ni credenciales.",
    },
  ],
  en: [
    {
      name: "Supabase",
      text: "(Oregon): stores your account, practice and progress, and handles sign-in.",
    },
    {
      name: "Vercel",
      text: "(Virginia): hosts the website and measures visits without cookies.",
    },
    {
      name: "Meta",
      text: "(Model API): receives your practice text and any context you paste to generate and evaluate exercises. Depending on the Meta service tier DevSpeak uses, Meta may use that content to improve its products, including its models. Do not paste confidential information, client code or credentials.",
    },
  ],
} as const;

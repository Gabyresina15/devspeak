import { ShieldAlert } from "lucide-react";

interface SecretSafetyNoticeProps {
  showSpanish?: boolean;
}

export function SecretSafetyNotice({
  showSpanish = false,
}: SecretSafetyNoticeProps) {
  return (
    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400/90" />
      <span>
        {showSpanish
          ? "Seguridad: No pegues API keys, tokens ni bloques .env reales (el servidor filtra patrones obvios antes de consultar la IA)."
          : "Security note: Never paste real API keys, tokens, or .env credentials. Obvious secret patterns are automatically redacted server-side."}
      </span>
    </p>
  );
}

import { LEGAL_CHECKBOX_COPY } from "@/lib/legal/copy";

interface WorkContextPasteNoticeProps {
  spanishSupport?: boolean;
}

export function WorkContextPasteNotice({
  spanishSupport = false,
}: WorkContextPasteNoticeProps) {
  return (
    <p className="text-[11px] font-medium text-amber-200">
      {spanishSupport
        ? LEGAL_CHECKBOX_COPY.es.workContextNotice
        : LEGAL_CHECKBOX_COPY.en.workContextNotice}
    </p>
  );
}

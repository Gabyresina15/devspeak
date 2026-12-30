"use client";

import * as React from "react";
import Link from "next/link";
import {
  LEGAL_CHECKBOX_COPY,
  US_TRANSFER_DETAIL_BULLETS,
} from "@/lib/legal/copy";
import type { LegalLocale } from "@/lib/legal/constants";

interface AccountConsentFieldsProps {
  locale: LegalLocale;
  termsPrivacyAge: boolean;
  usTransfer: boolean;
  onTermsPrivacyAgeChange: (checked: boolean) => void;
  onUsTransferChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function AccountConsentFields({
  locale,
  termsPrivacyAge,
  usTransfer,
  onTermsPrivacyAgeChange,
  onUsTransferChange,
  disabled = false,
}: AccountConsentFieldsProps) {
  const copy = LEGAL_CHECKBOX_COPY[locale];
  const detailsId = React.useId();
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const termsHref = `/terms?lang=${locale}`;
  const privacyHref = `/privacy?lang=${locale}`;

  return (
    <div className="space-y-3">
      <label className="flex items-start gap-2 text-sm leading-relaxed text-zinc-100">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-400"
          checked={termsPrivacyAge}
          disabled={disabled}
          onChange={(event) => onTermsPrivacyAgeChange(event.target.checked)}
        />
        <span>
          {locale === "es" ? (
            <>
              He leído y acepto los{" "}
              <Link
                href={termsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                {copy.termsLink}
              </Link>{" "}
              y la{" "}
              <Link
                href={privacyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                {copy.privacyLink}
              </Link>
              . Declaro ser mayor de 18 años.
            </>
          ) : (
            <>
              I have read and agree to the{" "}
              <Link
                href={termsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                {copy.termsLink}
              </Link>{" "}
              and the{" "}
              <Link
                href={privacyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                {copy.privacyLink}
              </Link>
              . I confirm that I am at least 18 years old.
            </>
          )}
        </span>
      </label>

      <div className="space-y-2">
        <div className="flex items-start gap-2 text-sm leading-relaxed text-zinc-100">
          <input
            id={`${detailsId}-transfer`}
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-400"
            checked={usTransfer}
            disabled={disabled}
            onChange={(event) => onUsTransferChange(event.target.checked)}
          />
          <div className="min-w-0">
            <label htmlFor={`${detailsId}-transfer`}>{copy.usTransfer}</label>{" "}
            <button
              type="button"
              className="font-medium text-primary underline-offset-2 hover:underline"
              aria-expanded={detailsOpen}
              aria-controls={detailsId}
              onClick={() => setDetailsOpen((open) => !open)}
            >
              {copy.usTransferDetailsToggle}
            </button>
          </div>
        </div>

        {detailsOpen && (
          <div
            id={detailsId}
            className="ml-6 space-y-2 rounded-md border border-border/70 bg-background/50 p-3 text-sm leading-relaxed text-zinc-100"
          >
            <p>{copy.usTransferDetailsIntro}</p>
            <ul className="list-disc space-y-1 pl-4">
              {US_TRANSFER_DETAIL_BULLETS[locale].map((item) => (
                <li key={item.name}>
                  <strong>{item.name}</strong> {item.text}
                </li>
              ))}
            </ul>
            <p>
              {locale === "es" ? (
                <>
                  Podés retirar este consentimiento cuando quieras desde
                  Configuración, eliminando tu cuenta, o escribiendo a
                  gabyresina15+devspeak@gmail.com. Sin estos proveedores no
                  podemos prestarte el servicio. Más detalle en la{" "}
                  <Link
                    href={privacyHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary hover:underline"
                  >
                    {copy.privacyLink}
                  </Link>
                  .
                </>
              ) : (
                <>
                  You can withdraw this consent at any time from Settings, by
                  deleting your account, or by writing to
                  gabyresina15+devspeak@gmail.com. Without these providers we
                  cannot provide the service. More details in the{" "}
                  <Link
                    href={privacyHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary hover:underline"
                  >
                    {copy.privacyLink}
                  </Link>
                  .
                </>
              )}
            </p>
          </div>
        )}
      </div>

      <p className="text-sm text-zinc-200">{copy.trustLine}</p>
    </div>
  );
}

export function accountConsentsComplete(
  termsPrivacyAge: boolean,
  usTransfer: boolean
): boolean {
  return termsPrivacyAge && usTransfer;
}

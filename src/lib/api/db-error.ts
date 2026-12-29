interface PostgrestLikeError {
  message: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

/**
 * Formats a database error for API responses. In development the PostgreSQL
 * SQLSTATE code, details and hint are included to speed up diagnosis
 * (e.g. 42501 = missing GRANT); production only returns the message.
 */
export function formatDbError(prefix: string, error: PostgrestLikeError): string {
  console.error(`[db-error] ${prefix}`, {
    code: error.code,
    message: error.message,
    details: error.details,
    hint: error.hint,
  });

  if (process.env.NODE_ENV === "production") {
    return `${prefix}: ${error.message}`;
  }

  const extras = [
    error.code ? `code=${error.code}` : null,
    error.details ? `details=${error.details}` : null,
    error.hint ? `hint=${error.hint}` : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" | ");

  return extras ? `${prefix}: ${error.message} [${extras}]` : `${prefix}: ${error.message}`;
}

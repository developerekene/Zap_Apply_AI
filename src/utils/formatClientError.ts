export interface FormattedClientError {
  message: string;
  devDetails?: string;
}

const isRawJsonPayload = (text: string): boolean => {
  const trimmed = text.trim();
  return (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    trimmed.includes('"RESOURCE_EXHAUSTED"') ||
    trimmed.includes('aistudio.google.com/billing') ||
    trimmed.includes('prepayment credits')
  );
};

/**
 * Formats API errors so production users only ever see clean, friendly messages,
 * while development mode (`import.meta.env.DEV`) can optionally expose raw diagnostics.
 */
export function formatApiErrorForClient(
  responsePayload: { error?: string; devDetails?: string } | null | undefined,
  fallbackMessage: string,
  caughtError?: unknown
): FormattedClientError {
  const isDev = import.meta.env.DEV;

  const serverFriendly =
    typeof responsePayload?.error === 'string' && responsePayload.error.trim()
      ? responsePayload.error.trim()
      : '';

  const serverDevDetails =
    typeof responsePayload?.devDetails === 'string' && responsePayload.devDetails.trim()
      ? responsePayload.devDetails.trim()
      : '';

  const caughtMessage =
    caughtError instanceof Error
      ? caughtError.message
      : typeof caughtError === 'string'
      ? caughtError
      : '';

  // Never display raw upstream JSON or billing strings as the user-facing message
  let userMessage = serverFriendly || caughtMessage || fallbackMessage;
  let capturedRaw = serverDevDetails;

  if (isRawJsonPayload(userMessage)) {
    if (!capturedRaw) capturedRaw = userMessage;
    userMessage = fallbackMessage;
  }

  return {
    message: userMessage,
    devDetails: isDev && capturedRaw ? capturedRaw : undefined
  };
}

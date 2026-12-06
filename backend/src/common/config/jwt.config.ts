/**
 * Resolves the JWT signing secret.
 *
 * In production the app must never fall back to a known/default secret, so a
 * missing JWT_SECRET is a fatal misconfiguration. In local development we keep
 * a fallback so developers can start the app without extra setup.
 */
const DEV_FALLBACK_SECRET = 'fallback_secret_for_dev';

export function resolveJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();

  if (secret) {
    return secret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET environment variable is required in production. Refusing to start with an insecure fallback secret.',
    );
  }

  return DEV_FALLBACK_SECRET;
}

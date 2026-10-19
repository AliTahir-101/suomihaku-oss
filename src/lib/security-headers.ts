// Per-request nonce: dynamic Next.js pages must never share cached HTML.
export function contentSecurityPolicy(
  nonce: string,
  development: boolean,
  https: boolean,
) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'", // Interactive chart positions and Tailwind inline styles.
    `img-src 'self' data: blob:${development ? " https://tile.openstreetmap.org" : ""}`,
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

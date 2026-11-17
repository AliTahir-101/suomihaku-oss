import { checkedModelFailureDiagnostic } from "./model-diagnostics";

/** Only the route's server-established identity can enable private diagnostics. */
/** A failed model call (rate limit, provider error, network) is reported to
 * users as a friendly "too much traffic" message; there is no silent fallback
 * to another provider. Admins also receive the sanitized diagnostic. */
export function requestErrorFrame(admin:boolean, timeout:boolean, value:unknown) {
  const diagnostic=checkedModelFailureDiagnostic(value);
  const provider=!!diagnostic && ["http","network","body","provider-json","incomplete","reservation"].includes(diagnostic.failure);
  const frame={type:"error" as const,code:timeout?"timeout":provider?"provider":"request"};
  if (!admin) return frame;
  return diagnostic ? {...frame,diagnostic} : frame;
}

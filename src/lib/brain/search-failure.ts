import { checkedModelFailureDiagnostic } from "./model-diagnostics";

/** Only the route's server-established identity can enable private diagnostics. */
export function requestErrorFrame(admin:boolean, timeout:boolean, value:unknown) {
  const frame={type:"error" as const,code:timeout?"timeout":"request"};
  if (!admin) return frame;
  const diagnostic=checkedModelFailureDiagnostic(value);
  return diagnostic ? {...frame,diagnostic} : frame;
}

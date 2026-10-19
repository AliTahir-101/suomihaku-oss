// Per-process load shedding, NOT a distributed quota or spending boundary.
// No per-IP map, retained chat text, queue or growing request history.
export function createRequestGate(maximum = 4) {
  let active = 0;
  return () => {
    if (active >= maximum) return null;
    active++;
    let released = false;
    return () => {
      if (!released) {
        released = true;
        active--;
      }
    };
  };
}

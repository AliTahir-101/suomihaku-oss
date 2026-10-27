// Preserve each query variant's strongest passage instead of comparing cosine
// scores across languages. The page has already passed source selection.
export function balancedPassages(groups: string[][], max = 4, budget = 6500) {
  const out: string[] = [];
  let used = 0;
  for (let rank = 0; rank < Math.min(6, max); rank++) {
    for (const group of groups) {
      const text = group[rank];
      if (!text || out.includes(text) || used + text.length > budget) continue;
      out.push(text);
      used += text.length;
      if (out.length === max) return out;
    }
  }
  return out;
}

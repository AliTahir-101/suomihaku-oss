// Owner-approved first municipal collection: 21 October 2026. Exact hosts only.
// These are publisher route scopes, never templates for user answers.
export const municipalSources = [
  { id: 'helsinki', name: 'City of Helsinki', municipalityCode: '091', ptvOrganizationId: '058ab97e-79b5-48aa-bf57-af7371021c90', hosts: ['www.hel.fi'], root: 'https://www.hel.fi',
    mode: 'adapt', license: 'https://creativecommons.org/licenses/by/4.0/',
    policyUrl: 'https://palvelukeskus.hel.fi/fi/tietoa-helfi-sivustosta',
    seeds: [],
    prefixes: ['/fi/kasvatus-ja-koulutus','/sv/fostran-och-utbildning','/en/childhood-and-education','/fi/asuminen','/sv/boende','/en/housing','/fi/tyo-ja-yrittaminen','/en/business-and-work','/sv/foretag-och-arbete','/fi/maahanmuuttajat','/en/immigrants','/sv/invandrare'],
  },
  { id: 'espoo', name: 'City of Espoo', municipalityCode: '049', ptvOrganizationId: '09a9aec1-53ec-4e36-a0af-a6c659693c1e', hosts: ['www.espoo.fi'], root: 'https://www.espoo.fi',
    mode: 'adapt', license: null,
    policyUrl: 'https://www.espoo.fi/fi/tietoa-espoofi-sivustosta',
    seeds: ['/fi/asuminen-ja-rakentaminen','/fi/kasvatus-ja-opetus','/fi/tyoelama','/sv/boende-och-byggande','/sv/fostran-och-utbildning','/sv/arbetsliv','/en/housing-and-building','/en/childcare-and-education','/en/working-life','/en/hello-espoo-welcome-espoo','/sv/hello-espoo-valkommen-till-esbo','/fi/hello-espoo-tervetuloa-espooseen'],
    prefixes: ['/fi/asuminen-ja-rakentaminen','/fi/kasvatus-ja-opetus','/fi/tyoelama','/sv/boende-och-byggande','/sv/fostran-och-utbildning','/sv/arbetsliv','/en/housing-and-building','/en/childcare-and-education','/en/working-life','/fi/hello-espoo-tervetuloa-espooseen','/en/hello-espoo-welcome-espoo','/sv/hello-espoo-valkommen-till-esbo','/fi/kaupunki-ja-paatoksenteko/yhteystiedot','/en/city-and-decision-making/city-espoos-contact-information-and-feedback-service'],
  },
  { id: 'vantaa', name: 'City of Vantaa', municipalityCode: '092', ptvOrganizationId: '50c1205f-72d6-49c9-b08b-7ff996e4238b', hosts: ['www.vantaa.fi','vantaa.fi'], root: 'https://www.vantaa.fi',
    // HRI's dataset licence does not license the whole municipal website.
    mode: 'quote', license: null,
    policyUrl: 'https://www.vantaa.fi/fi/tietoa-sivustosta',
    seeds: [],
    prefixes: ['/fi/kasvatus-ja-koulutus','/fi/asuminen-ja-rakentaminen','/en/education','/en/housing-and-construction','/sv/fostran-och-utbildning'],
  },
] as const;
export function municipalityForUrl(value: string) {
  const host = new URL(value).hostname;
  return municipalSources.find(s => (s.hosts as readonly string[]).includes(host));
}
export function municipalPageSelection(value: string) {
  const u = new URL(value), source = municipalityForUrl(value);
  if (!source) return null;
  if (source.mode !== 'adapt') return {category:'municipal',outcome:'review',reason:'municipal-reuse-review'};
  const path = decodeURIComponent(u.pathname).replace(/\/$/, '');
  // Exclusion wins over a useful parent section. Unknown pages remain reviewable.
  const excluded = /(?:^|\/)(?:uutiset|nyheter|news|ajankohtaista|aktuellt|current|tapahtumat|evenemang|events|paatokset|beslut|decisions|matkailu|turism|tourism|kaavoitus|stadsplanering|city-planning|hankkeet|projekt|projects|rss|api|admin|user|search|haku|sok)(?:\/|$)/i;
  if (u.search || u.hash || excluded.test(path) || /\.[a-z0-9]{2,5}$/i.test(path)) return {category:'excluded',outcome:'review',reason:'municipal-out-of-scope'};
  if (source.prefixes.some(p => path === p || path.startsWith(p + '/'))) return {category:'guidance',outcome:'collect',reason:'municipal-public-guidance'};
  return {category:'other',outcome:'review',reason:'municipal-page-purpose-review'};
}

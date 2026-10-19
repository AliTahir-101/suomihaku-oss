import {
  officialUrl,
  officialSites,
  secondarySites,
  approvedUrl,
} from "./web-policy";
import { veroUrl } from "./vero-contract";
export function safeSource(url: string) {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && u.hostname === "www.openstreetmap.org" && !u.port && !u.username && !u.password && !u.search && !u.hash && /^\/(?:copyright|(?:node|way|relation)\/[1-9][0-9]*)$/.test(u.pathname)) return true;
    if (u.hostname === "infofinland.fi")
      return (
        u.protocol === "https:" &&
        !u.port &&
        !u.username &&
        !u.password &&
        !u.search &&
        !u.hash &&
        /^\/(?:en|fi|sv|ru)\/moving-to-finland\/(?:moving-to-finland-checklist|nordic-citizens|non-eu-citizens|eu-citizens\/registration-of-an-eu-citizens-right-of-residence)$/.test(
          u.pathname,
        )
      );
    if (Object.hasOwn(secondarySites, u.hostname)) {
      approvedUrl(url);
      return true;
    }
    if (Object.hasOwn(officialSites, u.hostname)) {
      officialUrl(url);
      return true;
    }
    if (["official-search.example.test", "official-search.example.test"].includes(u.hostname)) {
      veroUrl(url);
      return true;
    }
    return (
      u.protocol === "https:" &&
      (["statfin.stat.fi", "en.ilmatieteenlaitos.fi"].includes(u.hostname) ||
        (u.hostname === "www.suomi.fi" &&
          /^\/services\/(?:servicechannels\/)?[a-f0-9-]{36}$/.test(
            u.pathname,
          ) &&
          !u.search &&
          !u.hash)) &&
      !u.port &&
      !u.username &&
      !u.password
    );
  } catch {
    return false;
  }
}

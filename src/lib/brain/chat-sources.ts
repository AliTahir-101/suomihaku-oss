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

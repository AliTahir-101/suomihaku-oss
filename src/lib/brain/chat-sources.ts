import {
  officialUrl,
  allOfficialSites,
  secondarySites,
  approvedUrl,
} from "./web-policy";
export function safeSource(url: string) {
  try {
    const u = new URL(url);
    if (Object.hasOwn(secondarySites, u.hostname)) {
      approvedUrl(url);
      return true;
    }
    if (Object.hasOwn(allOfficialSites(), u.hostname)) {
      officialUrl(url);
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

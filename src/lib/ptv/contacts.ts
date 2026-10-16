import {
  optionalObject,
  localized,
  text,
  safeWebUrl,
} from "./national-contract";
function list(v: unknown): Record<string, unknown>[] {
  return Array.isArray(v) ? v.map(optionalObject) : [];
}
export function channelView(
  rawInput: unknown,
  connectionInput: unknown,
  locale: string,
) {
  const raw = optionalObject(rawInput),
    connection = optionalObject(connectionInput);
  const translated = localized(raw.languageVersions, locale),
    v = translated.value;
  // Preserve association-specific instructions separately. Do not combine conflicting contacts.
  const cv = localized(connection.languageVersions, locale).value;
  const overridePhones = list(cv.contactPhoneNumbers);
  const phones = overridePhones.length
    ? overridePhones
    : [
        ...list(v.phoneNumbers),
        ...list(v.contactPhoneNumbers),
        ...list(v.supportPhoneNumbers),
      ];
  const overrideLinks = list(cv.contactWebPages);
  const links = overrideLinks.length
    ? overrideLinks
    : [optionalObject(v.webAddress), ...list(v.contactWebPages)];
  const connectionAddresses = list(
    optionalObject(connection.contactAddresses).streetAddresses,
  );
  const addresses = connectionAddresses.length
    ? connectionAddresses
    : list(optionalObject(raw.location).streetAddresses);
  return {
    name: text(v.name),
    language: translated.language,
    type: text(raw.serviceChannelType),
    summary: text(v.summary),
    description: text(v.description),
    instructions: text(cv.description),
    charge: text(connection.chargeType),
    chargeInformation: text(cv.chargeTypeAdditionalInformation),
    languages: Array.isArray(raw.serviceLanguages)
      ? raw.serviceLanguages.filter((v): v is string => typeof v === "string")
      : [],
    phones: phones
      .filter((p) => text(p.number))
      .map((p) => ({
        number: text(p.number).startsWith("+")
          ? text(p.number)
          : [text(p.dialCode), text(p.number)].filter(Boolean).join(" "),
        charge: text(p.chargeDescription) || text(p.chargeType),
      }))
      .filter((p) => p.number),
    links: links
      .map((p) => ({ url: safeWebUrl(p.url), name: text(p.name) }))
      .filter((p): p is { url: string; name: string } => p.url !== null),
    addressLabel: connectionAddresses.length
      ? "Service contact address"
      : "Visit address",
    addresses: addresses
      .map((a) => {
        const names = optionalObject(a.streetName);
        return [
          text(names[locale]) || text(names.fi) || text(names.sv),
          text(a.addressDetail),
          text(a.postalCode),
        ]
          .filter(Boolean)
          .join(" ");
      })
      .filter(Boolean),
  };
}

export type ChannelView = ReturnType<typeof channelView>;

/** Only dial unambiguous published numbers; preserve uncertain formats as text. */
export function phoneHref(number: string): string | null {
  const value = number.trim();
  if (
    !/^\+?[0-9 ().-]+$/.test(value) ||
    (value.startsWith("+") && value.includes("(0)"))
  )
    return null;
  const normalized = value.replace(/[ ().-]/g, "");
  return /^\+?\d{3,15}$/.test(normalized) ? "tel:" + normalized : null;
}

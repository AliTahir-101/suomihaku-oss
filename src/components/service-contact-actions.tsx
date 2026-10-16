import { phoneHref, type ChannelView } from "@/lib/ptv/contacts";

export function ServiceContactActions({
  info,
  tr,
}: {
  info: ChannelView;
  tr: (key: string) => string;
}) {
  const phone = info.phones.find((p) => phoneHref(p.number));
  const link = info.links[0];
  return (
    <div className="service-contact-actions">
      {link && (
        <a href={link.url} rel="noreferrer">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M14 3h7v7m0-7L10 14M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6" />
          </svg>
          {link.name || tr("Open provider website")}
        </a>
      )}
      {phone && (
        <span className="service-call-action">
          <a href={phoneHref(phone.number)!}>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M7 3H3c-1 9 9 19 18 18v-4l-5-2-2 2c-3-1-6-4-7-7l2-2-2-5Z" />
            </svg>
            {tr("Call")} {phone.number}
          </a>
          {phone.charge && <small>{phone.charge}</small>}
        </span>
      )}
      {!link && !phone && info.addresses[0] && (
        <p className="chart-description">
          {tr(info.addressLabel)}: {info.addresses[0]}
        </p>
      )}
      {!info.links.length && !info.phones.length && !info.addresses.length && (
        <p className="chart-description">
          {tr(
            "No direct phone, address or website is available in this snapshot. Check the service on Suomi.fi.",
          )}
        </p>
      )}
    </div>
  );
}

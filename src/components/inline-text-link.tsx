import Link from "next/link";

/** Preserve the translated sentence and link only its exact anchor phrase. */
export function InlineTextLink({
  text,
  anchor,
  href,
}: {
  text: string;
  anchor: string;
  href: string;
}) {
  const start = anchor ? text.indexOf(anchor) : -1;
  if (start < 0) return text;
  return (
    <>
      {text.slice(0, start)}
      <Link href={href}>{anchor}</Link>
      {text.slice(start + anchor.length)}
    </>
  );
}

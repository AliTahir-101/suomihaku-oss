import { brandGeometry } from "@/lib/brand";
export function BrandIcon() {
  return (
    <svg
      className="brand-network"
      viewBox="0 0 100 96"
      width="34"
      height="34"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: brandGeometry }}
    />
  );
}

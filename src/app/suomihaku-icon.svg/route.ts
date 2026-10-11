import { brandGeometry } from "@/lib/brand";
export const dynamic = "force-static";
export function GET() {
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 96"><style>:root{color:#142e3d;--network-edge:#456e6a}@media(prefers-color-scheme:dark){:root{color:#f8f8f5;--network-edge:#a4ced6}}</style>${brandGeometry}</svg>`,
    {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}

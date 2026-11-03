import { NextRequest } from "next/server";
import { GET, POST } from "../../src/app/api/auth/[...nextauth]/route";
export { captured } from "./privacy-auth-db";
export { magicLinkTemplate } from "../../src/lib/email-template";
export function handleRequest(
  url: string,
  init: NonNullable<ConstructorParameters<typeof NextRequest>[1]> = {},
) {
  const request = new NextRequest(url, init);
  return init.method === "POST" ? POST(request) : GET(request);
}

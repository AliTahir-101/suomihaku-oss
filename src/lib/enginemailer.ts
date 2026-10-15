import { boundedBody } from "./auth-policy";
export async function deliverEmail(
  input: {
    key: string;
    sender: string;
    to: string;
    subject: string;
    html: string;
    campaign?: "Suomihaku sign-in" | "Suomihaku data alerts";
  },
  fetcher: typeof fetch = fetch,
) {
  if (!input.key || input.sender !== "noreply@suomihaku.fi")
    throw new Error("Email delivery not configured");
  const response = await fetcher(
    "https://api.enginemailer.com/RESTAPI/V2/Submission/SendEmail",
    {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json", APIKey: input.key },
      body: JSON.stringify({
        SenderEmail: input.sender,
        SenderName: "Suomihaku",
        ToEmail: input.to,
        Subject: input.subject,
        CampaignName: input.campaign ?? "Suomihaku sign-in",
        SubmittedContent: input.html,
      }),
    },
  );
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Email delivery failed");
  }
  const result: unknown = JSON.parse(await boundedBody(response, 65536));
  if (
    !result ||
    typeof result !== "object" ||
    !("Result" in result) ||
    !result.Result ||
    typeof result.Result !== "object" ||
    !("StatusCode" in result.Result) ||
    String(result.Result.StatusCode) !== "200"
  )
    throw new Error("Email delivery rejected");
}

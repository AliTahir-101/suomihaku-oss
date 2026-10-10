function escape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function magicLinkTemplate(link: string) {
  const url = new URL(link);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new Error("Invalid email link");
  const safe = escape(link);
  const subject = "Your secure sign-in link to Suomihaku";
  const text =
    "Welcome to Suomihaku.\n\nContinue securely to your account:\n" +
    link +
    "\n\nThis link works once and expires in 15 minutes. Never share it. If you did not request this email, you can safely ignore it.\n\nSuomihaku - Independent guidance for life in Finland.\nThis is an automated sign-in email, not a subscription or promotion.";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${subject}</title>
<style>@media(prefers-color-scheme:dark){.canvas{background:#101f27!important}.card{background:#1a2d37!important;color:#f5f3ec!important}.muted{color:#c0ced2!important}.rule{border-color:#39515d!important}.fallback{color:#9ed9dd!important}}</style></head>
<body class="canvas" style="margin:0;padding:32px 16px;background:#f5f3ed;font-family:Arial,Helvetica,sans-serif;color:#173540">
<div style="display:none;max-height:0;overflow:hidden">Your private link is ready. Valid for 15 minutes.</div>
<table role="presentation" style="width:100%;border-collapse:collapse"><tr><td align="center">
<table role="presentation" class="card" style="width:100%;max-width:560px;background:#fffdf8;border:1px solid #d8e0dc;border-radius:16px"><tr><td style="padding:36px">
<div style="font-size:25px;font-weight:bold;letter-spacing:-1px"><span style="display:inline-block;background:#173540;color:#fffdf8;border-radius:9px;padding:5px 10px;font-family:Georgia,serif">s.</span> suomihaku<span style="color:#2d7277">.</span></div>
<p class="muted" style="margin-top:32px;font-size:12px;letter-spacing:2px;color:#49626a">YOUR BUSINESS, CONNECTED</p>
<h1 style="font-family:Georgia,serif;font-size:32px;line-height:1.2;font-weight:normal;margin:12px 0 20px">A warm welcome.</h1>
<p style="font-size:16px;line-height:1.7">Use your secure link to sign in to Suomihaku. If this is your first visit, confirming your email will create your account.</p>
<p style="margin:28px 0"><a href="${safe}" style="display:inline-block;background:#173540;color:#fffdf8;padding:16px 26px;border-radius:8px;text-decoration:none;font-size:16px;font-weight:bold">Continue to Suomihaku</a></p>
<p style="font-size:14px;line-height:1.7"><strong>Valid for 15 minutes. Works once.</strong><br>For your security, please do not share this link.</p>
<p class="muted" style="font-size:13px;line-height:1.6;color:#49626a">Button not working? Copy this entire link into your browser:</p>
<p style="font-size:12px;line-height:1.6;word-break:break-all"><a class="fallback" href="${safe}" style="color:#28676d">${safe}</a></p>
<p class="muted rule" style="border-top:1px solid #d8e0dc;padding-top:24px;margin-top:28px;font-size:13px;line-height:1.7;color:#49626a">Did not request this? You can safely ignore this email. Your account will not be accessed unless the link is confirmed.</p>
<p class="muted" style="font-size:12px;line-height:1.7;color:#49626a">Independent guidance for life in Finland.<br>This is an automated sign-in email, not a subscription or promotion.<br>Suomihaku &middot; noreply@suomihaku.fi</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
}

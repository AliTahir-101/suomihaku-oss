import { adaptationCopy } from "./web-narration";

/** Move only our exact generated licence footers; never remove ordinary answer prose. */
export function answerPresentation(markdown: string) {
  const footers = [
    "[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)",
    ...Object.values(adaptationCopy).map(text => `${text} [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).`),
  ];
  let body = markdown.trimEnd();
  const attribution: string[] = [];
  for (let i = 0; i < 2; i++) {
    const footer = footers.find(value => body.endsWith("\n\n" + value));
    if (!footer) break;
    attribution.unshift(footer);
    body = body.slice(0, -footer.length).trimEnd();
  }
  return { body, attribution: attribution.join("\n\n") };
}

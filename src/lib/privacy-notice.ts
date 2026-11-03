// English notice strings use the shared message dictionaries.
export const aiInteractionNotice =
  "You are interacting with an AI system when you use this chat assistant.";

export const privacySections = [
  {
    title: "Data, purposes and legal bases",
    paragraphs: [
      "When chat is enabled, we process your questions, recent messages, a short conversation summary and answers to answer you and screen for misuse. Our legal basis is our legitimate interest in providing the assistant you asked to use and keeping it safe (GDPR Art. 6(1)(f)). Saving chats on your device requires your opt-in consent (GDPR Art. 6(1)(a)). Switching saving off deletes saved chats for the current account and language from this browser.",
      "We process technical request data, including IP addresses, to deliver the website, protect it against abuse and fix errors, on the basis of our legitimate interests (GDPR Art. 6(1)(f)). Hosting logs contain request IDs, timings, errors and security outcomes and are kept for up to 7 days.",
      "If you ask for weather near you and allow location access in your browser, we use your coordinates and location accuracy to fetch the forecast and identify warnings for your area. Our legal basis is our legitimate interest in providing the forecast you asked for (GDPR Art. 6(1)(f)). Your precise coordinates are not stored. Forecasts are fetched and cached for an area rounded to 0.02 degrees. You can stop location access at any time in your browser's location settings.",
    ],
  },
  {
    title: "Personal data from public sources",
    paragraphs: [
      "Public service records from the Suomi.fi Service Data Repository (PTV) and official web pages can contain names and work contact details of public service staff. We use information published by the organisations themselves to show service contacts and support answers. Our legal basis is our legitimate interest, shared by the public, in accurate and up-to-date public service contact information (GDPR Art. 6(1)(f)). Published contacts and source excerpts can be seen by visitors and chat users. Directory contacts are updated or removed when source changes are processed.",
      "We do not contact individually the people whose work contact details appear in public service records or official pages. Doing so would require disproportionate effort (GDPR Art. 14(5)(b)). The data covers a very large number of public service staff across Finland, we often hold no contact details beyond what their organisation published, and the data is used only for its published purpose. This notice is published instead.",
    ],
  },
  {
    title: "Recipients and international transfers",
    paragraphs: [
      "Our processors are Cloudflare (hosting, network, logs and Workers AI embeddings), a US company; Neon (database in Frankfurt, EU, with possible US support access); OpenAI (AI answers through its global API endpoint), in the US; and TypeSafe AI, Inc. (chat security screening through Neon AI Gateway), in the US. Chat content and context are sent to the AI providers for answering and screening.",
      "Some providers process data in the United States. Where the provider is certified under the EU-U.S. Data Privacy Framework (Cloudflare, Neon/Databricks), the transfer relies on the Commission's adequacy decision. Otherwise (OpenAI, TypeSafe AI) it relies on the EU Standard Contractual Clauses in the provider's data processing terms. You can ask us for a copy of these safeguards at info@nextgenfolks.com.",
    ],
  },
  {
    title: "Retention",
    paragraphs: [
      "Hosting logs are kept for up to 7 days. Our AI provider may keep requests for up to 30 days for abuse monitoring, or longer where required by law or necessary to prevent harm.",
      "Without device saving, chats remain in page memory until reload or closing. Saved chats are limited to five conversations with the latest 20 messages each. They expire after 30 days without use and are removed when chat storage is next read or updated. Turning saving off removes saved chats for the current account and language from this browser.",
      "Precise weather coordinates are not stored. Public service contact data is kept in the directory while the source publishes it and is updated or removed during source refreshes. Older source copies can remain in stored versions until separately removed.",
      "Database backups are kept only for the database provider's restore period, after which deleted data disappears from them.",
    ],
  },
  {
    title: "Your rights",
    paragraphs: [
      "You may request access, rectification, erasure or restriction of your personal data. Where applicable, you may object to processing and receive your data in a portable format. Contact the controller using the email above.",
      "Where processing relies on consent, you may withdraw it at any time without affecting the lawfulness of earlier processing. You can turn off chat saving in the chat controls.",
    ],
  },
  {
    title: "Required data and automated decisions",
    paragraphs: [
      "You are not required by law or contract to give us any personal data. Chat needs a question to provide an answer. Device saving and location access are optional. Without them, chats are not saved on your device and weather must be selected by place. Public statistics and service browsing do not require sign-in.",
      "We do not make solely automated decisions about you that have legal or similarly significant effects.",
    ],
  },
  {
    title: "Cookies and browser storage",
    paragraphs: [
      "If you choose a theme, your browser remembers it so the site shows it next time. This is a feature you ask for, so we do not show a consent banner. You can remove it by clearing this site's data in your browser settings. Saved chats are stored on your device only if you switch saving on.",
    ],
  },
] as const;

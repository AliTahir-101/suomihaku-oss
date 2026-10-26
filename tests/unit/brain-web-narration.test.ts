import test from "node:test";
import assert from "node:assert/strict";
import { serviceContext, serviceTask } from "../../src/lib/brain/web-service";
import { checkedWebPlan } from "../../src/lib/brain/web-plan";
import {
  checkedNarration,
  obviousLanguageMismatch,
  translationEntityIssue,
  renderNarration,
  canNarrate,
} from "../../src/lib/brain/web-narration";
import { webAnswer } from "../../src/lib/brain/web-answer";
const evidence = [
  {
    url: "https://www.kela.fi/kela-card",
    title: "Kela card",
    quote:
      "You can apply for a Kela card online in OmaKela or use a paper form.",
    retrievedAt: "2026-10-17T10:00:00Z",
    sourceUpdatedAt: null,
  },
];
void test("service identity across languages and follow-ups", () => {
  const cases = [
    [
      "How do I get a Kela card?",
      "Miten saan Kela-kortin?",
      "Hur får jag ett FPA-kort?",
      "Как получить карту Kela?",
    ],
    [
      "Where can I get a tax card?",
      "Miten saan verokortin?",
      "Hur får jag ett skattekort?",
      "Как получить налоговую карту?",
    ],
    [
      "How do I renew my passport?",
      "Miten uusin passin?",
      "Hur förnyar jag passet?",
      "Как продлить паспорт?",
    ],
    [
      "How do I get a residence permit?",
      "Miten haen oleskelulupaa?",
      "Hur söker jag uppehållstillstånd?",
      "Как получить вид на жительство?",
    ],
  ];
  const follow = [
    "Can I apply online?",
    "Voinko hakea sitä verkossa?",
    "Kan jag ansöka om det på nätet?",
    "Можно подать заявление онлайн?",
  ];
  for (const row of cases)
    for (let i = 0; i < 4; i++) {
      const messages = [{ role: "user" as const, content: row[i] }];
      const service = serviceContext(messages);
      assert.ok(service, row[i]);
      assert.equal(
        serviceContext([...messages, { role: "user", content: follow[i] }])?.id,
        service.id,
      );
      const plan = checkedWebPlan(
        {
          route: "web",
          query: "wrong service application",
          terms: ["wrong", "service"],
          action: true,
          statisticsQuestion: "",
        },
        messages,
      );
      assert.ok(plan.query.startsWith(service.name));
    }
  assert.equal(
    serviceContext([
      { role: "user", content: "Kela card?" },
      { role: "user", content: "How do I get a tax card?" },
    ])?.id,
    "tax-card",
  );
  assert.equal(
    serviceContext([
      { role: "user", content: "Kela card?" },
      { role: "user", content: "Population of Oulu?" },
      { role: "user", content: "And last year?" },
    ]),
    undefined,
  );
});
void test("claims need exact support, valid citation, reviewed policy and no invented numbers", () => {
  const claim = {
    text: "Apply online in OmaKela or use a paper form.",
    source: 1,
    support: evidence[0].quote,
  };
  assert.ok(
    checkedNarration(
      { coverage: "complete", claims: [claim] },
      evidence,
      "Kela card",
    ),
  );
  for (const change of [
    { source: 2 },
    { support: "Invented supporting sentence." },
    { text: "Pay 50 euros." },
    { text: "Get a tax card." },
    { text: "Visit https://evil.example" },
  ])
    assert.throws(() =>
      checkedNarration(
        { coverage: "complete", claims: [{ ...claim, ...change }] },
        evidence,
        "Kela card",
      ),
    );
  assert.equal(canNarrate("https://migri.fi/en/residence-permit"), true);
  assert.equal(canNarrate("https://dvv.fi/en/individuals"), false);
});
void test("four language rendering retains dates in sources and paragraph citations", () => {
  for (const language of ["en", "fi", "sv", "ru"] as const) {
    const draft = checkedNarration(
      {
        coverage: "partial",
        claims: [{ text: "OmaKela", source: 1, support: evidence[0].quote }],
      },
      evidence,
    );
    const result = renderNarration(
      draft,
      evidence,
      language,
      webAnswer(evidence, language),
    );
    assert.match(result.markdown, /source-1/);
    assert.equal(result.sources[0].retrievedAt, evidence[0].retrievedAt);
    assert.ok(!result.markdown.includes("2026-10-17"));
  }
});

void test("unlisted new service does not inherit the previous card", () => {
  for (const content of [
    "Can I get housing allowance?",
    "Voinko saada asumistukea?",
    "Kan jag få bostadsbidrag?",
    "Можно получить пособие на жильё?",
  ])
    assert.equal(
      serviceContext([
        { role: "user", content: "Kela card?" },
        { role: "user", content },
      ]),
      undefined,
    );
});

void test("task-focused passages answer sending and fee follow-ups, not generic application", async () => {
  const { relevantExcerpt } = await import("../../src/lib/brain/web-search");
  const base = {
    route: "web" as const,
    service: "Kela card",
    terms: ["Kela", "card"],
    action: true,
    statisticsQuestion: "",
  };
  const html =
    "<main><p>You can apply for a Kela card online.</p><p>Send the completed application form to Kela by post.</p><p>No fee is charged for renewal of the Kela card.</p></main>";
  assert.match(
    relevantExcerpt(html, { ...base, query: "Kela card send application" })!,
    /^Send/,
  );
  assert.match(
    relevantExcerpt(html, { ...base, query: "Kela card fees" })!,
    /^No fee/,
  );
});

void test("support tolerates typography but not changed meaning", () => {
  const quote = "Kela’s forms are also available in English.";
  const rows = [{ ...evidence[0], quote, passages: [quote] }];
  const draft = (support: string) => ({
    coverage: "partial",
    claims: [{ text: "Forms are available in English.", source: 1, support }],
  });
  assert.ok(
    checkedNarration(
      draft("Kela's forms are also available in English."),
      rows,
    ),
  );
  assert.throws(() =>
    checkedNarration(
      draft("Kela's forms are only available in English."),
      rows,
    ),
  );
});

void test("follow-up questions require source support and partial coverage in every language", () => {
  for (const [language, text] of [
    ["en", "Can you use the online service?"],
    ["fi", "Voitko käyttää verkkopalvelua?"],
    ["sv", "Kan du använda e-tjänsten?"],
    ["ru", "Можете ли вы использовать электронный сервис?"],
  ] as const) {
    const claim = {
      text: "Online or paper application.",
      source: 1,
      support: evidence[0].quote,
    };
    const draft = {
      coverage: "partial",
      claims: [claim],
      followUp: { ...claim, text },
    };
    const checked = checkedNarration(draft, evidence);
    assert.ok(
      renderNarration(
        checked,
        evidence,
        language,
        webAnswer(evidence, language),
      ).markdown.includes(text),
    );
    assert.throws(() =>
      checkedNarration({ ...draft, coverage: "complete" }, evidence),
    );
    assert.throws(() =>
      checkedNarration(
        {
          ...draft,
          followUp: {
            ...claim,
            text,
            support: "Invented qualification with no supporting evidence",
          },
        },
        evidence,
      ),
    );
    assert.throws(() =>
      checkedNarration(
        { ...draft, followUp: { ...claim, text, source: 99 } },
        evidence,
      ),
    );
  }
});

void test("support allows quotation wrappers without accepting altered meaning", () => {
  const claim = {
    text: "Apply online or on paper.",
    source: 1,
    support: '"' + evidence[0].quote + '"',
  };
  assert.doesNotThrow(() =>
    checkedNarration({ coverage: "complete", claims: [claim] }, evidence),
  );
  assert.throws(() =>
    checkedNarration(
      {
        coverage: "complete",
        claims: [{ ...claim, support: '"You are guaranteed approval."' }],
      },
      evidence,
    ),
  );
});

void test("numeric evidence preserves locale formatting without substring or decimal matches", () => {
  const quote =
    "The published threshold is 9,423.09 euros and the duration is 1.5 months.";
  const rows = [{ ...evidence[0], quote }];
  const draft = (text: string) => ({
    coverage: "complete",
    claims: [{ text, source: 1, support: quote }],
  });
  assert.doesNotThrow(() =>
    checkedNarration(draft("Raja on 9 423,09 euroa."), rows),
  );
  assert.throws(() =>
    checkedNarration(draft("The duration is 15 months."), rows),
  );
  assert.throws(() =>
    checkedNarration(draft("The threshold is 423.09 euros."), rows),
  );
});

void test("obvious untranslated English cannot pass as Finnish, Swedish or Russian", () => {
  const english =
    "You can apply using the online service. If you cannot use it, submit your application by post.";
  for (const language of ["fi", "sv", "ru"] as const)
    assert.equal(obviousLanguageMismatch(english, language), true);
  for (const [language, text] of [
    ["fi", "Voit hakea korttia verkossa tai lähettää hakemuksen postitse."],
    ["sv", "Du kan ansöka om kortet på nätet eller skicka ansökan per post."],
    ["ru", "Вы можете подать заявление онлайн или отправить его по почте."],
  ] as const)
    assert.equal(obviousLanguageMismatch(text, language), false);
});
void test("saved retrieval retains original question and validated Finnish translation", () => {
  const base = {
    route: "web",
    query: "Kela card application",
    terms: ["Kela", "card"],
    action: true,
    statisticsQuestion: "",
    finnishQuery: "Miten haen Kela-korttia",
  };
  const p = checkedWebPlan(base, [
    { role: "user", content: "Hur skaffar jag ett FPA-kort?" },
  ]);
  assert.equal(p.originalQuery, "Hur skaffar jag ett FPA-kort?");
  assert.equal(p.finnishQuery, base.finnishQuery);
  assert.throws(() =>
    checkedWebPlan({ ...base, finnishQuery: "https://evil.example" }),
  );
  assert.throws(() =>
    checkedWebPlan({ ...base, originalQuery: "model injected override" }),
  );
});

void test("clear card follow-ups retain identity, explicit topic changes do not", () => {
  for (const [start, follow, third] of [
    [
      "How do I get a Kela card?",
      "What if I cannot use the online service?",
      "Do I have to show the card at a pharmacy?",
    ],
    [
      "Miten saan Kela-kortin?",
      "Entä jos en voi käyttää verkkopalvelua?",
      "Pitääkö kortti näyttää apteekissa?",
    ],
    [
      "Hur får jag ett FPA-kort?",
      "Och om jag inte kan använda e-tjänsten?",
      "Behöver jag visa kortet på apoteket?",
    ],
    [
      "Как получить карту Kela?",
      "А если я не могу воспользоваться онлайн-сервисом?",
      "Нужно ли показывать карту в аптеке?",
    ],
  ]) {
    const history = [start, follow, third].map((content) => ({
      role: "user" as const,
      content,
    }));
    assert.equal(serviceContext(history)?.id, "kela-card");
    assert.equal(
      serviceContext([
        ...history,
        { role: "user", content: "How do I get a tax card?" },
      ])?.id,
      "tax-card",
    );
    assert.equal(
      serviceContext([
        ...history,
        { role: "user", content: "Tell me about housing allowance" },
      ]),
      undefined,
    );
  }
});

void test("Finnish can is not mistaken for cannot inside a word", () => {
  assert.equal(
    serviceTask("Miten voin saada Kela-kortin?"),
    "application instructions",
  );
  assert.equal(
    serviceTask("Entä jos en voi käyttää verkkopalvelua?"),
    "alternatives when unable to use online service",
  );
});

void test("translation preserves interface language names instead of substituting a country", () => {
  assert.ok(
    translationEntityIssue(
      "Available in Finnish and Swedish.",
      "Saatavilla suomeksi ja turkkilaiseksi.",
      "fi",
    ),
  );
  assert.equal(
    translationEntityIssue(
      "Available in Finnish and Swedish.",
      "Saatavilla suomeksi ja ruotsiksi.",
      "fi",
    ),
    undefined,
  );
  assert.equal(
    translationEntityIssue(
      "Available in Finnish and Swedish.",
      "Tillgänglig på finska och svenska.",
      "sv",
    ),
    undefined,
  );
  assert.equal(
    translationEntityIssue(
      "Available in Finnish and Swedish.",
      "Доступно на финском и шведском языках.",
      "ru",
    ),
    undefined,
  );
});

void test("old agency cannot hijack new topics in any supported language", () => {
  for (const question of [
    "How do I learn Finnish?",
    "Miten opin suomea?",
    "Hur lär jag mig finska?",
    "Как выучить финский?",
  ]) {
    const plan = checkedWebPlan(
      {
        route: "web",
        query: "learn Finnish courses",
        terms: ["Finnish", "courses"],
        action: true,
        statisticsQuestion: "",
        authority: "any",
        finnishQuery: "suomen kielen kurssit",
      },
      [
        { role: "user", content: "How do I apply for a Kela card?" },
        { role: "assistant", content: "Previous answer about Kela." },
        { role: "user", content: question },
      ],
    );
    assert.equal(plan.authority, "any");
    assert.equal(plan.service, undefined);
  }
});
void test("translated retrieval cannot silently substitute another service", () => {
  const raw = {
    route: "web",
    query: "Kela card application",
    terms: ["Kela", "card"],
    action: true,
    statisticsQuestion: "",
    authority: "kela",
    finnishQuery: "verokortin hakeminen",
  };
  assert.throws(
    () =>
      checkedWebPlan(raw, [
        { role: "user", content: "How do I get a Kela card?" },
      ]),
    /WEB_PLAN_TRANSLATION/,
  );
  assert.equal(
    checkedWebPlan({ ...raw, finnishQuery: "Kela-kortin hakeminen" }, [
      { role: "user", content: "How do I get a Kela card?" },
    ]).service,
    "Kela card",
  );
});

void test("unsupported model agency labels do not constrain unrelated searches", () => {
  const p = checkedWebPlan(
    {
      route: "web",
      query: "learn Finnish courses",
      terms: ["Finnish", "courses"],
      action: true,
      statisticsQuestion: "",
      authority: "dvv",
    },
    [{ role: "user", content: "How can I learn Finnish?" }],
  );
  assert.equal(p.authority, "any");
});

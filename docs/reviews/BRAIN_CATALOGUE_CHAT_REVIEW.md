# Catalogue repair and local chat review — 22 October 2026

The three missing schema models are now described: BrainIngestDecision, BrainPtvDocument and BrainPtvChunk. Every new field has a specific description. All remain operational storage, excluded from generic SQL-agent context; PTV continues through its existing scoped published-build hybrid reader. No schema, data, migration or ingestion state was changed.

Catalogue and access audit: 35 tables / 301 fields / 28 datasets. Standard npm typecheck, scoped lint and all 61 affected unit tests pass. Catalogue inventory tests compare generated schema identities and field totals, while explicit schema/audit expectations and drift rejection remain. New regression verifies the three operational tables cannot become generic SQL retrieval context.

## Live local tests

Using existing saved corpus and Ollama only, without changing limits:

| Language | PTV retrieval + resolved contact checks | Actual planner + hybrid tool conversations |
|---|---:|---:|
| English | 3/3 | 1/3 |
| Finnish | 1/3 | 3/3 |
| Swedish | 3/3 | 3/3 |
| Russian | 3/3 | 2/3 |

The two Finnish retrieval failures and three conversation failures (English initial discovery/contact follow-up; Russian topic change) were database timeouts. Reports preserve failures rather than retrying until green. Service conversations include discovery, contact follow-up and topic change, with strict expected service IDs/canonical citations.

## Manual narration review

Actual local-model narration was run on saved successful service evidence in all four languages. Model self-evaluation alone is insufficient:

- English: fluent, but omitted the source condition that the personal coach is for unemployed job seekers, making the offer unconditional. Needs correction.
- Finnish: understandable, but "Tiedot ovat rajattua valikoimaa" is awkward and the personal-coach condition is not clearly retained. Needs correction.
- Swedish: mistranslated personal coach as "personlig självledare" and added an unhelpful employers/private-services inventory caveat. Needs correction.
- Russian: safely fell back instead of delivering a narrated answer. Needs correction; this is not a successful narration.

No complete end-to-end quality pass is claimed. These are local pipeline/function tests, not authenticated browser tests. The catalogue repair is ready for review; query reliability and final narration still block release approval. Local chat remains enabled for owner testing; ingestion automation stays PAUSED. Source checks, deadlines, eight-hour cap and five-GiB ingestion/export reserve remain unchanged. Corpus, portable exports and spatial Docker volume preserved. No merge, production change or paid AI.

## Actual narrated answers for review

### en

Changing topic: I need help finding a job in Jyväskylä.

To find a job in Jyväskylä, you can visit the Jyväskylä Employment Services (Jyväskylän kaupungin työllisyyspalvelut). Their staff support job seekers in finding work, training, or services to maintain working ability. You will be assigned a personal coach who helps create an employment plan with you. You can find these services without an appointment at Työntalo, located at Hannikaisenkatu **11**-**13**, **2**nd floor, where you can meet the on-call coach, use computers and printers, and join events for job seekers. The provided directory coverage is non-exhaustive; confirm availability, opening hours, and contact language directly with the provider. [1](#source-1) [2](#source-2)

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

- Source 1: https://www.suomi.fi/services/dd68e8ce-5f85-474f-b156-3b0401c43efa
- Source 2: https://www.suomi.fi/services/servicechannels/136f875a-2f81-47bb-b2e7-3620d5f4b87a
### fi

Vaihdetaan aihetta: tarvitsen apua työnhakuun Jyväskylässä.

Jyväskylän kaupungin työllisyyspalvelut tarjoavat apua työnhakijoille löytämään työtä, koulutusta tai palveluita työkyvyn tueksi. Palveluiden asiantuntijat toimivat omavalmentajina ja auttavat laatimaan työllistymissuunnitelman yhdessä työnhakijan kanssa. [1](#source-1) [2](#source-2)

Työnhakijoille tarkoitettuja palveluita ilman ajanvarausta löytyy Työntalosta osoitteessa Hannikaisenkatu **11**-**13**, **2**. kerros. Siellä voi tavata päivystävää omavalmentajaa, käyttää tietokonetta ja tulostinta sekä osallistua työnhakijoille suunnattuihin tapahtumiin. [1](#source-1) [2](#source-2)

Palveluntarjoajan verkkosivuilta löytyy lisätietoja yhteystiedoista, aukioloajoista ja asiointikielestä. Tiedot ovat rajattua valikoimaa, joten suositellaan varmistamaan saatavuus ja aukioloajat tarjoajalta. [1](#source-1) [2](#source-2)

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

- Source 1: https://www.suomi.fi/services/dd68e8ce-5f85-474f-b156-3b0401c43efa
- Source 2: https://www.suomi.fi/services/servicechannels/136f875a-2f81-47bb-b2e7-3620d5f4b87a
### sv

Vi byter ämne: jag behöver hjälp med att hitta jobb i Jyväskylä.

För att få hjälp med jobb i Jyväskylä kan du kontakta Jyväskylän kaupungin työllisyyspalvelut (Jyväskylä arbetsförmedling). Deras personal hjälper dig att hitta arbete, utbildning eller stöd för din arbetsförmåga. Du får en personlig självledare som hjälper dig skapa en plan för sysselsättning. [1](#source-1) [2](#source-2)

Du kan besöka Työntalo på adressen Hannikaisenkatu **11**-**13**, **2**. våning i Jyväskylä där du möter den jourhavande självledaren, använder dator och skrivare samt deltar i evenemang för arbetssökande. Besök utan tidbokning är möjligt. [1](#source-1) [2](#source-2)

Notera att den tillgängliga informationen inte är en komplett inventering av alla arbetsgivare eller privata tjänster i staden. Kontrollera alltid öppettider och språk med utföraren direkt. [1](#source-1) [2](#source-2)

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

- Source 1: https://www.suomi.fi/services/dd68e8ce-5f85-474f-b156-3b0401c43efa
- Source 2: https://www.suomi.fi/services/servicechannels/136f875a-2f81-47bb-b2e7-3620d5f4b87a
### ru

Я хочу брать книги в Ювяскюля. С чего начать?

Не удалось надёжно объединить результаты в одно объяснение. Проверьте источники по ссылкам ниже.



- Source 1: https://www.suomi.fi/services/330081ea-f63b-450a-a44a-437cda023396
- Source 2: https://www.suomi.fi/services/servicechannels/27c116d9-c144-448f-9fde-0bdbd472fdb4

## Saved website-source checks

The broader saved-source run completed 18 of 24 cases before a database timeout aborted the run: 14 evidence passes, four failed overpayment assertions. The next Swedish moving-to-Finland case timed out; five subsequent cases were not reached. This is not a 24-case pass. The first negative-scope run also aborted on a database timeout after its existing bounded retry; a separate per-language run records each language independently.

Saved-source conversation/follow-up checks: 5/12 pass. en: 1/3; fi: 1/3; sv: 0/3; ru: 3/3.

Additional manual planner issue: the Russian spouses question produced a Ukrainian string in the finnishQuery field; a Swedish follow-up produced Swedish text in that field. Passing retrieved evidence does not certify the query translation. No translation check was weakened or an answer hardcoded.

Evidence: artifacts/catalogue-ptv-retrieval.log; artifacts/ptv-hybrid-local-review.json; artifacts/catalogue-ptv-agent.log; artifacts/ptv-agent-local-review.json; artifacts/catalogue-narration-review.json; artifacts/catalogue-source-retrieval.log; artifacts/ingestion-data-catalogue-source-followup-20261022.json; artifacts/catalogue-negative-all.json.

Final unsupported-question checks: 3/4 passed with zero returned sources; failures, if any, are retained in the JSON report. This does not certify broader relevance or narration.

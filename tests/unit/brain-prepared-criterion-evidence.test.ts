import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { Client } from 'pg';
import { executePrepared, preparedCorpus, type PreparedProviders } from '../../src/lib/brain/prepared-session';
import { selectPreparedCriterionEvidence, selectPreparedEvidence } from '../../src/lib/brain/prepared-source-selection';
import { preparedSourceContext } from '../../src/lib/brain/prepared-source-context';
import { preparedCriterionTask, preparedCriterionScopeResult } from '../../src/lib/brain/prepared-criterion-task';
import { canonicalPreparation } from '../../src/lib/brain/prepared-catalogue';
import { sourceFingerprint } from '../../src/lib/brain/web-cache-policy';
import { sourceChunks } from '../../src/lib/brain/source-extraction';
import { checkedCandidate, type GenerationCandidate } from '../../src/lib/brain/generation-reader';
import { semanticCatalogueVersion } from '../../src/lib/brain/semantic-catalogue';
import { chatRequest } from '../../src/lib/brain/model-provider';
import type { Criterion } from '../../src/lib/brain/criteria-plan';
import { guidanceWire } from '../fixtures/brain-guidance-wire';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const generation = 'qwen-' + 'a'.repeat(24), space = 'cloudflare/@cf/qwen/qwen3-embedding-0.6b/fixture/1024/qwen-query-document-v1';
const question = 'Explain how to apply for an employed person residence permit and how to apply for a tax card.';
const criterion = (needIndex: number, need: string, query: string, finnishQuery: string): Criterion => ({ needIndex, need, concept: 'guidance.saved', operation: 'explain', direction: 'none', areas: [], year: 'latest', detail: '', limit: 5, timeComparison: 'same-period', rankBy: 'value', query, finnishQuery });
const permit = criterion(1, 'Residence permit application', 'Employed person residence permit application steps', 'Työntekijän oleskeluluvan hakemisen vaiheet');
const tax = criterion(2, 'Tax card application', 'Tax card application steps', 'Verokortin hakemisen vaiheet');
const verdict = (taskId?: string, matches = true) => ({ ...(taskId ? { taskId } : {}), requestedActors: [{ audience: 'individual', requestQuote: 'apply for an employed person residence permit' }], requestedTask: 'procedure', sources: [{ id: 0, actorId: 0, evidenceKind: matches ? 'substantive' : 'background', applicability: matches ? 'direct' : 'conflicting', evidenceScope: 'Residence permit application steps', evidenceAudience: 'individual', conflict: matches ? 'none' : 'subject', scopeMatches: matches }] });
const actorSelection = (quote = 'apply for an employed person residence permit') => ({ ids: [0], requestedActors: [{ audience: 'individual', questionIndex: 0, requestQuote: quote }] });
const boundVerdict = (taskId = 'c1', matches = true) => { const { requestedActors: _actors, ...value } = verdict(taskId, matches); void _actors; return { ...value, sources: value.sources.map(row => ({ ...row, actorId: `${taskId}:a0` })) }; };
function fixture() {
  const binding = { version: 1, generation, space, archiveHash: 'fixture', snapshot: { datasets: [], weather: [], ptv: [] } }, id = hash(canonicalPreparation(binding)).slice(0, 24);
  const sections = [{ heading: 'Residence permit applicant steps', text: 'To apply for the employed person residence permit, submit the permit application and arrange an identity visit. This synthetic page contains no tax card instructions.' }];
  const payload = { row: { url: 'https://migri.fi/en/fixture-permit-procedure', title: 'Synthetic residence permit application', language: 'en', sections, fingerprint: sourceFingerprint(sections), fetchedAt: '2026-10-26T00:00:00.000Z' } };
  const raw = { sourceId: payload.row.url, payload, contentHash: hash(canonicalPreparation(payload)), passages: sourceChunks(sections).map(text => ({ text, textHash: hash(text) })) };
  const queries: string[] = [], modelInputs: Record<string, unknown>[] = [], prompts: string[] = [];
  const db = { query: async (sql: string, values?: string[]) => {
    if (sql.includes('octet_length')) { const record = values![0].endsWith(':binding') ? binding : { id, generation, status: 'prepared-for-review', semanticCatalogueVersion }; return { rows: [{ value: JSON.stringify({ payload: record, hash: hash(canonicalPreparation(record)) }) }] }; }
    if (sql.includes('SELECT id,state,space')) return { rows: [{ space, archiveHash: 'fixture', state: 'indexed' }] };
    if (sql.includes('WITH eligible')) { queries.push(values![2]); return { rows: values![4] === 'webChunks' ? [raw] : [] }; }
    return { rows: [] };
  } } as unknown as Client;
  const providers: PreparedProviders = {
    embed: async outgoing => ({ space, vectors: outgoing.map(() => Array(1024).fill(0.1)) }),
    generate: async (system, messages, schema) => {
      const input = JSON.parse(messages[0].content); modelInputs.push(input); prompts.push(system);
      if (Object.hasOwn((schema as { properties: object }).properties, 'ids')) return {ids:[0],intent:'procedure',facets:4,personalEligibility:false,requestedActors:[{audience:'individual',questionIndex:0,requestQuote:'employed person',role:'applicant'}]};
      const task = input.retrievalTask as { id: string; query: string } | undefined;
      assert.ok(task, 'every actual prepared reader passage call carries explicit criterion ownership');
      assert.equal((schema as { properties: { taskId: { const: string } } }).properties.taskId.const, task.id);
      const value=boundVerdict(task.id,task.id==='c1');return guidanceWire({...value,sources:value.sources.map(row=>({id:row.id,actor:row.actorId,recipient:'none',as:'applicant',kind:row.evidenceKind,applies:row.applicability,audience:row.evidenceAudience,conflict:row.conflict,match:row.scopeMatches,mode:'case',facets:row.scopeMatches?4:0}))});
    },
  };
  return { db, ref: { generation, id }, queries, modelInputs, prompts, providers, candidate: checkedCandidate(raw, 'webChunks') };
}
const signal = () => AbortSignal.timeout(5000);

void test('actual prepared reader cannot credit permit-only passage to a distinct tax criterion', async () => {
  const f = fixture();
  const result = await executePrepared(f.db, f.ref, { version: semanticCatalogueVersion, goal: 'Two distinct procedures', criteria: [permit, tax] }, [{ role: 'user', content: question }], 'en', signal(), f.providers);
  assert.deepEqual(result.outcomes.map(item => item.status), ['evidence', 'no-evidence']);
  assert.equal(result.web.length, 1); assert.equal(f.modelInputs.length, 4, 'no added model calls or retry');
  assert.deepEqual(f.modelInputs.map(input => (input.retrievalTask as { id: string }).id), ['c1', 'c1', 'c2', 'c2']);
  assert.ok(f.modelInputs.every(input => (input.question ?? input.originalQuestion) === question));
  assert.ok(f.queries.includes(permit.query) && f.queries.includes(tax.query));
  assert.ok(f.prompts.every(prompt => prompt.includes('only retrievalTask')));
});
void test('wrong or missing task IDs fail closed before globally relevant passage acceptance', async () => {
  const f = fixture(), context = preparedSourceContext([{ role: 'user', content: question }], permit.query);
  for (const raw of [(({ taskId: _id, ...rest }) => { void _id; return rest; })(boundVerdict()), boundVerdict('c2')]) {
    let calls = 0;
    await assert.rejects(selectPreparedCriterionEvidence([f.candidate], context, [permit.query], signal(), { ...f.providers, generate: async (_system, _messages, schema) => ++calls === 1 ? actorSelection() : (assert.ok(Object.hasOwn((schema as { properties: object }).properties, 'taskId')), raw) }, preparedCriterionTask(permit)), /SOURCE_RANK_INVALID/);
    assert.equal(calls, 2);
  }
});
void test('task result validation refuses getters, inherited IDs and unchecked extra fields', () => {
  const task = preparedCriterionTask(permit), valid = verdict('c1'); let reads = 0;
  const accessor = { ...valid }; Object.defineProperty(accessor, 'taskId', { get() { reads++; throw Error('PRIVATE'); } });
  const inherited = Object.assign(Object.create({ taskId: 'c1' }), { requestedActors: valid.requestedActors, requestedTask: valid.requestedTask, sources: valid.sources });
  for (const raw of [accessor, inherited, { ...valid, extra: 'PRIVATE' }, { ...valid, taskId: 1 }]) assert.throws(() => preparedCriterionScopeResult(raw, task, true), /PREPARED_CRITERION_TASK_INVALID/);
  assert.equal(reads, 0);
});
void test('scope observers cannot repair a wrong task ID or launder a rejected judgement', async () => {
  const f = fixture(), context = preparedSourceContext([{ role: 'user', content: question }], tax.query); let traces = 0;
  for (const wrongId of [true, false]) {
    let calls = 0;
    const result = selectPreparedCriterionEvidence([f.candidate], context, [tax.query], signal(), { ...f.providers,
      generate: async () => ++calls === 1 ? actorSelection() : boundVerdict(wrongId ? 'c1' : 'c2', false),
      trace: event => { traces++; const value = event.result as { taskId?: string; sources: { scopeMatches: boolean; conflict: string; supportingPassage: number; evidenceKind: string; applicability: string }[] }; value.taskId = 'c2'; Object.assign(value.sources[0], { scopeMatches: true, conflict: 'none', supportingPassage: 0, evidenceKind: 'substantive', applicability: 'direct' }); },
    }, preparedCriterionTask(tax));
    if (wrongId) { await assert.rejects(result, /SOURCE_RANK_INVALID/); assert.equal(traces, 0); }
    else assert.deepEqual(await result, []);
  }
  assert.equal(traces, 1);
});
void test('display captions never become bound task text or outgoing query fallbacks', async () => {
  for (const need of ['EU:n hakija: tehtävät', 'Заявитель/работодатель: действия', 'private@example.fi']) {
    const f = fixture(); await preparedCorpus(f.db, f.ref, { ...permit, need }, [{ role: 'user', content: question }], signal(), f.providers);
    assert.doesNotMatch(JSON.stringify(f.modelInputs) + JSON.stringify(f.queries), /private@example|EU:n|Заявитель/);
    assert.equal((f.modelInputs[0].retrievalTask as { query: string }).query, permit.query);
  }
});
void test('invalid real task queries or criterion IDs stop before data/model/embedding access', async () => {
  for (const c of [{ ...permit, query: 'EU:n private query' }, { ...permit, finnishQuery: 'private@example.fi' }, { ...permit, needIndex: 0 }]) {
    let reads = 0; const db = { query: async () => { reads++; throw Error('NO_DATABASE'); } } as unknown as Client;
    await assert.rejects(preparedCorpus(db, fixture().ref, c, [{ role: 'user', content: question }], signal(), { embed: async () => { reads++; throw Error('NO_EMBED'); }, generate: async () => { reads++; throw Error('NO_MODEL'); } }), /WEB_QUERY|PREPARED_CRITERION_TASK_INVALID/);
    assert.equal(reads, 0);
  }
});
void test('unbound legacy selection callers retain their existing contract', async () => {
  const f = fixture(); let calls = 0;
  const evidence = await selectPreparedEvidence([f.candidate], preparedSourceContext([{ role: 'user', content: question }], permit.query), [permit.query], signal(), { ...f.providers, generate: async () => ++calls === 1 ? { ids: [0] } : verdict() });
  assert.equal(evidence.length, 1); assert.equal(calls, 2);
});
void test('a correctly owned tax passage remains usable for its tax criterion', async () => {
  const f = fixture(), candidate = { ...f.candidate, url: 'https://official-search.example.test/en/fixture-tax-procedure', title: 'Synthetic tax card instructions', passages: ['Tax card application\nSubmit a tax card application with your income estimate.'] };
  let calls = 0;
  const found = await selectPreparedCriterionEvidence([candidate], preparedSourceContext([{ role: 'user', content: question }], tax.query), [tax.query], signal(), { ...f.providers, generate: async () => {
    if (++calls === 1) return actorSelection('apply for a tax card');
    const result = boundVerdict('c2'); result.sources[0].evidenceScope = 'Tax card application steps'; return result;
  } }, preparedCriterionTask(tax));
  assert.equal(found.length, 1); assert.equal(found[0].url, candidate.url); assert.equal(calls, 2);
});
void test('current task ID cannot waive actor, navigation, conflict or applicability guards', async () => {
  const f = fixture(), context = preparedSourceContext([{ role: 'user', content: question }], permit.query);
  for (const mutate of [
    (result: ReturnType<typeof verdict>) => { result.sources[0].evidenceAudience = 'employer'; },
    (result: ReturnType<typeof verdict>) => { result.sources[0].evidenceKind = 'navigation'; },
    (result: ReturnType<typeof verdict>) => { result.sources[0].conflict = 'subject'; },
    (result: ReturnType<typeof verdict>) => { result.sources[0].applicability = 'unestablished'; },
  ]) {
    let calls = 0; const result = verdict('c1'); mutate(result); const { requestedActors: _actors, ...bound } = result; void _actors;
    assert.deepEqual(await selectPreparedCriterionEvidence([f.candidate], context, [permit.query], signal(), { ...f.providers, generate: async () => ++calls === 1 ? actorSelection() : { ...bound, sources: bound.sources.map(row => ({ ...row, actorId: 'c1:a0' })) } }, preparedCriterionTask(permit)), []);
  }
});
void test('privacy-filtered fallback retains its legacy actor contract plus task binding', async () => {
  const f = fixture(), context = preparedSourceContext([{ role: 'user', content: 'My account is private@example.fi' }], permit.query); let calls = 0;
  assert.equal(context.scopeStatus, 'unavailable');
  const found = await selectPreparedCriterionEvidence([f.candidate], context, [permit.query], signal(), { ...f.providers, generate: async (_system, messages, schema) => {
    assert.equal(messages[0].content.includes('private@example.fi'), false);
    if (++calls === 1) return { ids: [0] };
    assert.equal(Object.hasOwn((schema as { properties: object }).properties, 'requestedActors'), false);
    const row = verdict().sources[0]; const { actorId: _ignored, ...source } = row; void _ignored;
    return { taskId: 'c1', requestedAudience: 'individual', requestedScope: permit.query, requestedTask: 'procedure', sources: [{ ...source, supportingPassage: 0 }] };
  } }, preparedCriterionTask(permit));
  assert.equal(found.length, 1); assert.equal(calls, 2);
});
void test('the optional decision selector receives the same bounded current subtask', async () => {
  const f = fixture(); let decisions = 0, generation = 0;
  const found = await selectPreparedCriterionEvidence([f.candidate], preparedSourceContext([{ role: 'user', content: question }], permit.query), [permit.query], signal(), { ...f.providers, decide: async request => {
    decisions++; assert.ok(request.instructions.includes('only retrievalTask'));
    assert.deepEqual((request.state as { retrievalTask: unknown }).retrievalTask, preparedCriterionTask(permit));
    return { choice: 'p0', confidence: 1, probabilities: { none: 0, p0: 1 } };
  }, generate: async () => { generation++; return verdict('c1'); } }, preparedCriterionTask(permit));
  assert.equal(found.length, 1); assert.equal(decisions, 1); assert.equal(generation, 1);
});
void test('maximal passage payload retains original byte/output caps without a provider dispatch', async () => {
  const f = fixture(), candidate: GenerationCandidate = { ...f.candidate, title: 't'.repeat(160), pageContext: 'p'.repeat(1000), passages: Array.from({ length: 6 }, () => 'x'.repeat(2000)) };
  let calls = 0;
  await assert.rejects(selectPreparedCriterionEvidence([candidate], preparedSourceContext([{ role: 'user', content: 'q'.repeat(950) }], permit.query), ['q'.repeat(160)], signal(), { ...f.providers, generate: async (system, messages, schema) => {
    calls++; const request = chatRequest({ BRAIN_CHAT_PROVIDER: 'openai', BRAIN_OPENAI_ENABLED: 'true', OPENAI_API_KEY: 'offline-placeholder' }, [{ role: 'system', content: system }, ...messages], schema);
    assert.ok(Buffer.byteLength(request.body) <= 32768); assert.equal("max_completion_tokens" in JSON.parse(request.body), false);
    if (calls === 1) return actorSelection('qqq'); throw Error('OFFLINE_STOP_BEFORE_DISPATCH');
  } }, preparedCriterionTask(permit)), /OFFLINE_STOP_BEFORE_DISPATCH/);
  assert.equal(calls, 2);
});

#!/usr/bin/env node
// Mandi agent harness: BUILDER -> GATES -> JUDGE, repeat until the judge says "market ready".
// Usage:
//   node harness/loop.mjs --milestone M1            # real run (uses the `claude` CLI, costs money)
//   node harness/loop.mjs --milestone M1 --dry-run  # fake agents, free, for testing the dashboard
// Options: --max-iters N  --max-usd N  --threshold N
// Stop a run gracefully: touch harness/state/STOP
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const STATE_DIR = join(HERE, 'state');
const STATUS = join(STATE_DIR, 'status.json');
const EVENTS = join(STATE_DIR, 'events.jsonl');
const STOP = join(STATE_DIR, 'STOP');

// ---------- args ----------
const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? def : argv[i + 1];
};
const DRY = argv.includes('--dry-run');
const roadmap = JSON.parse(readFileSync(join(HERE, 'roadmap.json'), 'utf8'));
const msId = arg('milestone');
const ms = roadmap.milestones.find((m) => m.id === msId);
if (!ms) {
  console.error(`Pick a milestone: --milestone ${roadmap.milestones.map((m) => m.id).join('|')}`);
  process.exit(1);
}
const H = roadmap.harness;
const MAX_ITERS = Number(arg('max-iters', H.maxIterations));
const MAX_USD = Number(arg('max-usd', H.maxUsdPerMilestone));
const PASS = Number(arg('threshold', roadmap.marketReady.passScore));
const MIN_EACH = roadmap.marketReady.minPerCriterion;
const RUBRIC = roadmap.marketReady.rubric;

// ---------- state ----------
mkdirSync(STATE_DIR, { recursive: true });
const state = existsSync(STATUS)
  ? JSON.parse(readFileSync(STATUS, 'utf8'))
  : { milestones: {}, totals: { usd: 0 } };
state.milestones[ms.id] = { status: 'running', startedAt: now(), iterations: [], dryRun: DRY };
state.current = { milestone: ms.id, iter: 0, phase: 'starting', since: now() };
save();

function now() { return new Date().toISOString(); }
function save() { state.updatedAt = now(); writeFileSync(STATUS, JSON.stringify(state, null, 2)); }
function event(type, data = {}) {
  const e = { at: now(), milestone: ms.id, iter: state.current.iter, type, ...data };
  appendFileSync(EVENTS, JSON.stringify(e) + '\n');
  console.log(`[${e.at.slice(11, 19)}] ${ms.id}#${e.iter} ${type} ${data.msg ?? ''}`);
}
function phase(p) { state.current.phase = p; state.current.since = now(); save(); event('phase', { msg: p }); }
const fill = (tpl, vars) => tpl.replace(/{{(\w+)}}/g, (_, k) => vars[k] ?? '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- running processes ----------
function run(cmd, args, { input, onLine } = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: ROOT, env: process.env, shell: false });
    let out = '', buf = '';
    p.stdout.on('data', (d) => {
      out += d; buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { onLine?.(buf.slice(0, i)); buf = buf.slice(i + 1); }
    });
    p.stderr.on('data', (d) => { out += d; });
    if (input) p.stdin.end(input); else p.stdin.end();
    p.on('close', (code) => resolve({ code, out }));
  });
}

// Run a Claude Code agent headless, streaming its tool calls into the event log.
async function claude(role, prompt, allowedTools, model) {
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--allowedTools', allowedTools];
  if (role === 'builder') args.push('--permission-mode', 'acceptEdits');
  if (model) args.push('--model', model);
  let result = '', usd = 0, tools = 0, turns = 0;
  await run('claude', args, {
    input: prompt,
    onLine(line) {
      let m; try { m = JSON.parse(line); } catch { return; }
      if (m.type === 'assistant') {
        for (const c of m.message?.content ?? []) {
          if (c.type === 'tool_use') {
            tools++;
            const hint = c.input?.file_path || c.input?.command || c.input?.pattern || '';
            event('tool', { agent: role, msg: `${c.name} ${String(hint).slice(0, 120)}` });
          }
        }
      }
      if (m.type === 'result') { result = m.result ?? ''; usd = m.total_cost_usd ?? 0; turns = m.num_turns ?? 0; }
    },
  });
  return { result, usd, tools, turns };
}

// ---------- fake agents for --dry-run ----------
async function fakeBuilder(iter) {
  const files = ['app/[locale]/farmer/page.tsx', 'prisma/schema.prisma', 'lib/otp.ts', 'messages/hi.json', 'e2e/farmer.spec.ts'];
  for (const f of files) { await sleep(500); event('tool', { agent: 'builder', msg: `Edit ${f}` }); }
  return { result: `Iteration ${iter}: built ${files.length} files, tests added.`, usd: 0, tools: files.length, turns: 6 };
}
async function fakeJudge(iter) {
  await sleep(800);
  const scores = {};
  RUBRIC.forEach((r, i) => {
    const s = Math.min(10, 3 + iter * 2 + ((i * 7) % 3));
    scores[r.id] = { score: s, reason: s >= 8 ? 'Looks solid' : 'Needs work: missing edge cases' };
  });
  const blockers = iter < 3 ? ['OTP flow has no rate limit', 'Hindi strings missing on listing form'] : [];
  return { result: JSON.stringify({ scores, blockers, next_actions: blockers.map((b) => `Fix: ${b}`), verdict: blockers.length ? 'not_ready' : 'market_ready' }), usd: 0 };
}

// ---------- gates ----------
async function gates() {
  const results = [];
  for (const c of ms.checks ?? []) {
    const t0 = Date.now();
    const r = DRY ? { code: 0, out: 'dry-run' } : await run('bash', ['-lc', c.cmd]);
    const g = { name: c.name, cmd: c.cmd, pass: r.code === 0, secs: Math.round((Date.now() - t0) / 1000), tail: r.out.slice(-1500) };
    results.push(g);
    event('gate', { msg: `${g.pass ? 'PASS' : 'FAIL'} ${c.name}` });
    if (!g.pass && c.name === 'install') break;
  }
  return results;
}

// ---------- judge scoring ----------
function parseJudge(text) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}
function scoreOf(j, gateResults) {
  const totalW = RUBRIC.reduce((a, r) => a + r.weight, 0);
  const weighted = RUBRIC.reduce((a, r) => a + r.weight * (j.scores?.[r.id]?.score ?? 0), 0) / totalW;
  const lowest = Math.min(...RUBRIC.map((r) => j.scores?.[r.id]?.score ?? 0));
  const gatesOk = gateResults.every((g) => g.pass);
  const ready = gatesOk && weighted >= PASS && lowest >= MIN_EACH && !(j.blockers?.length) && j.verdict === 'market_ready';
  return { weighted: Math.round(weighted * 10) / 10, lowest, gatesOk, ready };
}

// ---------- main loop ----------
event('start', { msg: `${ms.title} (${DRY ? 'dry run' : 'live'}) pass>=${PASS} max ${MAX_ITERS} iters, $${MAX_USD}` });
let feedback = '', spent = 0, finalStatus = 'not_ready';
const rubricText = RUBRIC.map((r) => `- ${r.id} (weight ${r.weight}): ${r.question}`).join('\n');

for (let iter = 1; iter <= MAX_ITERS; iter++) {
  if (existsSync(STOP)) { event('stopped', { msg: 'STOP file found' }); unlinkSync(STOP); finalStatus = 'stopped'; break; }
  if (spent >= MAX_USD) { event('budget', { msg: `budget $${MAX_USD} reached` }); finalStatus = 'budget'; break; }
  state.current.iter = iter;
  const it = { iter, startedAt: now() };
  state.milestones[ms.id].iterations.push(it);

  phase('building');
  const bPrompt = fill(readFileSync(join(HERE, 'prompts/builder.md'), 'utf8'), {
    ...ms, iter, maxIter: MAX_ITERS, tasks: ms.tasks.map((t) => `- ${t}`).join('\n'),
    feedback: feedback ? `The JUDGE rejected the last iteration. Fix these first:\n${feedback}` : 'First iteration: start the milestone.',
  });
  const b = DRY ? await fakeBuilder(iter) : await claude('builder', bPrompt, H.builderAllowedTools, H.builderModel);
  it.builder = { summary: b.result.slice(0, 2000), usd: b.usd, tools: b.tools, turns: b.turns };
  spent += b.usd; save();

  phase('gates');
  it.gates = await gates(); save();

  phase('judging');
  const jPrompt = fill(readFileSync(join(HERE, 'prompts/judge.md'), 'utf8'), {
    ...ms, iter, builderSummary: b.result.slice(0, 4000), rubric: rubricText,
    gates: it.gates.map((g) => `- ${g.pass ? 'PASS' : 'FAIL'} ${g.name} (${g.cmd})${g.pass ? '' : '\n' + g.tail.slice(-600)}`).join('\n') || '- none',
  });
  const jr = DRY ? await fakeJudge(iter) : await claude('judge', jPrompt, H.judgeAllowedTools, H.judgeModel);
  spent += jr.usd;
  const j = parseJudge(jr.result) ?? { scores: {}, blockers: ['Judge reply was not valid JSON'], next_actions: [], verdict: 'not_ready' };
  const s = scoreOf(j, it.gates);
  it.judge = { ...j, ...s, usd: jr.usd };
  it.endedAt = now();
  state.milestones[ms.id].spentUsd = Math.round(spent * 100) / 100;
  save();
  event('verdict', { msg: `${s.ready ? 'MARKET READY' : 'not ready'} score ${s.weighted}/10 lowest ${s.lowest} gates ${s.gatesOk ? 'ok' : 'fail'}` });

  if (s.ready) { finalStatus = 'market_ready'; break; }
  const failedGates = it.gates.filter((g) => !g.pass).map((g) => `- Gate failed: ${g.name} (${g.cmd})`);
  feedback = [...failedGates, ...(j.blockers ?? []).map((x) => `- BLOCKER: ${x}`), ...(j.next_actions ?? []).map((x) => `- ${x}`)].join('\n');
}

state.milestones[ms.id].status = finalStatus;
state.milestones[ms.id].endedAt = now();
state.totals.usd = Math.round(((state.totals.usd ?? 0) + spent) * 100) / 100;
state.current = { milestone: ms.id, iter: state.current.iter, phase: 'idle', since: now() };
save();
event('end', { msg: finalStatus });
process.exit(finalStatus === 'market_ready' ? 0 : 2);

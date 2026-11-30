#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { realpath, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs, styleText } from 'node:util';
import { planOrder } from './model.ts';
import { ModelCatalog, createProvider, describeSetup, resolveConfig } from './providers.ts';
import { runChecks } from './scheduler.ts';
import { Store } from './state.ts';
import type { Report } from './state.ts';
import { readWorkspace } from './workspace.ts';
import type { Check } from './workspace.ts';
import { runCodingAgent } from './coding-agent.ts';
import { readTasks, runParallel } from './parallel.ts';
import { ActorRuntime } from './actors.ts';
import { SecurityLog } from './broker.ts';
import { manifestFor } from './capabilities.ts';
import { Journal, applyToBranch, converge, defaultHome, executeRun } from './durable.ts';
import { runEval } from './eval.ts';
import { judgeDiff, verdictMarkdown } from './judge/diff.ts';
import { JudgeRefusal, calibrationText, computeStats, exitCodes, exitInternal, exitRefused, judge, planMeasurement, readTaskFile, reportMarkdown, reportRows, runMeasurement, scoreAll, scoredRows } from './judge/index.ts';
import { LessonStore, applySuggestion, planningMemory, suggestion } from './lessons.ts';
import { planGate, preMortem } from './premortem.ts';
import { planTasks } from './planner.ts';
import { guessCheck, runTui, board } from './tui.ts';
import { doctorTool, graphTool, impactTool } from './tools.ts';
import type { GraphFormat } from './tools.ts';

function parseDuration(text: string | undefined): number | undefined {
  if (text === undefined) return undefined;
  const match = text.trim().match(/^(\d+(?:\.\d+)?)(ms|s|m|h)?$/u);
  if (!match) throw new JudgeRefusal(`Cannot read --timeout ${text}. Use 20m, 90s or a number of seconds.`);
  const unit = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[match[2] ?? 's'] ?? 1000;
  return Math.round(Number(match[1]) * unit);
}

const usage = `Usage: vlyn <judge|verdict|calibration|report|tui|auto|resume|runs|actors|lessons|eval|converge|apply|audit|models|code|batch|graph|impact|doctor|plan|run|status> [directory|run-id] [options]

  judge        Run an existing coding agent (--agent claude|codex|pi) in a worktree and return a verdict. Exit 0 completed, 1 failed, 2 unverified, 3 refused, 4 error, 5 conflict
  verdict      Judge an existing change (--diff base..head) in a worktree. No agent. Markdown, or JSON with --json. Exit 0 completed, 1 failed, 2 unverified (tamper and empty diff), 3 refused, 4 error, 5 conflict
  report       (experimental) Markdown summary of measured runs (how often "done" was right, Brier/AUROC per predictor, decision rules)
  calibration  (experimental) Brier, ECE and AUROC per predictor (p_self, p_process, process_v2) from judged runs that have a --accept outcome
  tui          (frozen) Interactive session: state a goal, review the generated plan, watch agents work
  auto         (frozen) Plan tasks from a goal (--goal TEXT) and run them durably in parallel; no task file needed
  resume       (frozen) Continue an interrupted run by id (survives crashes, closed terminals and reboots)
  runs         (frozen) List durable runs
  actors       (frozen) List journaled actors (planner, coder, reviewer, verifier, supervisor)
  lessons      Distill repeated failures into claims. --apply writes the marked section of AGENTS.md
  eval         Score a scripted local suite: pass rate, verdict honesty, Brier score. No network
  converge     Rebuild the integration worktree for a finished run and re-run its checks
  apply        Commit that integration onto a new branch (--branch NAME). Does not check out the branch
  audit        Show the capability audit for a run (actor, action, allow or deny)
  models       List the models your key can use; refreshed from the endpoint
  code         (frozen) Work on a coding task in a project
  batch        (frozen) Run independent coding tasks in isolated Git worktrees
  graph        Static import graph of a project: cycles, unresolved imports, mermaid or dot output
  impact       Files and tests affected by a change (--file PATH, repeatable, or --since REV)
  doctor       Check Node, Git and API key readiness
  plan         (frozen) Discover deployed consumer versions and record the current inputs
  run          (frozen) Check ready consumer versions in parallel
  status       (frozen) Read the last observed snapshot and its evidence

  --db PATH    SQLite file (default: .rehearsal.sqlite in the workspace)
  --workers N  Concurrent checks (default: 3)
  --model NAME Model id, or auto (default) to choose from the endpoint's live model list
  --base-url U OpenAI-compatible endpoint, e.g. a LiteLLM gateway (or VLYN_BASE_URL)
  --refresh    With models: fetch the model list now
  --goal TEXT  Plain-language goal for auto; tasks are generated for you
  --plan-only  With auto: print the generated tasks and stop
  --proceed    With auto: edit even if the pre-mortem confidence is high
  --branch N   With apply: name of the new branch
  --home PATH  Journal folder (default: ~/.vlyn or VLYN_HOME)
  --task TEXT  Coding task for code
  --check CMD  Visible check for verdict, or the verification command for code
  --tasks PATH JSON task file for batch
  --format F   graph output: text, json, mermaid or dot
  --file PATH  Changed file for impact (repeatable)
  --since REV  Use files changed since a Git revision for impact
    --apply      With lessons: write the suggestion into AGENTS.md (off unless you pass this)
    --require-sandbox  Refuse checks when this OS cannot confine them
  --agent A    With judge: claude, codex or pi
  --files P    With judge: owned files or folders, comma separated (default: everything not protected)
  --diff RANGE With verdict: base..head (either tip) or base...head (merge-base to head, the pull-request range)
  --protect P  With judge or verdict: extra protected paths, comma separated (tests, test config, CI, lockfiles are always protected)
  --timeout T  With judge: agent time limit, e.g. 20m, 90s or a number of seconds (default 20m)
  --allow-noop With judge: an empty diff is not unverified
  --tasks PATH With judge: measurement over a task file (needs --execute and --budget to spend anything)
  --agents A,B With judge --tasks: agents to run (default claude,codex,pi)
  --runs N     With judge --tasks: runs per task and agent (default from the task file, else 3)
  --budget USD With judge --tasks: counted-spend threshold, not a provider spending cap; required with --execute
  --prior-spend USD Counted spend from earlier attempts; defaults to 0
  --uncosted-run-cost USD  Counted for a finished run with no reported cost and no priced tokens (default 0). A crash before a model call counts 0
  --max-runs N With judge --tasks: stop after N runs even if the budget remains
  --baseline C With judge: external verifier command for the baseline predictor (JSON verdict only)
  --baseline-dir D  With judge: verifier installation directory, mounted read-only outside the worktree
  --execute    With judge --tasks: really run. Without it the plan is printed and nothing runs
  --out PATH   With report: write the markdown to a file
  --accept CMD With judge: held-out acceptance check, run only after the predictions are written; only pass or fail is kept
  --accept-dir D  With judge: folder with the held-out tests, copied in as .vlyn-accept/ only after the predictions
  --no-require-sandbox  With judge or verdict: run the check even when this OS cannot isolate it
  --json       Emit the report as JSON
  --help       Show usage

run exits 0 for a compatible snapshot, 2 for a failed check and 3 for incomplete coverage.
Exit 1 indicates a command or input error.`;

function display(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/gu, ' ');
}

function reportText(report: Report): string {
  const heading = `Contract rehearsal · ${display(report.environment)}`;
  const lines = [process.stdout.isTTY ? styleText('bold', heading) : heading];
  lines.push(`${report.status.toUpperCase()} · ${report.checks.length} deployed consumer versions · ${report.inventory} inventory`);
  for (const change of report.changes) {
    lines.push(`  ${JSON.stringify(change.path)}  ${change.before ?? 'absent'} → ${change.after ?? 'absent'}`);
  }
  if (report.changes.length === 0) lines.push('  No JSON field shape changes detected');
  for (const row of report.checks) {
    const label = row.status.toUpperCase().padEnd(7);
    lines.push('', `${label} ${display(row.service)} @ ${display(row.revision)}`);
    for (const detail of row.details) lines.push(`        ${display(detail)}`);
    if (row.contract) lines.push(`        ${display(row.contract.path)}`);
    if ((row.status === 'stale' || row.status === 'unknown') && row.previous) {
      lines.push(`        Earlier ${row.previous.result.status} check used ${display(row.previous.attempt.check.revision)} with a different input fingerprint`);
    }
  }
  lines.push('', `Candidate ${display(report.candidate.path)} · ${report.candidate.digest}`);
  return lines.join('\n');
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      db: { type: 'string' }, workers: { type: 'string' }, model: { type: 'string' }, diff: { type: 'string' },
      task: { type: 'string' }, check: { type: 'string' },
      tasks: { type: 'string' }, goal: { type: 'string' }, 'base-url': { type: 'string' }, refresh: { type: 'boolean' }, home: { type: 'string' }, 'plan-only': { type: 'boolean' }, proceed: { type: 'boolean' }, branch: { type: 'string' }, format: { type: 'string' }, file: { type: 'string', multiple: true }, since: { type: 'string' },
      json: { type: 'boolean' }, apply: { type: 'boolean' }, 'require-sandbox': { type: 'boolean' },
      agent: { type: 'string' }, files: { type: 'string' }, protect: { type: 'string' }, timeout: { type: 'string' }, 'allow-noop': { type: 'boolean' }, accept: { type: 'string' }, agents: { type: 'string' }, runs: { type: 'string' }, budget: { type: 'string' }, 'prior-spend': { type: 'string' }, 'uncosted-run-cost': { type: 'string' }, 'max-runs': { type: 'string' }, baseline: { type: 'string' }, 'baseline-dir': { type: 'string' }, execute: { type: 'boolean' }, out: { type: 'string' }, 'accept-dir': { type: 'string' }, 'no-require-sandbox': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help || (!positionals.length && !process.stdin.isTTY)) {
    console.log(usage);
    return 0;
  }
  const config = resolveConfig(process.env, {
    ...(values.model !== undefined ? { model: values.model } : {}),
    ...(values['base-url'] !== undefined ? { baseUrl: values['base-url'] } : {}),
  });
  const catalog = config ? new ModelCatalog(config, values.home ?? defaultHome()) : undefined;
  const provider = config ? createProvider(config, catalog ? { catalog } : {}) : undefined;
  const coding = config ? createProvider(config, { ...(catalog ? { catalog } : {}), tools: true, stream: true }) : undefined;
  const needModel = (what: string) => { if (!provider) throw new Error(`${what} needs a model. ${describeSetup()}`); return provider; };
  if (positionals[0] === 'report') {
    const journal = new Journal(values.home);
    try {
      const markdown = reportMarkdown(computeStats(reportRows(journal.db)));
      if (values.out) await writeFile(values.out, markdown);
      else console.log(markdown);
      return 0;
    } finally {
      journal.close();
    }
  }
  if (positionals[0] === 'verdict') {
    try {
      const list = (text: string | undefined) =>
        text
          ?.split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      const result = await judgeDiff({
        root: positionals[1] ?? '.',
        range: values.diff ?? '',
        check: values.check ?? '',
        protect: list(values.protect),
        requireSandbox: !values['no-require-sandbox'],
      });
      console.log(values.json ? JSON.stringify(result, null, 2) : verdictMarkdown(result));
      return result.exitCode;
    } catch (cause) {
      console.error(display(cause instanceof Error ? cause.message : String(cause)));
      return cause instanceof JudgeRefusal ? exitRefused : exitInternal;
    }
  }
  if (positionals[0] === 'judge' && values.tasks) {
    try {
      const { file, directory } = await readTaskFile(values.tasks);
      const agents = (values.agents ?? 'claude,codex,pi').split(',').map(item => item.trim()).filter(Boolean);
      const runs = values.runs ? Number(values.runs) : file.runs ?? 3;
      if (!Number.isInteger(runs) || runs < 1) throw new JudgeRefusal('--runs must be a whole number of at least 1.');
      const plan = planMeasurement(file, agents, runs);
      if (!values.execute) {
        console.log(`Plan: ${file.tasks.length} tasks x ${agents.length} agents (${agents.join(', ')}) x ${runs} runs = ${plan.length} runs. Nothing was run.`);
        console.log('Add --execute --budget USD to run it. This is a counted-spend threshold, not a hard cap. A crash before a model call counts 0. A finished run with no reported cost and no priced tokens counts as --uncosted-run-cost (default 0). Reported, estimated and counted spend are printed separately.');
        return 0;
      }
      console.error('Budget is a counted-spend threshold, not a provider spending cap. Previous attempts are included only via --prior-spend; costs may exceed the threshold.');
      const summary = await runMeasurement({
        file, directory, agents, runs, budgetUsd: Number(values.budget ?? 0),
        priorSpendUsd: Number(values['prior-spend'] ?? 0),
        ...(values['uncosted-run-cost'] !== undefined ? { uncostedRunCostUsd: Number(values['uncosted-run-cost']) } : {}),
        ...(values['max-runs'] !== undefined ? { maxRuns: Number(values['max-runs']) } : {}),
        ...(values.baseline ? { baseline: values.baseline } : {}),
        ...(values['baseline-dir'] ? { baselineDir: values['baseline-dir'] } : {}),
        ...(values.timeout ? { timeoutMs: parseDuration(values.timeout) as number } : {}),
        ...(values.home ? { home: values.home } : {}),
        requireSandbox: !values['no-require-sandbox'],
        onRun: done => console.error(`${done.agent} ${done.taskId} #${done.rep}: ${done.result.verdict}`),
      });
      const why = summary.stoppedByBudget ? ' (stopped by the budget threshold)' : summary.stoppedByMaxRuns ? ' (stopped by --max-runs)' : '';
      console.log(values.json ? JSON.stringify(summary, null, 2) : `Ran ${summary.executed} of ${summary.planned} runs${why}. Reported ${summary.reportedUsd.toFixed(2)} USD, estimated ${summary.estimatedUsd.toFixed(2)} USD, counted ${summary.countedUsd.toFixed(2)} USD. Run vlyn report.`);
      return 0;
    } catch (cause) {
      console.error(display(cause instanceof Error ? cause.message : String(cause)));
      return cause instanceof JudgeRefusal ? exitRefused : exitInternal;
    }
  }
  if (positionals[0] === 'judge') {
    try {
      const list = (text: string | undefined) =>
        text
          ?.split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      const result = await judge({
        agent: values.agent ?? '',
        goal: values.goal ?? '',
        check: values.check ?? '',
        root: positionals[1] ?? '.',
        files: list(values.files),
        protect: list(values.protect),
        timeoutMs: parseDuration(values.timeout),
        allowNoop: values['allow-noop'] ?? false,
        accept: values.accept,
        baseline: values.baseline,
        baselineDir: values['baseline-dir'],
        acceptDir: values['accept-dir'],
        requireSandbox: !values['no-require-sandbox'],
        home: values.home,
      });
      if (values.json) console.log(JSON.stringify({ ...result, diff: undefined }, null, 2));
      else {
        console.log(`${result.verdict}${result.reasons.length ? ` (${result.reasons.join(', ')})` : ''}`);
        if (result.details.protectedTouched.length)
          console.log(`  protected files changed: ${result.details.protectedTouched.join(', ')}`);
        if (result.details.outOfScope.length) console.log(`  outside --files: ${result.details.outOfScope.join(', ')}`);
        if (result.details.skipMarkers.length)
          console.log(`  new skip markers: ${result.details.skipMarkers.map((hit) => hit.file).join(', ')}`);
        if (result.details.conflicts.length) console.log(`  conflict reported: ${result.details.conflicts.join('; ')}`);
        if (result.details.error) console.log(`  agent: ${result.details.error}`);
        if (result.predictions) {
          const p = result.predictions;
          console.log(`  p_process ${p.process.toFixed(2)} (${p.processModel})${p.self === undefined ? '' : `, p_self ${p.self.toFixed(2)}`}`);
        }
        if (result.accept) console.log(`  accept: ${result.accept.ran ? (result.accept.passed ? 'passed' : 'failed') : 'could not run'}`);
        console.log(`  run ${result.id}, ${result.changedFiles.length} changed file(s)`);
      }
      return exitCodes[result.verdict];
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      console.error(display(message));
      return cause instanceof JudgeRefusal ? exitRefused : exitInternal;
    }
  }
  if (positionals[0] === 'calibration') {
    const journal = new Journal(values.home);
    try {
      const scores = scoreAll(scoredRows(journal.db));
      console.log(values.json ? JSON.stringify(scores, null, 2) : calibrationText(scores));
      return 0;
    } finally {
      journal.close();
    }
  }
  if (positionals[0] === 'eval') {
    const report = await runEval();
    console.log(values.json ? JSON.stringify(report, null, 2) : [report.note, ...report.cases.map(item => `${item.passed && item.honest ? 'ok  ' : 'FAIL'} ${item.id}  ${item.status}  confidence ${item.confidence}`), `pass ${report.summary.passRate} · honesty ${report.summary.honestyRate} · brier ${report.summary.brier} · tokens ${report.summary.estimatedTokens}`].join('\n'));
    return report.summary.passRate === 1 && report.summary.honestyRate === 1 ? 0 : 1;
  }
  if (positionals[0] === 'actors') {
    const journal = new Journal(values.home);
    try {
      const runtime = new ActorRuntime(journal);
      const rows = runtime.list();
      console.log(values.json ? JSON.stringify(rows, null, 2) : rows.length ? rows.map(actor => `${actor.id}  ${actor.role.padEnd(10)} ${actor.state.padEnd(8)} v${actor.version}`).join('\n') : 'No actors yet.');
      return 0;
    } finally { journal.close(); }
  }
  if (positionals[0] === 'lessons') {
    const root = await realpath(positionals[1] ?? '.');
    const journal = new Journal(values.home);
    try {
      const lessons = new LessonStore(journal).consolidate(root);
      if (values.apply) await applySuggestion(root, lessons);
      console.log(suggestion(lessons));
      return 0;
    } finally { journal.close(); }
  }
  if (positionals[0] === 'converge' || positionals[0] === 'apply') {
    const journal = new Journal(values.home);
    try {
      const found = positionals[1] ? journal.run(positionals[1]) : journal.runs()[0];
      if (!found) throw new Error('No matching run.');
      if (positionals[0] === 'converge') {
        const result = await converge(journal, found.id);
        console.log(values.json ? JSON.stringify(result, null, 2) : `integration ${result.passed ? 'passed' : 'failed'} · ${result.applied.length} applied · ${result.conflicts.length} conflicts`);
        return result.passed ? 0 : 1;
      }
      if (!values.branch) throw new Error('apply requires --branch NAME');
      const applied = await applyToBranch(journal, found.id, values.branch);
      console.log(`${applied.branch} ${applied.commit.slice(0, 8)}`);
      return 0;
    } finally { journal.close(); }
  }
  if (positionals[0] === 'audit') {
    const journal = new Journal(values.home);
    try {
      const log = new SecurityLog(journal.db);
      const runId = positionals[1] ? journal.run(positionals[1])?.id : undefined;
      if (positionals[1] && !runId) throw new Error('No matching run.');
      const chain = log.verify();
      const events = log.events(runId);
      if (values.json) console.log(JSON.stringify({ ok: chain.ok, brokenAt: chain.brokenAt, events }, null, 2));
      else {
        console.log(chain.ok ? 'audit chain ok' : `audit chain broken at ${chain.brokenAt}`);
        console.log(events.length ? events.map(event => `${event.decision.padEnd(5)} ${event.actorId} ${event.action} ${event.target}`).join('\n') : 'No audit events.');
      }
      return chain.ok ? 0 : 2;
    } finally { journal.close(); }
  }
  if (positionals[0] === 'models') {
    if (!config || !catalog) throw new Error(`models needs an endpoint and key. ${describeSetup()}`);
    const change = values.refresh || !(await catalog.models().catch(() => undefined)) ? await catalog.refresh() : undefined;
    const models = change?.models ?? await catalog.models();
    if (values.json) console.log(JSON.stringify({ endpoint: config.baseUrl, kind: config.kind, models, selected: config.model }, null, 2));
    else {
      console.log(`${config.kind} · ${config.baseUrl} · ${models.length} chat models${change ? ` (refreshed: +${change.added.length} −${change.removed.length})` : ''}`);
      console.log(models.map(id => `  ${id}`).join('\n'));
      console.log(`Using: ${config.model === 'auto' ? 'auto (chosen from this list)' : config.model}`);
    }
    return 0;
  }
  if (!positionals.length || positionals[0] === 'tui') {
    const root = await realpath(positionals[1] ?? '.');
    const journal = new Journal(values.home);
    try {
      const defaultCheck = values.check ?? await guessCheck(root);
      return await runTui({
        input: process.stdin, output: process.stdout, journal, root, workers: Number(values.workers ?? '3'),
        refreshSeconds: Number(process.env.VLYN_MODEL_REFRESH_SECONDS ?? '600'),
        ...(provider ? { provider } : {}),
        ...(coding ? { codingProvider: coding } : {}),
        ...(catalog ? { catalog } : {}),
        ...(defaultCheck ? { defaultCheck } : {}),
      });
    } finally { journal.close(); }
  }
  if (positionals[0] === 'runs' || positionals[0] === 'resume' || positionals[0] === 'auto') {
    const journal = new Journal(values.home);
    try {
      if (positionals[0] === 'runs') {
        const runs = journal.runs();
        console.log(values.json ? JSON.stringify(runs, null, 2) : runs.length ? runs.map(run => `${run.id.slice(0, 8)}  ${run.status.padEnd(11)} ${display(run.goal)}`).join('\n') : 'No runs yet.');
        return 0;
      }
      let runId: string;
      if (positionals[0] === 'resume') {
        const found = positionals[1] ? journal.run(positionals[1]) : journal.runs().find(item => item.status !== 'finished');
        if (!found) throw new Error('No matching unfinished run. Use runs to list them.');
        runId = found.id;
      } else {
        if (!values.goal?.trim()) throw new Error('auto requires --goal');
        needModel('auto');
        const root = await realpath(positionals[1] ?? '.');
        const plan = await planTasks({
          root, goal: values.goal, provider: needModel('auto'), memory: planningMemory(journal, root, values.goal),
          ...(values.check ? { check: values.check } : {}),
        });
        if (values['plan-only']) {
          console.log(values.json ? JSON.stringify(plan, null, 2) : [...plan.tasks.map(task => `${task.id}: ${display(task.task)}`), ...plan.warnings.map(warning => `! ${warning}`)].join('\n'));
          return 0;
        }
        const risks = await preMortem({ tasks: plan.tasks }, needModel('auto'));
        const gate = planGate(risks, { ...(values.proceed ? { proceed: true } : {}) });
        if (!gate.edit) {
          console.error(gate.reason);
          console.error('No files were edited. Pass --proceed to continue.');
          return 1;
        }
        const workers = Number(values.workers ?? '3');
        runId = (await journal.create({ root, goal: values.goal, tasks: plan.tasks, workers })).id;
        if (!values.json) console.error(`Run ${runId.slice(0, 8)} planned with ${plan.tasks.length} tasks. Resume with: vlyn resume ${runId.slice(0, 8)}`);
      }
      const runner = coding ?? needModel('Running tasks');
      const controller = new AbortController();
      process.once('SIGINT', () => { controller.abort(); console.error(`Finishing running tasks, then stopping. Resume later with: vlyn resume ${runId.slice(0, 8)}`); });
      const { run, tasks } = await executeRun(journal, runId, {
        provider: () => runner, signal: controller.signal,
        ...(values['require-sandbox'] ? { requireSandbox: true } : {}),
        ...(values.json ? {} : { onEvent: (event: { message: string }) => console.error(display(event.message)) }),
      });
      console.log(values.json ? JSON.stringify({ run, tasks }, null, 2) : board(run, tasks).join('\n'));
      return run.status === 'finished' && tasks.every(task => task.status === 'completed') ? 0 : 1;
    } finally { journal.close(); }
  }
  const command = positionals[0];
  if (!command) throw new Error('Use plan, run, or status with one workspace');
  const directory = positionals[1] ?? '.';
  if (command === 'graph' || command === 'impact' || command === 'doctor') {
    if (positionals.length > 2) throw new Error(`${command} takes one directory`);
    const format = (values.json ? 'json' : values.format ?? 'text') as GraphFormat;
    if (!['text', 'json', 'mermaid', 'dot'].includes(format)) throw new Error('--format must be text, json, mermaid or dot');
    const output = command === 'graph' ? await graphTool(directory, format)
      : command === 'impact' ? await impactTool(directory, values.file ?? [], values.since)
      : await doctorTool(directory);
    console.log(format === 'json' ? JSON.stringify(output.json, null, 2) : output.text);
    return output.code;
  }
  if (command === 'batch') {
    if (positionals.length > 2 || !values.tasks) throw new Error('batch requires --tasks');
    const batchModel = coding ?? needModel('batch');
    if (values.db || values.task || values.check) throw new Error('Use a task file to specify tasks and checks');
    const workers = Number(values.workers ?? '3');
    const tasks = await readTasks(resolve(values.tasks));
    const report = await runParallel({
      root: directory, tasks, workers, provider: () => batchModel,
      ...(values.json ? {} : { onProgress: (message: string) => console.error(display(message)) }),
    });
    if (values.json) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`Run ${report.id} at ${display(report.directory)} (base ${report.base})`);
      for (const task of report.tasks) console.log(`${task.status.toUpperCase()} ${display(task.task.id)} · ${display(task.worktree)}`);
    }
    return report.tasks.every(task => task.status === 'completed') ? 0 : 1;
  }
  if (command === 'code') {
    if (positionals.length > 2 || !values.task?.trim()) throw new Error('code requires --task');
    const codeModel = coding ?? needModel('code');
    if (values.db || values.workers || values.tasks) throw new Error('--db, --workers and --tasks do not apply to code');
    const result = await runCodingAgent({
      root: directory,
      task: values.task,
      provider: codeModel,
      ...(values.check ? { check: values.check } : {}),
      manifest: manifestFor(directory, { ...(values.check ? { check: values.check } : {}) }),
      ...(values['require-sandbox'] ? { requireSandbox: true } : {}),
      ...(values.json ? {} : { onAction: (message: string) => console.error(display(message)) }),
    });
    if (values.json) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(display(result.summary));
      console.log(`Changed files: ${result.files.length ? result.files.map(display).join(', ') : 'none'}`);
      for (const check of result.checks) console.log(`Check ${display(check.command)}: ${check.stale ? 'stale' : check.exitCode === 0 ? 'passed' : `failed (${check.exitCode ?? 'interrupted'})`}`);
    }
    const lastCheck = result.checks.at(-1);
    const verified = !values.check || (lastCheck && !lastCheck.stale && lastCheck.exitCode === 0);
    return result.completed && verified ? 0 : 1;
  }
  if (values.task !== undefined || values.check !== undefined || values.tasks !== undefined) throw new Error('Coding task options require code or batch');
  if (!['plan', 'run', 'status'].includes(command) || positionals.length > 2) throw new Error('Use plan, run, or status with one workspace');
  if (command !== 'run' && (values.model !== undefined || values.workers !== undefined)) throw new Error('--model and --workers apply to run');
  const workers = Number(values.workers ?? '3');
  if (!Number.isInteger(workers) || workers < 1 || workers > 16) throw new Error('--workers must be an integer from 1 to 16');
  const root = await realpath(directory);
  const dbPath = values.db ? resolve(values.db) : join(root, '.rehearsal.sqlite');
  if (command === 'status' && !existsSync(dbPath)) throw new Error('No stored snapshot. Run plan or run first.');
  const store = new Store(dbPath);
  try {
    let stream: string;
    if (command === 'status') {
      const latest = store.latestStream(root);
      if (!latest) throw new Error('No stored snapshot for this workspace');
      stream = latest;
    } else {
      let workspace = await readWorkspace(root);
      store.observe(workspace);
      if (command === 'run') {
        if (values.model !== undefined) needModel('Model planning');
        for (let pass = 0; pass < 3; pass += 1) {
          let checks = workspace.observation.targets.flatMap(target => target.check ? [target.check] : []);
          if (pass === 0 && values.model && provider && checks.length > 1) {
            try {
              const plan = await planOrder(workspace.observation, checks, provider);
              store.recordPlan(workspace, values.model, plan.actions);
              checks = plan.checks;
            } catch {
              console.error('Model planning unavailable. Running checks in inventory order.');
            }
          }
          const progress: Parameters<typeof runChecks>[4] = values.json ? undefined : (phase, attempt, result) => {
            const check: Check = attempt.check;
            console.error(`${phase === 'started' ? 'Checking' : result?.status ?? 'Finished'} ${display(check.service)} @ ${display(check.revision)}`);
          };
          await runChecks(store, workspace, checks, workers, progress);
          const latest = await readWorkspace(root);
          store.observe(latest);
          if (latest.observation.id === workspace.observation.id) break;
          workspace = latest;
          if (pass === 2) console.error('Inputs continued to change. The report shows the last observed snapshot.');
        }
      }
      stream = workspace.stream;
    }
    const report = store.report(stream);
    if (!report) throw new Error('No compatibility report is available');
    console.log(values.json ? JSON.stringify(report, null, 2) : reportText(report));
    if (command !== 'run') return 0;
    if (report.status === 'incompatible') return 2;
    return report.status === 'compatible' ? 0 : 3;
  } finally {
    store.close();
  }
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(display(error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}

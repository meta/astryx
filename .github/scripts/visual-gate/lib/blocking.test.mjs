// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {describe, expect, it} from 'vitest';

import {main, readBlockingSwitch} from '../blocking.mjs';

import {
  WIDE_SHOT_CAP,
  baselineUpdates,
  blockingSummary,
  capShots,
  decideBlocking,
  representedComponents,
} from './blocking.mjs';

const hash = n => String(n).repeat(64).slice(0, 64);
const shot = (key, n, component = key.split('-')[1]) => [
  key,
  {sha256: hash(n), component},
];
const manifestOf = (...entries) => ({shots: Object.fromEntries(entries)});
const verdictOf = (...keys) => ({
  changes: keys.map(key => ({key, component: 'X', diffPixels: 10})),
});

describe('decideBlocking (spec:AST-030 FR12)', () => {
  const base = manifestOf(shot('core-a--x__l', 1), shot('core-b--x__l', 1));

  it("fails a shot the pull request's own change moves", () => {
    const decision = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 2)),
      updatedBaselines: baselineUpdates(base, base),
      mainReport: null,
    });
    expect(decision.blocks).toBe(true);
    expect(decision.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
  });

  it('fails a shot that still differs from the baseline the pull request updates, and lists the update for the report only', () => {
    // The check compares against the head's baseline: a shot that matched its
    // updated baseline would not be changed at all.
    const head = manifestOf(shot('core-a--x__l', 2), shot('core-b--x__l', 1));
    const decision = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 3)),
      updatedBaselines: baselineUpdates(base, head),
      mainReport: null,
    });
    expect(decision.blocks).toBe(true);
    expect(decision.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
    expect(decision.baselineUpdated.map(entry => entry.key)).toEqual([
      'core-a--x__l',
    ]);
    // A shot whose updated baseline it matches is not in the verdict's changes.
    const matched = decideBlocking({
      verdict: {changes: []},
      manifest: manifestOf(shot('core-a--x__l', 2)),
      updatedBaselines: baselineUpdates(base, head),
      mainReport: null,
    });
    expect(matched.blocks).toBe(false);
  });

  it('reports drift already on main with the same new image, and fails it moved to a different image', () => {
    const mainReport = {
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 7)),
    };
    const same = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 7)),
      updatedBaselines: new Set(),
      mainReport,
    });
    expect(same.blocks).toBe(false);
    expect(same.mainDrift.map(entry => entry.key)).toEqual(['core-a--x__l']);
    // A shot the pull request re-baselines, while its render keeps the image
    // main's report lists, still differs from its own baseline: its own.
    const rebaselined = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 7)),
      updatedBaselines: new Set(['core-a--x__l']),
      mainReport,
    });
    expect(rebaselined.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
    const different = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 8)),
      updatedBaselines: new Set(),
      mainReport,
    });
    expect(different.blocks).toBe(true);
    expect(different.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
  });

  it('reports a shot the pull request leaves alone, captured as the image main re-baselined it to after the branch point: a main merge picks it up', () => {
    // The branch merged main after main's commit moved the shot, but before
    // main's baseline refresh for it: main's latest report no longer lists the
    // shot, and the head's baseline is the branch point's old image.
    const branchPoint = manifestOf(shot('core-a--x__l', 1));
    const mainBaseline = manifestOf(shot('core-a--x__l', 7));
    const decide = (
      image,
      {updated = new Set(), base = branchPoint, main = mainBaseline} = {},
    ) =>
      decideBlocking({
        verdict: verdictOf('core-a--x__l'),
        manifest: manifestOf(shot('core-a--x__l', image)),
        updatedBaselines: updated,
        mainReport: {verdict: {changes: []}, manifest: manifestOf()},
        mainBaseline: main,
        baseBaseline: base,
      });
    const refreshed = decide(7);
    expect(refreshed.blocks).toBe(false);
    expect(refreshed.mainBaselined.map(entry => entry.key)).toEqual([
      'core-a--x__l',
    ]);
    expect(blockingSummary(refreshed, {enforced: true})).toContain(
      '`main` accepted this image for these shots after the branch point; merge `main` to pick up its current baselines (1):',
    );
    // A different image from main's new baseline is the pull request's own.
    expect(decide(8).own.map(entry => entry.key)).toEqual(['core-a--x__l']);
    // A pull request that updates this baseline itself, while its render keeps
    // main's image, still differs from its own baseline: its own.
    expect(decide(7, {updated: new Set(['core-a--x__l'])}).own).toHaveLength(1);
    // main did not re-baseline the shot after the branch point: its own.
    expect(
      decide(7, {base: manifestOf(shot('core-a--x__l', 7))}).own,
    ).toHaveLength(1);
    // Without the branch point's or main's baseline, or for a shot main's
    // baseline lacks, nothing counts as main's.
    expect(decide(7, {base: null}).own).toHaveLength(1);
    for (const main of [null, manifestOf()])
      expect(decide(7, {main}).own).toHaveLength(1);
  });

  it('reports a shot captured as an image main accepted after the branch point and then replaced, but blocks one the branch already moved past', () => {
    // main accepted image 7 after the branch point, then replaced it with 9.
    // A branch that has not merged main still renders 7.
    const decide = (image, {base = manifestOf(shot('core-a--x__l', 1))} = {}) =>
      decideBlocking({
        verdict: verdictOf('core-a--x__l'),
        manifest: manifestOf(shot('core-a--x__l', image)),
        updatedBaselines: new Set(),
        mainReport: {verdict: {changes: []}, manifest: manifestOf()},
        mainBaseline: manifestOf(shot('core-a--x__l', 9)),
        baseBaseline: base,
        mainHistory: [manifestOf(shot('core-a--x__l', 7))],
      });
    expect(decide(7).blocks).toBe(false);
    expect(decide(7).mainBaselined.map(entry => entry.key)).toEqual([
      'core-a--x__l',
    ]);
    // An image main never accepted is the pull request's own.
    expect(decide(8).own.map(entry => entry.key)).toEqual(['core-a--x__l']);
    // A branch that already holds main's newest image and renders the middle
    // one has regressed: main's history after its branch point has no 7.
    const regressed = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 7)),
      updatedBaselines: new Set(),
      mainReport: {verdict: {changes: []}, manifest: manifestOf()},
      mainBaseline: manifestOf(shot('core-a--x__l', 9)),
      baseBaseline: manifestOf(shot('core-a--x__l', 9)),
      mainHistory: [],
    });
    expect(regressed.blocks).toBe(true);
    expect(regressed.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
  });

  it("counts a shot main did not change as the pull request's own, and, without a report, every shot main did not re-baseline after the branch point", () => {
    const mainReport = {
      verdict: verdictOf('core-b--x__l'),
      manifest: manifestOf(shot('core-b--x__l', 7)),
    };
    const decision = decideBlocking({
      verdict: verdictOf('core-a--x__l'),
      manifest: manifestOf(shot('core-a--x__l', 7)),
      updatedBaselines: new Set(),
      mainReport,
    });
    expect(decision.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
    expect(decision.mainReportRead).toBe(true);
    const unread = decideBlocking({
      verdict: verdictOf('core-b--x__l'),
      manifest: manifestOf(shot('core-b--x__l', 7)),
      updatedBaselines: new Set(),
      mainReport: null,
    });
    expect(unread.own).toHaveLength(1);
    expect(blockingSummary(unread, {enforced: false})).toContain(
      '**main report unreadable:**',
    );
  });

  it('carries the shots beyond the cap as reported only', () => {
    const decision = decideBlocking({
      verdict: {changes: [], context: {beyondCap: ['core-z--x__l']}},
      manifest: manifestOf(),
      updatedBaselines: new Set(),
      mainReport: null,
    });
    expect(decision.blocks).toBe(false);
    expect(blockingSummary(decision, {enforced: true})).toContain(
      '`core-z--x__l`',
    );
  });
});

describe('capShots (spec:AST-030 FR12 wide pull requests)', () => {
  const shots = (component, n) =>
    Array.from({length: n}, (_, i) => ({
      key: `core-${component.toLowerCase()}--s${i}__l`,
      component,
    }));

  it('checks a wide pull request within the cap, most affected component first, and names the rest', () => {
    const plan = [
      ...shots('Low', 70),
      ...shots('Top', 80),
      ...shots('Mid', 30),
    ];
    const {shots: kept, beyondCap} = capShots(
      plan,
      ['Top', 'Mid', 'Low'],
      WIDE_SHOT_CAP,
    );
    expect(kept).toHaveLength(120);
    expect(kept.slice(0, 80).every(s => s.component === 'Top')).toBe(true);
    expect(kept.slice(80, 110).every(s => s.component === 'Mid')).toBe(true);
    expect(kept.slice(110).every(s => s.component === 'Low')).toBe(true);
    expect(beyondCap).toHaveLength(60);
    expect(beyondCap[0]).toBe('core-low--s10__l');
  });

  it('keeps a plan within the cap whole, and puts unranked components last', () => {
    const {shots: kept, beyondCap} = capShots(
      [...shots('Other', 2), ...shots('Top', 3)],
      ['Top'],
      WIDE_SHOT_CAP,
    );
    expect(kept.map(s => s.component)).toEqual([
      'Top',
      'Top',
      'Top',
      'Other',
      'Other',
    ]);
    expect(beyondCap).toEqual([]);
  });

  it('refuses a cap that is not a positive whole number', () => {
    expect(() => capShots([], [], 0)).toThrow(/positive whole number/);
  });
});

describe('blocking.mjs', () => {
  // Every main-side input is readable unless a case drops it (`drop`), so an
  // own change blocks; `capture` passes the capture step's outcome.
  const run = (
    config,
    {
      mainDrift = false,
      mainBaseline = null,
      drop = [],
      capture = undefined,
      verdict = undefined,
      out = 'blocking.json',
    } = {},
  ) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visual-blocking-'));
    try {
      const write = (name, value) =>
        fs.writeFileSync(path.join(dir, name), JSON.stringify(value));
      if (verdict === undefined)
        write('verdict.json', verdictOf('core-a--x__l'));
      else if (verdict !== null)
        fs.writeFileSync(path.join(dir, 'verdict.json'), verdict);
      write('manifest.json', manifestOf(shot('core-a--x__l', 2)));
      if (!drop.includes('base'))
        write('base.json', manifestOf(shot('core-a--x__l', 1)));
      if (!drop.includes('head'))
        write('head.json', manifestOf(shot('core-a--x__l', 1)));
      fs.mkdirSync(path.join(dir, 'main'));
      fs.mkdirSync(path.join(dir, 'history'));
      if (drop.includes('history'))
        fs.writeFileSync(path.join(dir, 'history', '.unreadable'), '');
      if (config !== undefined) write('config.json', config);
      if (!drop.includes('main-baseline'))
        write(
          'main-baseline.json',
          mainBaseline ?? manifestOf(shot('core-a--x__l', 1)),
        );
      if (!mainDrift && !drop.includes('report')) {
        write('main/verdict.json', {changes: []});
        write('main/manifest.json', manifestOf());
      }
      if (mainDrift) {
        fs.writeFileSync(
          path.join(dir, 'main', 'verdict.json'),
          JSON.stringify(verdictOf('core-a--x__l')),
        );
        fs.writeFileSync(
          path.join(dir, 'main', 'manifest.json'),
          JSON.stringify(manifestOf(shot('core-a--x__l', 2))),
        );
      }
      fs.writeFileSync(path.join(dir, 'out.txt'), '');
      const code = main(
        [
          '--verdict',
          path.join(dir, 'verdict.json'),
          '--manifest',
          path.join(dir, 'manifest.json'),
          '--base-baseline',
          path.join(dir, 'base.json'),
          '--head-baseline',
          path.join(dir, 'head.json'),
          '--main-report',
          path.join(dir, 'main'),
          '--main-baseline',
          path.join(dir, 'main-baseline.json'),
          '--main-history',
          path.join(dir, 'history'),
          '--base-config',
          path.join(dir, 'config.json'),
          ...(capture === undefined ? [] : ['--capture-outcome', capture]),
          '--out',
          path.join(dir, out),
        ],
        {GITHUB_OUTPUT: path.join(dir, 'out.txt')},
      );
      return {
        code,
        // The blocks line only; the reason line is asserted on its own.
        output: fs
          .readFileSync(path.join(dir, 'out.txt'), 'utf8')
          .split('\n')
          .filter(line => line.startsWith('blocks='))
          .map(line => `${line}\n`)
          .join(''),
        reason:
          fs
            .readFileSync(path.join(dir, 'out.txt'), 'utf8')
            .split('\n')
            .find(line => line.startsWith('reason='))
            ?.slice('reason='.length) ?? null,
        record: fs.existsSync(path.join(dir, out))
          ? JSON.parse(fs.readFileSync(path.join(dir, out), 'utf8'))
          : null,
      };
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  };

  it("reports only when it cannot read main's side: the merge-base baseline, the base tip's baseline, main's baseline history or main's report", () => {
    for (const input of ['base', 'main-baseline', 'history', 'report']) {
      const r = run({prBlocksOwnChanges: true}, {drop: [input]});
      expect(r.output, input).toBe('blocks=false\n');
      // test reads the reason too: a run that decides nothing names none.
      expect(r.reason, input).toBe('none');
      expect(r.record.failures.own, input).toEqual([]);
      expect(r.record.failures.main, input).toHaveLength(1);
    }
    // The summary says so loudly, and blocks nothing.
    const record = run({prBlocksOwnChanges: true}, {drop: ['report']}).record;
    const summary = blockingSummary(record, {
      enforced: true,
      failures: record.failures,
    });
    expect(summary).toContain(
      "**Report only: the gate could not read `main`'s side**",
    );
    // It never also says those shots fail.
    expect(summary).not.toContain('fail the visual check');
    expect(summary).toContain('this run fails none of them');
    expect(summary).toContain('**main report unreadable:**');
  });

  it("fails on its own side's failed reads: a failed capture, an unreadable verdict, a shot that failed to render, or its own baseline", () => {
    const cases = {
      'failed capture, no verdict': {capture: 'failure', verdict: null},
      // An earlier pr-visual step failed (the Storybook artifact, say), so the
      // capture never started: the required test check still goes red.
      'capture never started': {capture: 'skipped', verdict: null},
      'unreadable verdict': {capture: 'success', verdict: '{not json'},
      'failed shot': {verdict: JSON.stringify({status: 'failed', changes: []})},
      'unreadable head baseline': {drop: ['head']},
    };
    for (const [name, options] of Object.entries(cases)) {
      const r = run({prBlocksOwnChanges: true}, options);
      expect(r.output, name).toBe('blocks=true\n');
    }
    // Each says the run is incomplete, never that it moves screenshots.
    const skipped = run(
      {prBlocksOwnChanges: true},
      {capture: 'skipped', verdict: null},
    );
    expect(skipped.record.reason).toBe('incomplete');
    expect(skipped.record.failures.own[0]).toContain('never started');
    expect(run({prBlocksOwnChanges: true}).record.reason).toBe('own-change');
    // Its own failure blocks even when main's side cannot be read either, and
    // the summary then never says the run reports only.
    const both = run(
      {prBlocksOwnChanges: true},
      {capture: 'failure', verdict: null, drop: ['report']},
    ).record;
    const bothSummary = blockingSummary(both, {
      enforced: true,
      failures: both.failures,
    });
    expect(bothSummary).not.toContain('reports only');
    expect(bothSummary).toContain(
      "this pull request's own visual run is incomplete",
    );
    // With blocking off, the summary never says the run fails.
    const off = run(
      {prBlocksOwnChanges: false},
      {capture: 'failure', verdict: null, drop: ['report']},
    ).record;
    expect(
      blockingSummary(off, {enforced: false, failures: off.failures}),
    ).not.toContain('the run still fails');
    // A capture that never started leaves no .visual-run folder: the record
    // is still written.
    const nested = run(
      {prBlocksOwnChanges: true},
      {capture: 'skipped', verdict: null, out: 'missing/dir/blocking.json'},
    );
    expect(nested.record.reason).toBe('incomplete');
    expect(
      run(
        {prBlocksOwnChanges: true},
        {capture: 'failure', verdict: null, drop: ['report']},
      ).output,
    ).toBe('blocks=true\n');
    // A capture that succeeded and planned no shots has nothing to decide.
    const empty = run(
      {prBlocksOwnChanges: true},
      {capture: 'success', verdict: null},
    );
    expect(empty.output).toBe('blocks=false\n');
    // It still names a reason, so test never reads an empty one.
    expect(empty.reason).toBe('none');
  });

  it("outputs blocks=true for an own change only while the base's config turns blocking on, and always exits 0", () => {
    const on = run({prBlocksOwnChanges: true});
    expect(on).toMatchObject({code: 0, output: 'blocks=true\n'});
    expect(on.record.own.map(entry => entry.key)).toEqual(['core-a--x__l']);
    expect(run({prBlocksOwnChanges: false}).output).toBe('blocks=false\n');
    // An unreadable base config leaves blocking off.
    expect(run(undefined).output).toBe('blocks=false\n');
  });

  it("outputs blocks=false for a shot captured as main's current baseline image", () => {
    const record = run(
      {prBlocksOwnChanges: true},
      {mainBaseline: manifestOf(shot('core-a--x__l', 2))},
    );
    expect(record.output).toBe('blocks=false\n');
    expect(record.record.mainBaselined.map(entry => entry.key)).toEqual([
      'core-a--x__l',
    ]);
  });

  it("outputs blocks=false for drift main's report shows with the same image", () => {
    expect(run({prBlocksOwnChanges: true}, {mainDrift: true}).output).toBe(
      'blocks=false\n',
    );
  });
});

describe('an unreadable blocking switch (spec:AST-030 FR12)', () => {
  const withFile = (contents, fn) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visual-switch-'));
    try {
      const file = path.join(dir, 'config.json');
      if (contents != null) fs.writeFileSync(file, contents);
      return fn(file);
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  };

  it('reads on and off, and names a failed download or malformed JSON as unreadable', () => {
    expect(
      withFile('{"prBlocksOwnChanges": true}', readBlockingSwitch),
    ).toEqual({enforced: true, unreadable: null});
    expect(
      withFile('{"prBlocksOwnChanges": false}', readBlockingSwitch),
    ).toEqual({enforced: false, unreadable: null});
    expect(withFile(null, readBlockingSwitch)).toEqual({
      enforced: false,
      unreadable:
        "curl failed: the base's visual-gate.config.json could not be downloaded",
    });
    // Malformed JSON, two documents and a value that is not an object all
    // read as unreadable, as the test job's JSON.parse read does.
    for (const contents of [
      '{"prBlocksOwnChanges": tru',
      '{"prBlocksOwnChanges": true}\n{"prBlocksOwnChanges": false}',
      '[]',
      'true',
    ])
      expect(withFile(contents, readBlockingSwitch), contents).toEqual({
        enforced: false,
        unreadable:
          "parse failed: the base's visual-gate.config.json is not one JSON object",
      });
  });

  it('says "if blocking is on" for an incomplete own run whose main report is unreadable, under an unreadable switch', () => {
    const summary = blockingSummary(
      {
        ...decideBlocking({
          verdict: {changes: []},
          manifest: manifestOf(),
          updatedBaselines: new Set(),
          mainReport: null,
        }),
        mainReportRead: false,
      },
      {
        enforced: false,
        failures: {
          own: ['the capture failed'],
          main: ["main's latest green release report"],
        },
        switchUnreadable:
          "curl failed: the base's visual-gate.config.json could not be downloaded",
      },
    );
    expect(summary).toContain('which fails the check if blocking is on.');
    expect(summary).not.toContain('once it blocks');
  });

  it('blocks nothing, warns, and never says "blocking is off" when the switch cannot be read', () => {
    for (const contents of [null, '{"prBlocksOwnChanges": tru']) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visual-switch-run-'));
      const logged = [];
      const log = console.log;
      const write = process.stdout.write;
      console.log = line => logged.push(String(line));
      process.stdout.write = chunk => (logged.push(String(chunk)), true);
      try {
        const put = (name, value) =>
          fs.writeFileSync(path.join(dir, name), JSON.stringify(value));
        put('verdict.json', verdictOf('core-a--x__l'));
        put('manifest.json', manifestOf(shot('core-a--x__l', 2)));
        put('base.json', manifestOf(shot('core-a--x__l', 1)));
        put('head.json', manifestOf(shot('core-a--x__l', 1)));
        put('main-baseline.json', manifestOf(shot('core-a--x__l', 1)));
        fs.mkdirSync(path.join(dir, 'main'));
        put('main/verdict.json', {changes: []});
        put('main/manifest.json', manifestOf());
        if (contents != null)
          fs.writeFileSync(path.join(dir, 'config.json'), contents);
        fs.writeFileSync(path.join(dir, 'out.txt'), '');
        main(
          [
            ...['verdict', 'manifest'].flatMap(name => [
              `--${name}`,
              path.join(dir, `${name}.json`),
            ]),
            '--base-baseline',
            path.join(dir, 'base.json'),
            '--head-baseline',
            path.join(dir, 'head.json'),
            '--main-report',
            path.join(dir, 'main'),
            '--main-baseline',
            path.join(dir, 'main-baseline.json'),
            '--base-config',
            path.join(dir, 'config.json'),
            '--out',
            path.join(dir, 'blocking.json'),
          ],
          {GITHUB_OUTPUT: path.join(dir, 'out.txt')},
        );
        const out = fs.readFileSync(path.join(dir, 'out.txt'), 'utf8');
        const tool = contents == null ? 'curl failed' : 'parse failed';
        // An own screenshot move, but the run cannot tell whether it blocks.
        expect(out, tool).toContain('blocks=false\n');
        expect(
          logged.some(line =>
            line.startsWith(
              `::warning title=Visual blocking state unreadable::Blocking state unreadable (${tool}`,
            ),
          ),
          tool,
        ).toBe(true);
        const text = logged.join('');
        expect(text, tool).toContain(`**Blocking state unreadable** (${tool}`);
        expect(text, tool).toContain('this run reports only');
        expect(text, tool).toContain(
          'would fail the visual check if blocking is on',
        );
        expect(text, tool).not.toContain('once it blocks');
        expect(text, tool).not.toContain('blocking is off');
        const record = JSON.parse(
          fs.readFileSync(path.join(dir, 'blocking.json'), 'utf8'),
        );
        expect(record.switchUnreadable, tool).toMatch(new RegExp(`^${tool}`));
      } finally {
        console.log = log;
        process.stdout.write = write;
        fs.rmSync(dir, {recursive: true, force: true});
      }
    }
  });
});

describe('representedComponents (spec:AST-030 FR12 wide pull requests)', () => {
  it('keeps the ranked components with a stable story, in rank order, and names the rest', () => {
    const representatives = new Map([
      ['Table', {}],
      ['Button', {}],
      ['Avatar', {}],
    ]);
    expect(
      representedComponents(
        ['Table', 'Stack', 'Avatar', 'Button'],
        representatives,
      ),
    ).toEqual({
      components: ['Table', 'Avatar', 'Button'],
      dropped: ['Stack'],
    });
  });
});

describe('an unknown base baseline (spec:AST-030 FR12)', () => {
  it('credits no baseline update, rather than every head shot', () => {
    expect(
      baselineUpdates(null, {shots: {a: {sha256: 'x'}, b: {sha256: 'y'}}}),
    ).toEqual(new Set());
  });

  it('says so in the summary', () => {
    const decision = {
      own: [],
      mainDrift: [],
      baselineUpdated: [],
      beyondCap: [],
      blocks: false,
    };
    expect(
      blockingSummary(decision, {enforced: false, baseUnreadable: true}),
    ).toContain('**Base baseline unreadable:**');
    expect(blockingSummary(decision, {enforced: false})).not.toContain(
      'Base baseline unreadable',
    );
  });
});

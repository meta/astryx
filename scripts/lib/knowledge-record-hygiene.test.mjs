// Copyright (c) Meta Platforms, Inc. and affiliates.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  BASELINE_PATH,
  findPullRequestReferences,
  findRecordHygiene,
  findUnnamedDeciders,
  recordHygieneProblems,
} from './knowledge-record-hygiene.mjs';

const FRONT = '---\nid: spec:AST-900\nauthority: current\n---\n';

describe('findPullRequestReferences', () => {
  it('finds every reference form the check names', () => {
    const forms = [
      'See #14246.',
      'See #1234.',
      'See issue #42.',
      'See issues #42 and #43.',
      'See issue 1234.',
      'See PR: 5555.',
      'See PR (5555).',
      'See issue: #12.',
      'See pull request: 14246.',
      'See PR \u2013 5555.',
      '_See PR 1234_',
      '_See #1234_',
      'See PR123.',
      'See \`https://github.com/meta/astryx/pull/14246\`.',
      'See "https://github.com/meta/astryx/pull/14246".',
      'See **https://github.com/meta/astryx/pull/14246**.',
      'See [the change](https://www.github.com/meta/astryx/pull/14246).',
      'See PRs 5555 and 5682.',
      'See pull requests 5555 and 5682.',
      'See https://github.com/meta/astryx/pull/14246.',
      'See meta/astryx/pull/14246.',
      'See https://github.com/other/repo/issues/12.',
      'See meta/astryx#14246.',
      'See astryx#14246.',
      'As PR 5800 showed.',
      'See PR#14246.',
      'See PR-14246.',
      'See pull request 14246.',
      'Issue 14246 tracks the gap.',
    ];
    const hits = findPullRequestReferences(`${FRONT}${forms.join('\n')}\n`);
    expect(hits.map(hit => hit.text)).toEqual(forms);
  });

  it('skips front matter, fenced code, code spans, colors and heading anchors', () => {
    const hits = findPullRequestReferences(
      `---\nnote: '#12345'\n---\nNeutral \`#777777\`, short \`#0000\`, \`#812\`, color #fff, #333, #000 and #0008, rubric item PR1, the hook issues 2 requests per frame, link [INV3](#inv3).\n\`\`\`\n#14246\n\`\`\`\n`,
    );
    expect(hits).toEqual([]);
  });
});

describe('findUnnamedDeciders', () => {
  const owners = new Set(['cixzhang', 'vjeux', 'ernestt', 'josephfarina']);

  it('accepts a line that names an account anywhere in its value', () => {
    const hits = findUnnamedDeciders(
      [
        FRONT.trimEnd(),
        '**Decider:** cixzhang, 2026-10-22',
        '**Decider:** ernestt, 2026-11-03',
        '**Decider:** `newperson`, `2026-12-06 05:17 PT`',
        '**Decider:** @newperson, 2026-11-03',
        '**Deciders:** cixzhang and vjeux, 2026-11-01',
        '**Decider:** `cixzhang` (owner), 2026-11-02',
        '**Decider:** design system lead, accessibility, `josephfarina`, 2026-11-04',
        '**Decider:** Cindy Zhang (`cixzhang`), 2026-11-05',
        '**Decider:** `cixzhang` on 2026-11-06',
      ].join('\n') + '\n',
      owners,
    );
    expect(hits).toEqual([]);
  });

  it('refuses a role, a bare name, a ruling, and labels in every form', () => {
    const lines = [
      '**Decider:** Specs consistency ruling, `2026-12-05`',
      '**Decider:** the Chief with the release owner, `2026-11-05`',
      '**Decider:** Cindy, 2026-10-03',
      '- Decider: owner, 2026-10-04',
      '1. **Decider:** maintainers, 2026-10-05',
      '**Second amendment decider:** the release owner, 2026-10-06',
      '**Reference:** `x/DEC-1` **Decider:** maintainers, 2026-10-07',
      '**Decider:** handle, 2026-10-08',
      '**Decider:** Specs consistency ruling, `2026-11-09`, applying `DEC-18`',
      '**Decider:** release owner (`AST-030`)',
      'The rule holds. **Decider:** Specs consistency ruling, 2026-12-07.',
      '| DEC-9 | **Decider:** maintainers | 2026-12-07 |',
      '**Co-decider:** the release owner, 2026-12-07',
      '**Decider:** Specs consistency ruling, <2026-12-07>',
      '**DECIDER:** maintainers, 2026-12-07',
    ];
    const hits = findUnnamedDeciders(`${FRONT}${lines.join('\n')}\n`, owners);
    expect(hits.map(hit => hit.text)).toEqual(lines);
  });

  it('leaves pending and proposed lines and prose that mentions a decider alone', () => {
    const hits = findUnnamedDeciders(
      `${FRONT}**Decider:** pending owner review\n**Decider:** proposed by \`vjeux\`\nThe original decider: the account the line names.\n- **the original decider** is the account the line names.\nEvery DEC ends with a \`**Decider:**\` line that names its account.\n**Decider:** \`<login>\`, \`<date>\`\n`,
      owners,
    );
    expect(hits).toEqual([]);
  });
});

describe('findRecordHygiene', () => {
  it('reads no status on a Decider line, pending or not', () => {
    const kinds = findRecordHygiene(
      `${FRONT}**Decider:** pending owner review\n**Decider:** \`cixzhang\`, pending owner review\nImplementation pending for FR2.\n`,
    ).map(hit => [hit.kind, hit.line]);
    expect(kinds).toEqual([['status', 7]]);
  });

  it('fails only the phrases in its failing list and warns on the rest', () => {
    const hits = findRecordHygiene(
      `${FRONT}The exit animation lands before focus moves to the opener.\n\nIf the exit animation has not started, Escape removes the layer at once.\n\nThe module is not yet implemented.\n\nTable adopts it first.\n\nImplementation pending for FR2.\n\nThe rest waits on a follow-up pull request.\n\nThe rest waits on _follow-up work_.\n\n_Implementation pending for FR2._\n`,
    ).map(hit => [hit.detail, hit.warning]);
    expect(hits).toEqual([
      ['lands before', true],
      ['has not started', true],
      ['not yet implemented', true],
      ['adopts it first', true],
      ['implementation pending', false],
      ['follow-up pull request', false],
      ['follow-up work', false],
      ['implementation pending', false],
    ]);
  });
});

describe('recordHygieneProblems', () => {
  function tree(record, baseline) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hygiene-'));
    fs.mkdirSync(path.join(root, 'docs/specs/AST-900'), {recursive: true});
    fs.writeFileSync(path.join(root, 'docs/specs/AST-900/spec.md'), record);
    fs.mkdirSync(path.join(root, 'scripts'), {recursive: true});
    if (baseline)
      fs.writeFileSync(
        path.join(root, BASELINE_PATH),
        JSON.stringify(baseline),
      );
    return root;
  }
  const file = 'docs/specs/AST-900/spec.md';

  it('fails a finding the baseline does not hold', () => {
    const root = tree(`${FRONT}See #14246.\n`);
    expect(recordHygieneProblems(root, [file]).problems).toEqual([
      expect.stringContaining(
        'docs/specs/AST-900/spec.md:5: names a pull request',
      ),
    ]);
  });

  it('passes a baselined finding, also when its line moves', () => {
    const root = tree(`${FRONT}\nIntro.\nSee #14246.\n`, [
      {path: file, kind: 'pr-reference', text: 'See #14246.'},
    ]);
    expect(recordHygieneProblems(root, [file]).problems).toEqual([]);
  });

  it('reads design owners from DESIGNOWNERS', () => {
    const root = tree(`${FRONT}**Decider:** ernestt, 2026-11-03\n`);
    fs.mkdirSync(path.join(root, '.github'), {recursive: true});
    fs.writeFileSync(path.join(root, '.github/DESIGNOWNERS'), '* @ernestt\n');
    expect(recordHygieneProblems(root, [file]).problems).toEqual([]);
  });

  it('fails a baseline entry the base revision lacks, so the baseline cannot grow', () => {
    const root = tree(`${FRONT}See #14246.\n`, [
      {path: file, kind: 'pr-reference', text: 'See #14246.'},
    ]);
    expect(recordHygieneProblems(root, [file], []).problems).toEqual([
      expect.stringContaining('is new against the base revision'),
    ]);
  });

  it('reads theme and package records too, and never a plan', () => {
    const root = tree(`${FRONT}Clean.\n`);
    fs.mkdirSync(path.join(root, 'packages/charts/specs'), {recursive: true});
    fs.writeFileSync(
      path.join(root, 'packages/charts/specs/axis.md'),
      `${FRONT}See #14246.\n`,
    );
    fs.mkdirSync(path.join(root, 'packages/themes/stone'), {recursive: true});
    fs.writeFileSync(
      path.join(root, 'packages/themes/stone/stone.spec.md'),
      `${FRONT}See #14246.\n`,
    );
    fs.writeFileSync(
      path.join(root, 'docs/specs/AST-900/plan.md'),
      `${FRONT}See #14246.\n`,
    );
    expect(
      recordHygieneProblems(root, [
        file,
        'packages/themes/stone/stone.spec.md',
        'packages/charts/specs/axis.md',
        'docs/specs/AST-900/plan.md',
      ]).problems,
    ).toEqual([
      expect.stringContaining('packages/themes/stone/stone.spec.md:5'),
      expect.stringContaining('packages/charts/specs/axis.md:5'),
    ]);
  });

  it('fails a baseline entry that no longer occurs, so the baseline shrinks', () => {
    const root = tree(`${FRONT}Clean.\n`, [
      {path: file, kind: 'pr-reference', text: 'See #14246.'},
    ]);
    expect(recordHygieneProblems(root, [file]).problems).toEqual([
      expect.stringContaining('no longer occurs; delete it from the baseline'),
    ]);
  });
});

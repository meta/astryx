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
  it('finds a number, pull and issue URLs of any repository, owner/astryx#N, astryx#N and PR#N', () => {
    const hits = findPullRequestReferences(
      `${FRONT}See #14246.\nSee https://github.com/meta/astryx/pull/14246.\nAs PR 5800 showed.\nSee meta/astryx#14246.\nSee astryx#14246.\nSee PR#14246.\nSee https://github.com/other/repo/issues/12.\n`,
    );
    expect(hits.map(hit => hit.line)).toEqual([5, 6, 7, 8, 9, 10, 11]);
  });

  it('skips colors, anchors, fenced code and the front matter', () => {
    const hits = findPullRequestReferences(
      `---\nnote: '#12345'\n---\nNeutral \`#777777\`, short \`#0000\`, link [INV3](#inv3).\n\`\`\`\n#14246\n\`\`\`\n`,
    );
    expect(hits).toEqual([]);
  });
});

describe('findUnnamedDeciders', () => {
  const owners = new Set(['cixzhang', 'vjeux', 'ernestt']);

  it('accepts a quoted, @-prefixed or owner-file login, joined deciders and a role in parentheses', () => {
    const hits = findUnnamedDeciders(
      `${FRONT}**Decider:** cixzhang, 2026-10-22\n**Decider:** ernestt, 2026-11-03\n**Decider:** \`josephfarina\`, \`2026-12-06 05:17 PT\`\n**Decider:** @ernestt, 2026-11-03\n**Deciders:** cixzhang and vjeux, 2026-11-01\n**Decider:** \`cixzhang\` (owner), 2026-11-02\n`,
      owners,
    );
    expect(hits).toEqual([]);
  });

  it('refuses a role, a bare name, an agent ruling, a plain list item and one after a Reference', () => {
    const hits = findUnnamedDeciders(
      `${FRONT}**Decider:** Specs consistency ruling, \`2026-12-05\`\n**Decider:** the Chief with the release owner, \`2026-11-05\`\n**Decider:** Cindy, 2026-10-03\n- Decider: owner, 2026-10-04\n**Reference:** \`x/DEC-1\` **Decider:** maintainers, 2026-10-05\n`,
      owners,
    );
    expect(hits.map(hit => hit.line)).toEqual([5, 6, 7, 8, 9]);
  });

  it('leaves pending and proposed Decider lines and prose alone', () => {
    const hits = findUnnamedDeciders(
      `${FRONT}**Decider:** pending owner review\n**Decider:** proposed by \`vjeux\`\n- **the original decider** is the account the line names.\n`,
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

  it('warns, and does not fail, on a status phrase that can describe behavior', () => {
    const hits = findRecordHygiene(
      `${FRONT}The exit animation lands before focus moves to the opener.\nDuring phase 1 of the gesture, the sheet follows the finger.\nThe module is not yet implemented.\n`,
    ).map(hit => [hit.detail, hit.warning]);
    expect(hits).toEqual([
      ['lands before', true],
      ['phase 1', true],
      ['not yet implemented', false],
    ]);
  });

  it('reads prose that mentions a decider as prose', () => {
    expect(
      findUnnamedDeciders(
        `${FRONT}The original decider: the account the line names.\n`,
      ),
    ).toEqual([]);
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
        'docs/specs/AST-900/plan.md',
      ]).problems,
    ).toEqual([
      expect.stringContaining('packages/themes/stone/stone.spec.md:5'),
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

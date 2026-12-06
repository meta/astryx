// Copyright (c) Meta Platforms, Inc. and affiliates.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  BASELINE_PATH,
  findPullRequestReferences,
  findUnnamedDeciders,
  recordHygieneProblems,
} from './knowledge-record-hygiene.mjs';

const FRONT = '---\nid: spec:AST-900\nauthority: current\n---\n';

describe('findPullRequestReferences', () => {
  it('finds a number, a pull request URL and "PR 1234"', () => {
    const hits = findPullRequestReferences(
      `${FRONT}See #14246.\nSee https://github.com/meta/astryx/pull/14246.\nAs PR 5800 showed.\n`,
    );
    expect(hits.map(hit => hit.line)).toEqual([5, 6, 7]);
  });

  it('skips colors, anchors, fenced code and the front matter', () => {
    const hits = findPullRequestReferences(
      `---\nnote: '#12345'\n---\nNeutral \`#777777\`, link [INV3](#inv3).\n\`\`\`\n#14246\n\`\`\`\n`,
    );
    expect(hits).toEqual([]);
  });
});

describe('findUnnamedDeciders', () => {
  it('accepts a login, bare, quoted or @-prefixed, and joined deciders', () => {
    const hits = findUnnamedDeciders(
      `${FRONT}**Decider:** cixzhang, 2026-10-22\n**Decider:** \`cixzhang\`, \`2026-12-06 05:17 PT\`\n**Decider:** @ernestt, 2026-11-03\n**Deciders:** cixzhang and vjeux, 2026-11-01\n`,
    );
    expect(hits).toEqual([]);
  });

  it('refuses a role, a name or an agent ruling', () => {
    const hits = findUnnamedDeciders(
      `${FRONT}**Decider:** Specs consistency ruling, \`2026-12-05\`\n**Decider:** the Chief with the release owner, \`2026-11-05\`\n**Decider:** Cindy Zhang, 2026-10-03\n`,
    );
    expect(hits.map(hit => hit.line)).toEqual([5, 6, 7]);
  });

  it('leaves pending and proposed Decider lines and prose alone', () => {
    const hits = findUnnamedDeciders(
      `${FRONT}**Decider:** pending owner review\n**Decider:** proposed by \`vjeux\`\n- **the original decider** is the account the line names.\n`,
    );
    expect(hits).toEqual([]);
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

  it('fails a baseline entry that no longer occurs, so the baseline shrinks', () => {
    const root = tree(`${FRONT}Clean.\n`, [
      {path: file, kind: 'pr-reference', text: 'See #14246.'},
    ]);
    expect(recordHygieneProblems(root, [file]).problems).toEqual([
      expect.stringContaining('no longer occurs; delete it from the baseline'),
    ]);
  });
});

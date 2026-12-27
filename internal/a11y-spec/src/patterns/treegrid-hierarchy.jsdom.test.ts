// Copyright (c) Meta Platforms, Inc. and affiliates.
/** @vitest-environment jsdom */

import {afterEach, describe, expect, it} from 'vitest';
import {checkAccessibilitySpec} from '../check';
import type {PatternContract} from '../contract';
import {createJsdomHarness} from '../harness/jsdom';
import {
  TREEGRID_HIERARCHY_EXPECTATIONS,
  type TreegridHierarchyFacts,
} from './treegrid-hierarchy';

const fixture = `
  <table role="treegrid" aria-label="Files">
    <thead><tr><th scope="col">Name</th></tr></thead>
    <tbody>
      <tr aria-level="1" aria-posinset="1" aria-setsize="2" aria-expanded="true"><td>Projects</td></tr>
      <tr aria-level="2" aria-posinset="3" aria-setsize="5"><td>Roadmap</td></tr>
      <tr aria-level="1" aria-posinset="2" aria-setsize="2" aria-expanded="false"><td>Archive</td></tr>
    </tbody>
  </table>`;

const facts: TreegridHierarchyFacts = {
  rows: [
    {level: 1, position: 1, setSize: 2, expanded: true},
    {level: 2, position: 3, setSize: 5, expanded: null},
    {level: 1, position: 2, setSize: 2, expanded: false},
  ],
};
const spec: PatternContract<TreegridHierarchyFacts> = {
  pattern: 'treegrid',
  url: 'https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/',
  scope: 'Fixture proof for the row hierarchy expectations only.',
  expectations: TREEGRID_HIERARCHY_EXPECTATIONS,
  exemptions: {},
};

afterEach(() => document.body.replaceChildren());

async function check(mutation?: {
  row: number;
  attribute: string;
  value: string | null;
}) {
  return checkAccessibilitySpec({
    spec,
    binding: 'fixture',
    state: 'expanded-root-with-partly-loaded-children',
    facts,
    only: ['treegrid.row.hierarchy'],
    mount: async () => {
      document.body.innerHTML = fixture;
      const table = document.querySelector('table')!;
      const rows = [...table.querySelectorAll('tbody > tr')];
      if (mutation) {
        const {row, attribute, value} = mutation;
        if (value === null) {
          rows[row]!.removeAttribute(attribute);
        } else {
          rows[row]!.setAttribute(attribute, value);
        }
      }
      return createJsdomHarness({
        subject: table,
        related: Object.fromEntries(
          rows.map((row, index) => [`row-${index}`, row]),
        ),
      });
    },
  });
}

describe('treegrid.row.hierarchy — WCAG 2.2 SC 1.3.1', () => {
  it('exposes depth, sibling position and parent state', async () => {
    const {results} = await check();
    expect(results).toMatchObject([
      {expectation: 'treegrid.row.hierarchy', status: 'pass'},
    ]);
  });

  it.each([
    ['wrong depth', 1, 'aria-level', '1'],
    ['position counted from mounted rows', 1, 'aria-posinset', '1'],
    ['size counted from mounted rows', 1, 'aria-setsize', '1'],
    ['inverted parent state', 0, 'aria-expanded', 'false'],
    ['missing collapsed state', 2, 'aria-expanded', null],
    ['leaf marked as collapsed', 1, 'aria-expanded', 'false'],
  ] as const)('rejects %s', async (_name, row, attribute, value) => {
    const {results} = await check({row, attribute, value});
    expect(results).toMatchObject([
      {
        expectation: 'treegrid.row.hierarchy',
        status: 'fail',
        detail: expect.stringContaining(`row ${row + 1} ${attribute}`),
      },
    ]);
  });
});

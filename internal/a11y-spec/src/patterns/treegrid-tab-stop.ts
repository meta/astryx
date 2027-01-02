// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input A nonempty treegrid and its expected row stop and neighboring controls.
 * @output Native focus-order checks across the body in both directions.
 * @position Treegrid keyboard contract slice; row hierarchy stays separate.
 */

import {definePattern} from '../contract';

const RECORD_URL =
  'https://github.com/meta/astryx/blob/6cdd510c624005381b1c4584d6ee00a161d587b0/docs/specs/components/Table/plugins/accessibility/TableAccessibility.spec.md';

export const TREEGRID_TAB_STOP_PATTERN = definePattern<{
  readonly hasBodyRows: boolean;
}>({
  pattern: 'treegrid',
  url: 'https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/',
  scope: 'Sequential focus into and out of a nonempty treegrid body.',
  expectations: [
    {
      id: 'treegrid.focus.single-body-tab-stop',
      outcome:
        'Tab and Shift+Tab reach the treegrid body through one row stop in both directions without stopping on cell controls.',
      sources: [
        {
          standard: 'astryx',
          id: 'module:Table/TableAccessibility',
          clause: 'FR7',
          requirement:
            'Tab from a row leaves the table, and Shift+Tab from a row moves to the previous Tab stop before the body rows: a header control, the Scroll region or the element before the table.',
          url: `${RECORD_URL}#L168`,
        },
        {
          standard: 'astryx',
          id: 'module:Table/TableAccessibility',
          clause: 'FR8',
          requirement:
            "A row's control sequence is its focusable cell controls in DOM order; in tree grid mode it leaves out the Expansion control, which no arrow, Home, End or Tab reaches.",
          url: `${RECORD_URL}#L169`,
        },
        {
          standard: 'wcag',
          id: '2.4.3',
          name: 'Focus Order',
          level: 'A',
          url: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html',
        },
      ],
      covers: ['2.4.3-focus-order', 'apg-interaction'],
      appliesWhen: {
        condition: 'the treegrid has body rows',
        test: facts => facts.hasBodyRows,
      },
      evidenceLayer: 'real-browser',
      enforcement: 'required',
      run: async ({harness}) => {
        const before = await harness.related('before');
        const rowStop = await harness.related('rowStop');
        const after = await harness.related('after');
        const failures: string[] = [];
        for (const [key, start, end] of [
          ['Tab', before, after],
          ['Shift+Tab', after, before],
        ] as const) {
          await start.focus();
          if (!(await start.isFocused())) {
            throw new Error(`Could not focus the starting control for ${key}.`);
          }
          await harness.press(key);
          if (!(await rowStop.isFocused())) {
            failures.push(`${key} must enter the body at its row stop.`);
            continue;
          }
          await harness.press(key);
          if (!(await end.isFocused())) {
            failures.push(
              `${key} must leave the row for the adjacent control.`,
            );
          }
        }
        if (failures.length > 0) {
          throw new Error(failures.join(' '));
        }
      },
    },
  ],
  exemptions: {},
});

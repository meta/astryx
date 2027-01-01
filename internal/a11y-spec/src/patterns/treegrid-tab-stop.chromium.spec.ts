// Copyright (c) Meta Platforms, Inc. and affiliates.
// @pr-a11y scope ^internal/a11y-spec/src/(patterns/treegrid-tab-stop|harness)

/**
 * @input Treegrid fixtures with the body Tab stop intact or broken.
 * @output Native Chromium focus-order proof in both directions.
 * @position Contract self-test; no Table component binding.
 */

import {checkAccessibilitySpec} from '../check';
import {describeExpectation} from '../contract';
import {createChromiumHarness} from '../harness/chromium';
import {expect, test, type Page} from '../playwright';
import {TREEGRID_TAB_STOP_PATTERN} from './treegrid-tab-stop';

const EXPECTATION_NAME = describeExpectation(
  TREEGRID_TAB_STOP_PATTERN.expectations[0],
);

interface Fixture {
  readonly stop: 'parent' | 'child';
  readonly mutation?: 'extra-row' | 'expansion' | 'cell-action' | 'no-row';
}

function fixtureHtml({stop, mutation}: Fixture): string {
  const parentTabIndex = stop === 'parent' && mutation !== 'no-row' ? 0 : -1;
  const childTabIndex = stop === 'child' || mutation === 'extra-row' ? 0 : -1;
  return `<!doctype html><html lang="en"><body>
    <table role="treegrid" aria-label="Files">
      <thead><tr><th scope="col"><button id="header" type="button">Sort by name</button></th></tr></thead>
      <tbody>
        <tr id="parent" tabindex="${parentTabIndex}" aria-level="1" aria-expanded="true">
          <td role="gridcell"><button type="button" tabindex="${mutation === 'expansion' ? 0 : -1}">Collapse Projects</button> Projects</td>
        </tr>
        <tr id="child" tabindex="${childTabIndex}" aria-level="2">
          <td role="gridcell">Roadmap <button type="button" tabindex="${mutation === 'cell-action' ? 0 : -1}">Open Roadmap</button></td>
        </tr>
      </tbody>
    </table>
    <button id="after" type="button">Next section</button>
  </body></html>`;
}

async function check(page: Page, fixture: Fixture) {
  const cdp = await page.context().newCDPSession(page);
  return checkAccessibilitySpec({
    spec: TREEGRID_TAB_STOP_PATTERN,
    binding: 'fixture',
    state: fixture.mutation ?? fixture.stop,
    facts: {hasBodyRows: true},
    mount: async () => {
      await page.setContent(fixtureHtml(fixture));
      return createChromiumHarness({
        page,
        cdp,
        subject: page.getByRole('treegrid', {name: 'Files'}),
        related: {
          before: page.locator('#header'),
          rowStop: page.locator(`#${fixture.stop}`),
          after: page.locator('#after'),
        },
      });
    },
  });
}

for (const stop of ['parent', 'child'] as const) {
  test(`${EXPECTATION_NAME} — passes with the row stop on the ${stop} row`, async ({
    page,
  }) => {
    const {results} = await check(page, {stop});
    expect(results).toMatchObject([
      {expectation: 'treegrid.focus.single-body-tab-stop', status: 'pass'},
    ]);
  });
}

const extraStopFailure =
  'Tab must leave the row for the adjacent control. Shift+Tab must enter the body at its row stop.';

for (const [mutation, detail] of [
  ['extra-row', extraStopFailure],
  ['expansion', extraStopFailure],
  ['cell-action', extraStopFailure],
  [
    'no-row',
    'Tab must enter the body at its row stop. Shift+Tab must enter the body at its row stop.',
  ],
] as const) {
  test(`${EXPECTATION_NAME} — fails against ${mutation}`, async ({page}) => {
    const {results} = await check(page, {stop: 'parent', mutation});
    expect(results).toMatchObject([
      {
        expectation: 'treegrid.focus.single-body-tab-stop',
        status: 'fail',
        detail,
      },
    ]);
  });
}

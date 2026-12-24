// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file axe.ts
 * @input Uses @axe-core/playwright, @playwright/test and the script-load count
 *   from playwright.ts
 * @output `checkAxe`: waits for the page to settle, runs axe with the WCAG 2.2
 *   AA tags and reports through the audit's `check`. `waitForSettledPage`:
 *   that wait alone.
 * @position Shared by the component audits. axe reads the colors it sees, so
 *   a layer that is still fading in reads as low contrast. A layer whose code
 *   loads at its trigger's first intent starts its fade only after that load,
 *   so the wait also waits for script loads in flight.
 */

import AxeBuilder from '@axe-core/playwright';
import type {Page} from '@playwright/test';
import {scriptLoadsOf} from './playwright';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SETTLE_TIMEOUT_MS = 10_000;

/**
 * Runs in the page on each frame. True on the second frame in a row where
 * every shown layer (a tooltip, or an open layer root) is fully opaque up to
 * the page root with no running animation inside it, no finite animation runs
 * on the page, and, with `open`, a shown element matches it. The second frame
 * sees a layer that mounts in the frame after its code arrives.
 */
function isSettledTwice({open, key}: {open: string | null; key: string}) {
  const frames = window as unknown as Record<string, number>;
  const isShown = (element: Element) => {
    const box = element.getBoundingClientRect();
    return (
      getComputedStyle(element).visibility !== 'hidden' &&
      box.width > 0 &&
      box.height > 0
    );
  };
  const isRunning = (animation: Animation) =>
    animation.playState === 'running' &&
    animation.effect?.getComputedTiming().endTime !== Infinity;
  const isOpaque = (element: Element) => {
    for (
      let node: Element | null = element;
      node != null;
      node = node.parentElement
    ) {
      if (getComputedStyle(node).opacity !== '1') {
        return false;
      }
    }
    return true;
  };
  const isSettled =
    (open == null ||
      Array.from(document.querySelectorAll(open)).some(isShown)) &&
    Array.from(
      document.querySelectorAll('[role="tooltip"], [data-astryx-layer-root]'),
    )
      .filter(isShown)
      .every(
        layer =>
          isOpaque(layer) &&
          !layer.getAnimations({subtree: true}).some(isRunning),
      ) &&
    !document.getAnimations().some(isRunning);
  frames[key] = isSettled ? (frames[key] ?? 0) + 1 : 0;
  return frames[key] >= 2;
}

let settleCount = 0;

/**
 * Waits until no script is loading and the page holds still (see
 * `isSettledTwice`). With `open`, an element that matches it must be shown,
 * for a case that opens a layer whose code may still be on its way.
 */
export async function waitForSettledPage(
  page: Page,
  {open}: {open?: string} = {},
): Promise<void> {
  const loads = scriptLoadsOf(page.context());
  do {
    await loads?.idle;
    settleCount++;
    await page.waitForFunction(
      isSettledTwice,
      {open: open ?? null, key: `__astryxSettled${settleCount}`},
      {polling: 'raf', timeout: SETTLE_TIMEOUT_MS},
    );
  } while (loads != null && loads.pending.size > 0);
}

/** What `checkAxe` found. */
export interface AxeAudit {
  /** One line per failing node: rule, target and axe's summary. */
  violations: string[];
  /** Failing nodes that `except` excused, with its reason when it gave one. */
  excepted: string[];
  /** How many rules passed. */
  passes: number;
}

export interface CheckAxeOptions {
  /** What axe reads; default: the page, without Storybook's docs. */
  include?: string;
  /** A layer the case opens: an element that matches it must be shown. */
  open?: string;
  /**
   * Excuses a failing node: a reason string, or true. Anything else fails.
   */
  except?: (violation: {
    rule: string;
    target: string;
  }) => boolean | string | Promise<boolean | string>;
  /** A rule that must pass, with the message when it does not. */
  mustPass?: {rule: string; message: string};
}

/**
 * Waits for the page to settle, runs axe, and checks that nothing fails and
 * that axe checked something.
 */
export async function checkAxe(
  page: Page,
  check: (condition: boolean, message: string) => void,
  {include, open, except, mustPass}: CheckAxeOptions = {},
): Promise<AxeAudit> {
  await waitForSettledPage(page, {open});
  const builder = new AxeBuilder({page}).withTags(WCAG_TAGS);
  const results = await (
    include == null
      ? builder.include('body').exclude('#storybook-docs')
      : builder.include(include)
  ).analyze();
  const violations: string[] = [];
  const excepted: string[] = [];
  for (const violation of results.violations) {
    for (const node of violation.nodes) {
      const target = node.target.join(' ');
      const line = `${violation.id} ${target}: ${node.failureSummary}`;
      const reason = (await except?.({rule: violation.id, target})) ?? false;
      if (reason === false) {
        violations.push(line);
      } else {
        excepted.push(reason === true ? line : `${line} (${reason})`);
      }
    }
  }
  check(violations.length === 0, `axe: ${violations.join(' | ')}`);
  if (mustPass == null) {
    check(results.passes.length > 0, 'axe checked nothing');
  } else {
    check(
      results.passes.some(pass => pass.id === mustPass.rule),
      mustPass.message,
    );
  }
  return {violations, excepted, passes: results.passes.length};
}

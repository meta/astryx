// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file playwright.ts
 * @input Uses @playwright/test, .github/scripts/lib/offline-media.js and
 *   .github/scripts/lib/fetch-error.js
 * @output `test`: Playwright's base test with hermetic browser contexts, and
 *   every other export of @playwright/test unchanged. `keepRequestsLocal`:
 *   the same network rule for a context the spec makes from its own browser.
 *   `safeFetchError`: the error of a failed request (`route.fetch()`, the
 *   `request` fixture) without its call log, which lists the request's
 *   headers. `scriptLoadsOf`: the script requests in flight in a context.
 * @position The one base test for the browser specs that playwright.config.ts
 *   and playwright.interaction.config.ts run. Specs import `test` from here,
 *   not from @playwright/test; a lint rule enforces it.
 *
 * In a hermetic context, a remote image gets a local stand-in and any other
 * remote request fails at once. Requests to the loopback host pass: the
 * Storybook and fixture servers of the specs listen there.
 */

import {
  test as base,
  type Browser,
  type BrowserContext,
  type Request,
} from '@playwright/test';
import {routeRemoteImages} from '../../../.github/scripts/lib/offline-media.js';

export {safeFetchError} from '../../../.github/scripts/lib/fetch-error.js';
export * from '@playwright/test';

/** Makes `context` hermetic. Await it before the first navigation. */
export async function keepRequestsLocal(
  context: BrowserContext,
): Promise<void> {
  await routeRemoteImages(context, undefined, {abortOther: true});
}

export interface ScriptLoads {
  pending: Set<Request>;
  idle: Promise<void>;
  markIdle: () => void;
}

const scriptLoads = new WeakMap<BrowserContext, ScriptLoads>();

/** The script requests in flight in `context`, when its loads are counted. */
export function scriptLoadsOf(
  context: BrowserContext,
): ScriptLoads | undefined {
  return scriptLoads.get(context);
}

/**
 * Counts the script requests in flight in `context`, so a wait can hold
 * until a layer's code has arrived (axe.ts).
 */
function trackScriptLoads(context: BrowserContext): void {
  const loads: ScriptLoads = {
    pending: new Set(),
    idle: Promise.resolve(),
    markIdle: () => {},
  };
  scriptLoads.set(context, loads);
  context.on('request', request => {
    if (request.resourceType() !== 'script') {
      return;
    }
    if (loads.pending.size === 0) {
      loads.idle = new Promise(resolve => {
        loads.markIdle = resolve;
      });
    }
    loads.pending.add(request);
  });
  const settle = (request: Request) => {
    if (loads.pending.delete(request) && loads.pending.size === 0) {
      loads.markIdle();
    }
  };
  context.on('requestfinished', settle);
  context.on('requestfailed', settle);
}

/**
 * Every context starts from `browser.newContext`: the `context` and `page`
 * fixtures, `browser.newPage`, and a spec's own call. So the rule is set at
 * that one point, once per worker. A browser that the spec launches itself is
 * a different `Browser`: call `keepRequestsLocal` on each of its contexts.
 */
function makeContextsHermetic(browser: Browser): void {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async options => {
    const context = await newContext(options);
    await keepRequestsLocal(context);
    trackScriptLoads(context);
    return context;
  };
}

export const test = base.extend({
  browser: [
    async ({browser}, use) => {
      makeContextsHermetic(browser);
      await use(browser);
    },
    {scope: 'worker'},
  ],
});

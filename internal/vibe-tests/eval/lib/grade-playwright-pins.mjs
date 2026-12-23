// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Checks in Chromium the Playwright behaviors that the grader's route handler relies on: abort refuses an answered route, and abort, continue and fulfill resolve after a close.
 * @input Chromium, from VIBE_EVAL_CHROMIUM or Playwright's own install
 * @output exit 0 when the behaviors hold; a failed assertion that names the change otherwise
 * @position Run with `pnpm -F @astryxdesign/vibe-tests eval:playwright-pins`; grade.test.mjs tests the grader itself with a browser double
 */

import assert from 'node:assert/strict';
import {
  ALREADY_HANDLED,
  isAlreadyHandled,
  launchBrowser,
  safeErrorText,
} from './grade.mjs';

// Each route answers or aborts in its handler, so no request leaves the browser.
const ADDRESS = 'https://docs.example.com/route-abort';

const CLOSES = {
  page: ({page}) => page.close(),
  context: ({context}) => context.close(),
  browser: ({browser}) => browser.close(),
};

/** The ways the grader ends a route, each with the arguments it passes. */
const ACTION_ARGS = {
  abort: [],
  continue: [],
  fulfill: [{contentType: 'text/html', body: '<p>late</p>'}],
};

/** The error a promise rejects with, or undefined when it resolves. */
const rejection = promise =>
  promise.then(
    () => undefined,
    error => error,
  );

/** Answers a route, then aborts it in the same handler; resolves to the error of each, or undefined. */
async function abortAnsweredRoute() {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    let settle;
    const handled = new Promise(resolve => (settle = resolve));
    await page.route(ADDRESS, async route => {
      const fulfillError = await rejection(
        route.fulfill({contentType: 'text/html', body: '<p>answered</p>'}),
      );
      settle({fulfillError, abortError: await rejection(route.abort())});
    });
    await page.goto(ADDRESS);
    return await handled;
  } finally {
    await browser.close();
  }
}

/**
 * Closes the page, its context or the browser in a route handler, then ends
 * that route with `action` (`abort`, `continue` or `fulfill`). Resolves to the error of
 * the close and of the action, or undefined, and to the error of the
 * navigation that the close ends.
 */
async function actAfterClosing(closed, action) {
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    let settle;
    const handled = new Promise(resolve => (settle = resolve));
    await page.route(ADDRESS, async route => {
      const closeError = await rejection(
        CLOSES[closed]({browser, context, page}),
      );
      settle({
        closeError,
        actionError: await rejection(route[action](...ACTION_ARGS[action])),
      });
    });
    const navigation = rejection(page.goto(ADDRESS));
    const {closeError, actionError} = await handled;
    return {closeError, actionError, navigationError: await navigation};
  } finally {
    if (closed !== 'browser') await browser.close();
  }
}

const {fulfillError, abortError: refusal} = await abortAnsweredRoute();
assert.ok(
  fulfillError === undefined,
  `route.fulfill() failed, so the answered-route case did not run: ${safeErrorText(fulfillError)}`,
);
assert.ok(
  refusal !== undefined,
  'route.abort() on an answered route now resolves. The grader expects a refusal there.',
);
assert.ok(
  isAlreadyHandled(refusal),
  `Playwright's refusal for an answered route no longer starts with "${ALREADY_HANDLED}": ${safeErrorText(refusal)}`,
);

for (const action of Object.keys(ACTION_ARGS)) {
  for (const closed of Object.keys(CLOSES)) {
    const {closeError, actionError, navigationError} = await actAfterClosing(
      closed,
      action,
    );
    assert.ok(
      closeError === undefined,
      `Closing the ${closed} failed, so its case did not run: ${safeErrorText(closeError)}`,
    );
    assert.ok(
      actionError === undefined,
      `route.${action}() after its ${closed} closed now fails: ${safeErrorText(actionError)}`,
    );
    assert.ok(
      navigationError !== undefined,
      `page.goto() resolved although its ${closed} closed during the request.`,
    );
    console.log(
      `After its ${closed} closed: route.${action}() resolved, and page.goto() failed: ${safeErrorText(navigationError)}`,
    );
  }
}

console.log(
  "Playwright's route.abort(), route.continue() and route.fulfill() behave as the grader expects: abort refuses an answered route, and each resolves after a close.",
);

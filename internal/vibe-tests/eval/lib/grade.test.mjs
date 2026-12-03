// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';
import {
  gradeWorkspace,
  inBrowserTurn,
  isAllowedRequest,
  isAlreadyHandled,
} from './grade.mjs';
import {summarizeRecords} from './report.mjs';

describe('isAllowedRequest', () => {
  const origin = 'http://127.0.0.1:4173/';

  it('allows the local server and the font hosts only', () => {
    expect(isAllowedRequest('http://127.0.0.1:4173/assets/a.js', origin)).toBe(true);
    expect(isAllowedRequest('https://fonts.googleapis.com/css2?family=Figtree', origin)).toBe(true);
    expect(isAllowedRequest('https://fonts.gstatic.com/s/figtree/v1/a.woff2', origin)).toBe(true);
    expect(isAllowedRequest('http://fonts.gstatic.com/s/a.woff2', origin)).toBe(false);
    expect(isAllowedRequest('https://example.com/api', origin)).toBe(false);
    expect(isAllowedRequest('http://127.0.0.1:9999/', origin)).toBe(false);
    expect(isAllowedRequest('not a url', origin)).toBe(false);
  });
});

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** A browser double that counts the contexts open at one time. */
function countingBrowser() {
  const counts = {open: 0, maxOpen: 0};
  const page = {
    on() {},
    async goto() {
      await wait(20);
    },
    async evaluate() {},
    async waitForTimeout() {
      await wait(5);
    },
    async screenshot() {},
    async addScriptTag() {},
  };
  const browser = {
    async newContext() {
      counts.open += 1;
      counts.maxOpen = Math.max(counts.maxOpen, counts.open);
      return {
        setDefaultTimeout() {},
        async route() {},
        async routeWebSocket() {},
        async newPage() {
          return page;
        },
        async close() {
          counts.open -= 1;
        },
      };
    },
  };
  return {browser, counts};
}

const tempDirs = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0))
    fs.rmSync(dir, {recursive: true, force: true});
});

const WAIT_PROBE =
  "export default () => [['waits', () => new Promise(resolve => setTimeout(resolve, 20))]];\n";

/** A workspace whose type check passes and whose build writes dist/index.html, with `probe` as its task's probe. */
function fakeRun({probe = WAIT_PROBE} = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-grade-'));
  tempDirs.push(root);
  const probePath = path.join(root, 'wait.probe.mjs');
  fs.writeFileSync(probePath, probe);
  const workspace = path.join(root, 'workspace');
  fs.mkdirSync(workspace);
  const arm = {
    typecheck: [process.execPath, '-e', ''],
    build: [
      process.execPath,
      '-e',
      "require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/index.html','<p>ok</p>')",
    ],
  };
  return {
    workspace,
    arm,
    task: {id: 'waits', probePath},
    outDir: path.join(root, 'grade'),
  };
}

describe('gradeWorkspace in concurrent runs', () => {
  it('opens one browser context at a time across runs graded at once', async () => {
    const {browser, counts} = countingBrowser();
    const runs = [fakeRun(), fakeRun(), fakeRun()];
    const grades = await Promise.all(
      runs.map(run => gradeWorkspace({...run, browser})),
    );
    expect(grades.map(grade => grade.passed)).toEqual([true, true, true]);
    expect(counts.maxOpen).toBe(1);
  });

  it('runs the next probe after a probe that rejects', async () => {
    const failed = inBrowserTurn(() => Promise.reject(new Error('page.goto: Timeout 5000ms exceeded.')));
    const next = inBrowserTurn(async () => 'ran');
    await expect(failed).rejects.toThrow('Timeout');
    await expect(next).resolves.toBe('ran');
  });
});

describe('isAlreadyHandled', () => {
  it("names Playwright's refusal to abort an answered route, with or without its method name", () => {
    expect(
      isAlreadyHandled(new Error('route.abort: Route is already handled!')),
    ).toBe(true);
    expect(isAlreadyHandled(new Error('Route is already handled!'))).toBe(true);
  });

  it('names no other error', () => {
    expect(
      isAlreadyHandled(
        new Error(
          'route.abort: Protocol error (Fetch.failRequest): Invalid InterceptionId.',
        ),
      ),
    ).toBe(false);
    expect(
      isAlreadyHandled(new Error('route.fulfill: Route is already handled!')),
    ).toBe(false);
    expect(isAlreadyHandled('not an error')).toBe(false);
  });
});

const FONT_URL = 'https://fonts.gstatic.com/s/figtree/v1/a.woff2';

// A Playwright call log that lists request headers. No part of it may reach the grade.
const CALL_LOG =
  '\nCall log:\n  - → GET https://docs.example.com/data?key=FAKE-KEY\n  - cookie: FAKE-COOKIE=fake-value\n  - authorization: Bearer FAKE-TOKEN';
const LEAKS = ['Call log', 'FAKE-KEY', 'FAKE-COOKIE', 'FAKE-TOKEN'];

/** Expects no field of `grade` to hold any part of the planted call log. */
function expectNoCallLog(grade) {
  const text = JSON.stringify(grade);
  for (const leak of LEAKS) expect(text).not.toContain(leak);
}

/**
 * A browser double. Each page load sends the requests that `requestsFor(pageUrl)`
 * lists through the context's route handler, then throws `gotoError` when there
 * is one. `route` replaces the methods of each route, and `page` the methods of
 * each page.
 */
function routingBrowser({
  requestsFor = () => [],
  route = {},
  page = {},
  gotoError,
} = {}) {
  return {
    async newContext() {
      let handler;
      const fakePage = {
        on() {},
        async goto(url) {
          for (const requestUrl of requestsFor(url)) {
            await handler({
              request: () => ({url: () => requestUrl}),
              async fetch() {},
              async fulfill() {},
              async continue() {},
              async abort() {},
              ...route,
            });
          }
          if (gotoError) throw gotoError;
        },
        async evaluate() {},
        async waitForTimeout() {},
        async screenshot() {},
        async addScriptTag() {},
        ...page,
      };
      return {
        setDefaultTimeout() {},
        async route(_pattern, routeHandler) {
          handler = routeHandler;
        },
        async routeWebSocket() {},
        async newPage() {
          return fakePage;
        },
        async close() {},
      };
    },
  };
}

/**
 * A browser double whose every page requests one font. The font request fails
 * with `fetchError`. The nth abort that follows fails with `abortError(n)`, or
 * succeeds when there is no `abortError`. With `gotoError`, each page's `goto`
 * then throws that error.
 */
function failingFontBrowser(
  abortError,
  {fetchError = new Error('route.fetch: connect ECONNREFUSED'), gotoError} = {},
) {
  let aborts = 0;
  return routingBrowser({
    requestsFor: () => [`${FONT_URL}?display=swap`],
    route: {
      async fetch() {
        throw fetchError;
      },
      async abort() {
        aborts += 1;
        if (abortError) throw abortError(aborts);
      },
    },
    gotoError,
  });
}

/**
 * A browser double whose every page requests one font. The font host answers,
 * but `fulfill` rejects with `fulfillError`. The nth abort that follows fails
 * with `abortError(n)`, or succeeds when there is no `abortError`. With
 * `gotoError`, each page's `goto` then throws that error.
 */
function answeredFontBrowser(
  abortError,
  {
    fulfillError = new Error(
      'route.fulfill: Protocol error (Fetch.fulfillRequest): Invalid InterceptionId.',
    ),
    gotoError,
  } = {},
) {
  let aborts = 0;
  return routingBrowser({
    requestsFor: () => [`${FONT_URL}?display=swap`],
    route: {
      async fetch() {
        return {status: () => 200};
      },
      async fulfill() {
        throw fulfillError;
      },
      async abort() {
        aborts += 1;
        if (abortError) throw abortError(aborts);
      },
    },
    gotoError,
  });
}

/**
 * A browser double whose every page requests one font that is still in flight
 * when the grader closes the context. The fetch then rejects with Playwright's
 * closed error, and the abort that follows resolves, as Chromium does.
 */
function closingFetchBrowser() {
  return {
    async newContext() {
      let handler;
      let markClosed;
      const closed = new Promise(resolve => (markClosed = resolve));
      const inFlight = [];
      const page = {
        on() {},
        async goto() {
          inFlight.push(
            handler({
              request: () => ({url: () => FONT_URL}),
              async fetch() {
                await closed;
                throw new Error(
                  'route.fetch: Target page, context or browser has been closed',
                );
              },
              async fulfill() {},
              async continue() {},
              async abort() {},
            }),
          );
        },
        async evaluate() {},
        async waitForTimeout() {},
        async screenshot() {},
        async addScriptTag() {},
      };
      return {
        setDefaultTimeout() {},
        async route(_pattern, routeHandler) {
          handler = routeHandler;
        },
        async routeWebSocket() {},
        async newPage() {
          return page;
        },
        async close() {
          markClosed();
          await Promise.all(inFlight);
        },
      };
    },
  };
}

describe('gradeWorkspace when the font answer cannot reach the page', () => {
  it('records a refusal for an answered route in the grade, without its query, and still passes', async () => {
    const browser = answeredFontBrowser(
      () => new Error('route.abort: Route is already handled!'),
    );
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.passed).toBe(true);
    expect(grade.failure).toBeNull();
    expect(grade.routeFailures).toEqual([]);
    expect(grade.fontFailures).toEqual([]);
    // One page per viewport: desktop, then mobile.
    expect(grade.alreadyHandledAborts).toEqual([FONT_URL, FONT_URL]);
  });

  it('records a refusal for an answered route when the page then fails to load', async () => {
    const browser = answeredFontBrowser(
      () => new Error('route.abort: Route is already handled!'),
      {gotoError: new Error('page.goto: net::ERR_FAILED')},
    );
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.failure).toBe('browser');
    expect(grade.browserError).toBe('Error: page.goto: net::ERR_FAILED');
    // The desktop page's goto throws, so the mobile page never opens.
    expect(grade.alreadyHandledAborts).toEqual([FONT_URL]);
    expect(grade.routeFailures).toEqual([]);
  });

  it('fails the grade as `route` when the answer cannot be fulfilled and the abort resolves', async () => {
    const browser = answeredFontBrowser(null);
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.passed).toBe(false);
    expect(grade.failure).toBe('route');
    const failure = {
      action: 'fulfill',
      url: FONT_URL,
      message:
        'route.fulfill: Protocol error (Fetch.fulfillRequest): Invalid InterceptionId.',
    };
    expect(grade.routeFailures).toEqual([failure, failure]);
    expect(grade.fontFailures).toEqual([]);
  });

  it('keeps the fulfill error beside an abort refused for another reason', async () => {
    const browser = answeredFontBrowser(
      n => new Error(`route.abort: Protocol error ${n}`),
    );
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.failure).toBe('route');
    const fulfill = {
      action: 'fulfill',
      url: FONT_URL,
      message:
        'route.fulfill: Protocol error (Fetch.fulfillRequest): Invalid InterceptionId.',
    };
    expect(grade.routeFailures).toEqual([
      fulfill,
      {
        action: 'abort',
        url: FONT_URL,
        message: 'route.abort: Protocol error 1',
      },
      fulfill,
      {
        action: 'abort',
        url: FONT_URL,
        message: 'route.abort: Protocol error 2',
      },
    ]);
    expect(grade.fontFailures).toEqual([]);
  });

  it("records no font failure for a fetch that the grader's own close cuts off", async () => {
    const grade = await gradeWorkspace({
      ...fakeRun(),
      browser: closingFetchBrowser(),
    });
    expect(grade.passed).toBe(true);
    expect(grade.failure).toBeNull();
    expect(grade.fontFailures).toEqual([]);
    expect(grade.routeFailures).toEqual([]);
  });
});

describe('gradeWorkspace when Playwright refuses to abort a failed font request', () => {
  it('fails the grade with every other refusal', async () => {
    const browser = failingFontBrowser(
      n => new Error(`route.abort: Protocol error ${n}`),
    );
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.passed).toBe(false);
    expect(grade.failure).toBe('route');
    expect(grade.routeFailures).toEqual([
      {
        action: 'abort',
        url: FONT_URL,
        message: 'route.abort: Protocol error 1',
      },
      {
        action: 'abort',
        url: FONT_URL,
        message: 'route.abort: Protocol error 2',
      },
    ]);
    expect(grade.browserError).toBeUndefined();
  });

  it("keeps each refusal's first line, at most 300 characters, and the request its call log names", async () => {
    const browser = failingFontBrowser(
      () => new Error(`route.abort: ${'x'.repeat(400)}${CALL_LOG}`),
    );
    const grade = await gradeWorkspace({...fakeRun(), browser});
    const message = `route.abort: ${'x'.repeat(300 - 'route.abort: '.length)} (GET https://docs.example.com/data)`;
    expect(grade.routeFailures.map(failure => failure.message)).toEqual([
      message,
      message,
    ]);
    expectNoCallLog(grade);
  });

  it('reports every other refusal when the page then fails to load', async () => {
    const browser = failingFontBrowser(
      n => new Error(`route.abort: Protocol error ${n}`),
      {gotoError: new Error('page.goto: net::ERR_FAILED')},
    );
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.passed).toBe(false);
    expect(grade.failure).toBe('route');
    expect(grade.browserError).toBe('Error: page.goto: net::ERR_FAILED');
    expect(grade.routeFailures).toEqual([
      {
        action: 'abort',
        url: FONT_URL,
        message: 'route.abort: Protocol error 1',
      },
    ]);
  });
});

describe('gradeWorkspace keeps no call log from a request error', () => {
  it('records each failed font request in the grade as evidence, and the grade keeps its own verdict', async () => {
    const browser = failingFontBrowser(null, {
      fetchError: new Error(`route.fetch: connect ECONNREFUSED${CALL_LOG}`),
    });
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.passed).toBe(true);
    expect(grade.failure).toBe(null);
    const failure = {
      url: FONT_URL,
      message:
        'route.fetch: connect ECONNREFUSED (GET https://docs.example.com/data)',
    };
    expect(grade.fontFailures).toEqual([failure, failure]);
    expectNoCallLog(grade);
  });

  it('fails the grade when Playwright cannot continue a request to the local server', async () => {
    const browser = routingBrowser({
      requestsFor: pageUrl => [pageUrl],
      route: {
        async continue() {
          throw new Error(
            `route.continue: Protocol error (Fetch.continueRequest): Invalid InterceptionId.${CALL_LOG}`,
          );
        },
      },
    });
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.failure).toBe('route');
    const message =
      'route.continue: Protocol error (Fetch.continueRequest): Invalid InterceptionId. (GET https://docs.example.com/data)';
    const url = expect.stringMatching(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    expect(grade.routeFailures).toEqual([
      {action: 'continue', url, message},
      {action: 'continue', url, message},
    ]);
    expectNoCallLog(grade);
  });

  it('fails the grade when Playwright cannot abort a blocked request', async () => {
    const browser = routingBrowser({
      requestsFor: () => ['https://tracker.example.com/pixel?id=FAKE-KEY'],
      route: {
        async abort() {
          throw new Error(
            `route.abort: Protocol error (Fetch.failRequest)${CALL_LOG}`,
          );
        },
      },
    });
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.failure).toBe('route');
    const failure = {
      action: 'abort',
      url: 'https://tracker.example.com/pixel',
      message:
        'route.abort: Protocol error (Fetch.failRequest) (GET https://docs.example.com/data)',
    };
    expect(grade.routeFailures).toEqual([failure, failure]);
    expectNoCallLog(grade);
  });

  it('keeps a browser error without its call log', async () => {
    const browser = routingBrowser({
      page: {
        async goto() {
          throw new Error(`page.goto: net::ERR_CONNECTION_RESET${CALL_LOG}`);
        },
      },
    });
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.failure).toBe('browser');
    expect(grade.browserError).toBe(
      'Error: page.goto: net::ERR_CONNECTION_RESET (GET https://docs.example.com/data)',
    );
    expectNoCallLog(grade);
  });

  it('keeps an axe error without its call log', async () => {
    const browser = routingBrowser({
      page: {
        async addScriptTag() {
          throw new Error(
            `page.addScriptTag: Execution context was destroyed${CALL_LOG}`,
          );
        },
      },
    });
    const grade = await gradeWorkspace({...fakeRun(), browser});
    expect(grade.axe).toEqual({
      error:
        'page.addScriptTag: Execution context was destroyed (GET https://docs.example.com/data)',
    });
    expectNoCallLog(grade);
  });

  it('keeps a probe step error without its call log', async () => {
    const message = `locator.click: Timeout 5000ms exceeded.${CALL_LOG}`;
    const probe = `export default () => [['clicks', () => { throw new Error(${JSON.stringify(message)}); }]];\n`;
    const grade = await gradeWorkspace({
      ...fakeRun({probe}),
      browser: routingBrowser(),
    });
    expect(grade.passed).toBe(false);
    expect(grade.probe.steps).toEqual([
      {
        name: 'clicks',
        passed: false,
        error:
          'locator.click: Timeout 5000ms exceeded. (GET https://docs.example.com/data)',
      },
    ]);
    expectNoCallLog(grade);
  });
});

describe('pass rates when the font host is slow', () => {
  it("leave an arm's pass rate as its runs earned it when half of its pages lose their font", async () => {
    const failingProbe =
      "export default () => [['clicks', () => { throw new Error('the button does not answer'); }]];\n";
    const healthy = () => routingBrowser();
    const slowFonts = () => failingFontBrowser(null);
    // Ten runs: two builds fail, and four of the eight pages lose their font.
    const plans = [
      {buildFails: true},
      {buildFails: true},
      {browser: healthy},
      {browser: healthy},
      {browser: healthy},
      {browser: healthy, probe: failingProbe},
      {browser: slowFonts},
      {browser: slowFonts},
      {browser: slowFonts},
      {browser: slowFonts, probe: failingProbe},
    ];
    const records = [];
    for (const [rep, plan] of plans.entries()) {
      const run = fakeRun({probe: plan.probe});
      if (plan.buildFails) {
        run.arm.build = [process.execPath, '-e', 'process.exit(1)'];
      }
      const grade = await gradeWorkspace({
        ...run,
        browser: (plan.browser ?? healthy)(),
      });
      records.push({
        task: 'waits',
        arm: 'astryx',
        rep,
        status: 'graded',
        passed: grade.passed,
        failure: grade.failure,
        grade,
      });
    }
    const summary = summarizeRecords(records, ['astryx'], ['waits'], 0);
    expect(summary.arms.astryx).toMatchObject({
      runs: 10,
      passes: 6,
      rate: 0.6,
      fontLosses: 4,
    });
  });
});

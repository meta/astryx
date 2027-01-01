// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file playwright.config.ts
 * @input Uses @playwright/test
 * @output Chromium accessibility contracts, Chromium/WebKit keyboard proofs and
 *   Firefox hover and anchor-placement proofs.
 * @position Run with `pnpm test:a11y-contract`. Deliberately separate from
 *   `pnpm test`: the Vitest projects must stay runnable from a cold clone with
 *   no browser installed, and the accessibility-tree and real-browser evidence
 *   layers cannot run without one.
 *
 * `docs/specs/AST-020/spec.md` puts it plainly: a DOM emulator cannot prove
 * focus navigation, computed accessibility-tree exposure, or engine state
 * transitions. Everything matched here is an expectation assigned to a layer
 * only a shipping engine can observe.
 *
 * The component bindings read stories out of a built Storybook, the same
 * artifact every other Chromium check in this repository uses. Build it first:
 *
 *   pnpm storybook:build
 *   pnpm exec playwright install chromium webkit firefox
 *   pnpm test:a11y-contract
 *   pnpm exec playwright test BottomSheetKeyboard.a11y.browser.spec.ts
 *
 * Cross-browser specs use `.a11y.browser.spec.ts`; Chromium-only contracts keep
 * `.a11y.chromium.spec.ts`. The WebKit project runs only the former. The
 * Firefox project runs named hover and anchor-placement specs of either kind.
 *
 * Specs import `test` from `@astryxdesign/a11y-spec/playwright`, the base test
 * this config and playwright.interaction.config.ts share. Its browser contexts
 * answer remote images locally and block other remote requests, so a slow
 * remote host cannot stall a spec. A lint rule enforces the import.
 *
 * Pull requests run a scoped selection of the same files with
 * `pnpm test:a11y-contract:pr`; each spec's `@pr-a11y` header lines decide when
 * (`.github/scripts/a11y-pr-contracts.mjs`). A new spec needs no workflow edit.
 *
 * SYNC: The spec globs live in `.github/scripts/lib/a11y-spec-files.mjs`, which
 *   the default touched-components check also reads to find changed specs. A
 *   package with an accessibility binding outside them adds its glob there.
 */

import {defineConfig, devices} from '@playwright/test';
import {
  A11Y_SPEC_GLOBS,
  FIREFOX_A11Y_SPECS,
  WEBKIT_A11Y_SPEC_GLOBS,
} from './.github/scripts/lib/a11y-spec-files.mjs';

// GitHub Actions sets CI=true; some runners set it to an empty string. One
// definition, so `forbidOnly` and the reporter choice cannot disagree.
const isCI = (process.env.CI ?? '') !== '';

/**
 * Worker count for the contract run: `A11Y_CONTRACT_WORKERS`, default 1 when
 * unset or empty. Only a positive integer is accepted: Playwright would treat
 * a `NaN` count as zero workers and exit green without running a test.
 */
function contractWorkers(): number {
  const raw = process.env.A11Y_CONTRACT_WORKERS;
  const workers = raw ? Number(raw) : 1;
  if (!Number.isInteger(workers) || workers < 1) {
    throw new Error(
      `A11Y_CONTRACT_WORKERS must be a positive integer, got "${raw}"`,
    );
  }
  return workers;
}

export default defineConfig({
  testDir: '.',
  // Node tests make scratch folders inside the repository and remove them
  // when they end, and .gitignore lists them. The search for spec files
  // skips what .gitignore lists, so a folder removed during the search
  // cannot fail it.
  respectGitIgnore: true,
  testMatch: [...A11Y_SPEC_GLOBS],
  // The contract mounts, focuses, and types into one page at a time, so a spec
  // file's tests run in order on one worker (`fullyParallel: false`). Workers
  // are separate processes, each with its own browser, so they share no
  // keyboard focus: more than one only spreads whole files across them. One
  // by default; the release job sets A11Y_CONTRACT_WORKERS.
  workers: contractWorkers(),
  fullyParallel: false,
  // Evidence captures photograph a whole state matrix in one test and take
  // 25-29 s with four workers sharing four cores, against Playwright's 30 s
  // default; a test that sets its own budget keeps it.
  timeout: 60_000,
  // A story's modules load after the page's load event, and a slow runner
  // can take longer than Playwright's 5 s default to render it. A retrying
  // assertion passes as soon as it holds, so the longer wait only slows an
  // assertion that fails; an assertion with its own timeout keeps it.
  expect: {timeout: 15_000},
  forbidOnly: isCI,
  reporter: isCI
    ? [
        ['list'],
        ['github'],
        ['json', {outputFile: 'test-results/a11y-report.json'}],
      ]
    : [['list']],
  // A failing test keeps a screenshot of its page beside error-context.md,
  // and the base test (internal/a11y-spec/src/playwright.ts) its browser log.
  // One `use` block, on the project. Motion is NOT held here: neither
  // `use.reducedMotion` nor Chromium's `--force-prefers-reduced-motion` reaches
  // `matchMedia` in this Playwright version — both were measured returning
  // false. The specs call `holdMotionStill(page)` instead, which does work.
  projects: [
    {
      name: 'chromium',
      use: {...devices['Desktop Chrome'], screenshot: 'only-on-failure'},
    },
    {
      name: 'webkit',
      testMatch: [...WEBKIT_A11Y_SPEC_GLOBS],
      use: {...devices['Desktop Safari'], screenshot: 'only-on-failure'},
    },
    {
      name: 'firefox',
      testMatch: [...FIREFOX_A11Y_SPECS],
      use: {...devices['Desktop Firefox'], screenshot: 'only-on-failure'},
    },
  ],
});

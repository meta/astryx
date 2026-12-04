// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeGridProbe.restart.fixture.ts
 * @input A stand-in page that answers what record() reads and paints nothing
 * @output A reading from a test that then fails, and a reading from the next
 *   test, which Playwright runs in a new worker after the failure
 * @position Run only by timeGridProbe.test.ts, which reads the JSON report. No
 *   Playwright or Vitest project collects a `.fixture.ts` file.
 */

import {expect, test} from '@playwright/test';
import {
  finishEvidence,
  record,
  startEvidence,
  type Evidence,
  type RecordPage,
} from './timeGridProbe';

let evidence: Evidence;

test.beforeAll(async () => {
  evidence = await startEvidence();
});

test.afterAll(async () => {
  await finishEvidence(evidence, 'restart');
});

const page: RecordPage = {
  viewportSize: () => ({width: 100, height: 100}),
  screenshot: async () => Buffer.alloc(0),
  context: () => ({browser: () => null}),
};

test('records a reading, then fails', async () => {
  await record(evidence, page, 'before-failure', 'story', 'ltr', {reading: 1});
  expect(1, 'this test fails on purpose').toBe(2);
});

test('records a reading in the next worker', async () => {
  await record(evidence, page, 'after-restart', 'story', 'ltr', {reading: 2});
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A ci.yml checkout runs as up to three tries: its first try, a second try
 * that runs only when the first did not succeed, a third try that runs only
 * when the second failed, and a step that stops the job when all three failed
 * (ci-checkout-timeout.test.mjs owns that shape). A try into the folder of the
 * try before it, the workspace included, comes after a step that clears that
 * folder; an admission checkout, whose tries have their own folders, links the
 * try that succeeded instead. deploy.yml keeps two tries.
 * withoutCheckoutRetries leaves only the first try, so a test of a job's other
 * steps reads them as one checkout.
 */

/** @param {any} step */
export const isCheckoutRetry = step =>
  /_(again|third)$/.test(String(step?.id ?? '')) ||
  step?.name === 'Stop when the checkout failed twice' ||
  step?.name === 'Stop when the checkout failed three times' ||
  step?.name === 'Use the successful admission checkout' ||
  step?.name === "Clear the first try's folder" ||
  step?.name === "Clear the second try's folder";

/**
 * A step that runs only after a checkout try ran and failed: a clear, a third
 * try, or the stop after it. Its condition names that try's outcome alone,
 * because that try already ran under the first try's condition.
 * @param {any} step
 */
export const followsAFailedTry = step =>
  step?.name === "Clear the first try's folder" ||
  step?.name === "Clear the second try's folder" ||
  String(step?.id ?? '').endsWith('_third') ||
  step?.name === 'Stop when the checkout failed three times';

/** @param {any[]} steps */
export const withoutCheckoutRetries = steps =>
  steps.filter(step => !isCheckoutRetry(step));

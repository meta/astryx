// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The `--limit` value a command passes to its API function.
 *
 * @input The flag's text, as Commander gives it.
 * @output {@link limitArg}
 * @position clients/cli/lib — used by build, search, discover and
 *   experimental icon, whose API functions validate the value.
 */

/**
 * The `--limit` text as a number for the API to validate. Number(), not
 * parseInt(): parseInt truncates `1.5` and `5abc` into integers the API would
 * accept. Text that Number() reads as `NaN` passes through as written, so the
 * API's refusal names the value the caller gave. Blank text reads as `0`.
 * @param {string} raw
 * @returns {number}
 */
export function limitArg(raw) {
  const value = Number(raw);
  return Number.isNaN(value) ? /** @type {any} */ (raw) : value;
}

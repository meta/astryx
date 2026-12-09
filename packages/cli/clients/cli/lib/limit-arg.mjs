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
 * accept. Text that is not a number, blank text included, passes through as
 * written, so the API's refusal names the value the caller gave, not `NaN`
 * or `0`.
 * @param {string} raw
 * @returns {number}
 */
export function limitArg(raw) {
  const value = raw.trim() === '' ? NaN : Number(raw);
  return Number.isNaN(value) ? /** @type {any} */ (raw) : value;
}

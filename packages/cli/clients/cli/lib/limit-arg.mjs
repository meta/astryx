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
 * The `--limit` text as a number for the API to validate. Only a plain
 * decimal integer converts, as `--depth` reads its levels: Number() alone
 * also reads `0x10` as 16, `1e3` as 1000, `5.0` as 5 and blank text as 0,
 * counts the caller never wrote. Anything else passes through as written,
 * so the API's refusal names the value the caller gave.
 * @param {string} raw
 * @returns {number}
 */
export function limitArg(raw) {
  return /^\d+$/.test(raw) ? Number(raw) : /** @type {any} */ (raw);
}

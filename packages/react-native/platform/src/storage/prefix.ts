// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The one options object of the prefix-filtered store calls (`AstryxStorage.keys/clear`, `AstryxSecureStorage.keys/clear`,
 * `AstryxFiles.listCache/clearCache`), and the reader that still takes the bare string until 0.2.0.
 */

/** `prefix`: only the keys (or file names) that start with it; every one when omitted. */
export interface StoragePrefixOptions {
  readonly prefix?: string;
}

/** The prefix of a call: from the options object or, until 0.2.0, the bare string. */
export function prefixOf(
  options: StoragePrefixOptions | string | undefined,
): string | undefined {
  return typeof options === 'string' ? options : options?.prefix;
}

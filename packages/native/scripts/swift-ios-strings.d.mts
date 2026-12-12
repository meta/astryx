// Copyright (c) Meta Platforms, Inc. and affiliates.

export declare const SWIFT_IOS_STRINGS_DIR: string;
export declare const SWIFT_IOS_STRING_KEYS: string[];
export declare function readCoreCatalog(
  locale: string,
): Record<string, {defaultMessage: string; description: string}>;
export declare function renderSwiftIOSStrings(
  dir?: string,
): Record<string, string>;

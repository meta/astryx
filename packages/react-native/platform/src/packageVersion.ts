// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform package's version (its package.json `version`), for `AstryxPlatformInfo.packageVersion` and a host's
 * loader check. A constant rather than a JSON import so every bundler and the TypeScript build read it the same way;
 * src/platformInfo/platformInfo.test.ts keeps it equal to package.json.
 */
export const PLATFORM_PACKAGE_VERSION = '0.0.1-rc.61';

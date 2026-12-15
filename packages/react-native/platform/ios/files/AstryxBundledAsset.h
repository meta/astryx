// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFiles' `readBundledAsset` (version 4): a file the running bundle ships, read
// natively and streamed (no size limit), as UTF-8 text or base64. See AstryxBundledAsset.mm for the routes and the
// Preview boundary.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Where `uri` may be read from by the runtime of namespace `ns` (`app` or a Preview project's): the file URL to read,
 * or nil with `*reason` set (`not-allowed`, `invalid-uri`). `package` is the app package (NSBundle.mainBundle.bundleURL)
 * and `bundleURL` the runtime's own script URL (RCTBundleManager), both parameters so tests can pass their own.
 *
 * - The app's runtime: a `file://` URL inside `package`, or inside `<folder of a file bundleURL>/assets/` (the near-bundle
 *   assets of a bundle loaded from a file: an update); a bare name (no scheme) found in `package`. Anything else
 *   `not-allowed`.
 * - A Preview project's runtime: a `file://` URL only where AstryxNamespaceMayReadFile allows it (its own cache, its
 *   captures and picker results); never the app package or any other app file (`not-allowed`). Its sealed files
 *   (`astryx-sealed://`) are read by AstryxBundledAssetRead, not here.
 * Symlinks are resolved and the path standardized before any check, so `..` and a link cannot leave the folder.
 */
FOUNDATION_EXPORT NSURL *_Nullable AstryxBundledAssetFileURL(NSString *ns, NSString *uri, NSURL *package, NSURL *_Nullable bundleURL, NSString *_Nullable *_Nonnull reason);

/**
 * The whole read: `{status: ok, data, size}` or `{status: error, reason, message}` (reasons: `not-allowed`,
 * `missing-file`, `invalid-uri`, `invalid-option`, `invalid-data`, `io`). `sealed` answers a Preview project's
 * `astryx-sealed://project/<path>` from its own in-memory files (the registry's `sealedAssetData`; nil: none). Any thread
 * but main (it reads the file).
 */
FOUNDATION_EXPORT NSDictionary *AstryxBundledAssetRead(NSString *ns, NSString *_Nullable uri, NSString *_Nullable encoding, NSURL *package, NSURL *_Nullable bundleURL, NSData *_Nullable (^_Nullable sealed)(NSString *ns, NSURL *url));

NS_ASSUME_NONNULL_END

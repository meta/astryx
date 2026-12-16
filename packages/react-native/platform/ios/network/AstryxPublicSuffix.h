// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Public Suffix List (ICANN and private sections), read from the package's
// `public-suffix.txt` resource when the package carries one; without it every name is its own public suffix. See
// AstryxPublicSuffix.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

#ifdef __cplusplus
extern "C" {
#endif

/** The public suffix of `host` (ASCII, any case, a trailing dot ignored); nil for an empty name or an empty label. */
NSString *_Nullable AstryxPublicSuffixOf(NSString *host);

/** Whether `domain` is itself a public suffix (a wildcard binding or a cookie over it would span many sites). */
BOOL AstryxIsPublicSuffix(NSString *domain);

/** `host`'s registrable domain (its public suffix plus one label); nil when `host` is a public suffix itself. */
NSString *_Nullable AstryxRegistrableDomain(NSString *host);

/** The list's VERSION line ('' when the package carries no table). */
NSString *AstryxPublicSuffixListVersion(void);

/**
 * The table's text in `bundle`: its `AstryxPlatform_publicSuffix.bundle` (CocoaPods) or its own root (a Swift package's
 * module bundle); nil when `bundle` carries neither (the table is then empty and every rule fails safe).
 */
NSString *_Nullable AstryxPublicSuffixBundledText(NSBundle *bundle);

/** Test seam: parse `text` (the generated file's format) as the table; nil restores the bundled one. */
void AstryxPublicSuffixUseTable(NSString *_Nullable text);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END

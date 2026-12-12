// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The hardening script every AstryxWebView frame gets at document start (WebRTC removed,
// DNS prefetching off; src/web/hardening.ts explains it), and the WebKit settings that switch the same features off.
#import <WebKit/WebKit.h>

NS_ASSUME_NONNULL_BEGIN

FOUNDATION_EXPORT NSString *AstryxWebHardeningSource(void);

/**
 * The page-storage-off script (web view revision 7, `allowsPageStorage` false): the page gets no localStorage,
 * sessionStorage, indexedDB, caches or navigator.serviceWorker (src/web/hardening.ts WEB_PAGE_STORAGE_OFF). Every frame,
 * at document start; best effort (a Worker keeps its own globals), bounded by the store's lifetime.
 */
FOUNDATION_EXPORT NSString *AstryxWebPageStorageOffSource(void);

/**
 * Switches WebKit's peer connection (WebRTC), media device and DNS prefetching features off in `preferences`, where
 * this WebKit has the setting (private WKPreferences settings and feature flags, looked up at run time) and the app opted
 * in (AstryxWebPrivateHardeningEnabled). Returns the names it switched off (for the log; empty when off).
 */
FOUNDATION_EXPORT NSArray<NSString *> *AstryxWebHardenPreferences(WKPreferences *preferences);

/** Whether the app opted in to WebKit's private switches (Info.plist `AstryxWebViewPrivateHardening` = YES; default off). */
FOUNDATION_EXPORT BOOL AstryxWebPrivateHardeningEnabled(void);

#if ASTRYX_TEST_SEAMS
/**
 * Test seam: the opt-in as a test host would declare it in its Info.plist (`@YES`/`@NO`); nil restores the plist's value.
 * Compiled only into the XCTest build (ASTRYX_TEST_SEAMS: the podspec defines it only for `ASTRYX_POD_TESTS=1` pod
 * installs, scripts/ios-unit-tests.sh): an app binary has no override path (scripts/check-release-test-seams.sh).
 */
FOUNDATION_EXPORT void AstryxWebSetPrivateHardeningForTesting(NSNumber *_Nullable enabled);
#endif

NS_ASSUME_NONNULL_END

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The files module's XCTest seam (AstryxFilesService.mm defines it; XCTest builds only).
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

#if ASTRYX_TEST_SEAMS
/**
 * Tests: registers `task` as a download of namespace `ns` with the download center and returns the center as the
 * session delegate, so its real `URLSession:task:didReceiveChallenge:` can be driven without a session. XCTest build
 * only (ASTRYX_TEST_SEAMS).
 */
FOUNDATION_EXPORT id<NSURLSessionTaskDelegate> AstryxFilesDownloadDelegateForTesting(NSURLSessionTask *task, NSString *ns);
#endif

NS_ASSUME_NONNULL_END

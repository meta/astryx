// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The web view's feature report (src/specs/NativeAstryxWebViewInfo.ts): AstryxWebView's
// behaviour revision in this binary.
#import <Foundation/Foundation.h>

#import "AstryxWebViewInfoModule.h"
#import "AstryxWebViewInfoService.h"

NS_ASSUME_NONNULL_BEGIN

/** AstryxWebView's behaviour revision (the version history is in src/specs/NativeAstryxWebViewInfo.ts). */
FOUNDATION_EXPORT const double AstryxWebViewVersion;

@interface AstryxWebViewInfo : NSObject
@end

NS_ASSUME_NONNULL_END

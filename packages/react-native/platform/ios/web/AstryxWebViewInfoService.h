// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebViewInfoService: AstryxWebViewInfo's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxWebViewInfo.mm) holds one and
// forwards to it; another engine links AstryxWebViewInfoService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxWebViewInfoModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxWebViewInfoModule): the React Native module forwards here, and
 * another engine calls it directly. Any thread.
 */
@interface AstryxWebViewInfoService : NSObject <AstryxWebViewInfoModule>
@end

NS_ASSUME_NONNULL_END

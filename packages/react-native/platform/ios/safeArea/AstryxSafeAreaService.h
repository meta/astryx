// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxSafeAreaService: AstryxSafeArea's work behind its engine-neutral seam protocol,
// with no React Native dependency. React Native's Turbo Native Module (AstryxSafeArea.mm) holds one and forwards to it;
// another engine links AstryxSafeAreaService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>
#import "AstryxSafeAreaModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxSafeAreaModule): the React Native module forwards here, and
 * another engine calls it directly. Any thread.
 */
@interface AstryxSafeAreaService : NSObject <AstryxSafeAreaModule>
@end

NS_ASSUME_NONNULL_END

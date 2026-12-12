// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAppearanceService: AstryxAppearance's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxAppearance.mm) holds one and
// forwards to it; another engine links AstryxAppearanceService.mm and calls it directly.
#import <UIKit/UIKit.h>
#import "AstryxAppearanceModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxAppearanceModule): the React Native module forwards each
 * method here, and another engine calls it directly. `namespaceProvider` answers the namespace of the runtime the
 * calls come from (`app` for the app's own); anything else is a Preview project's runtime.
 */
@interface AstryxAppearanceService : NSObject <AstryxAppearanceModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END

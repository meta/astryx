// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxImageMarkupService: AstryxImageMarkup's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxImageMarkup.mm) holds one and
// forwards to it; another engine links AstryxImageMarkupService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxEngineHooks.h"
#import "AstryxImageMarkupModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxImageMarkupModule): the React Native module forwards each
 * method here, and another engine calls it directly. Main thread. `namespaceProvider` answers the namespace of the
 * runtime the calls come from (a namespaced runtime reads only its own files); `presenterProvider` the controller a
 * request's surface (its root tag) presents from. `dismissWithoutSaving` closes an open flow (it answers `cancelled`).
 */
@interface AstryxImageMarkupService : NSObject <AstryxImageMarkupModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
                        presenterProvider:(AstryxSurfacePresenterProvider)presenterProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
- (void)dismissWithoutSaving;
@end

NS_ASSUME_NONNULL_END

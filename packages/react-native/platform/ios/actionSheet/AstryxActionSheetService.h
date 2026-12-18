// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxActionSheetService: AstryxActionSheet's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxActionSheet.mm) holds one and
// forwards to it; another engine links AstryxActionSheetService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxEngineHooks.h"
#import "AstryxActionSheetModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxActionSheetModule): the React Native module forwards each
 * method here, and another engine calls it directly. Main thread. `namespaceProvider` answers the namespace of the
 * runtime the calls come from; `presenterProvider` the controller a request's surface (its root tag) presents from.
 */
@interface AstryxActionSheetService : NSObject <AstryxActionSheetModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
                        presenterProvider:(AstryxSurfacePresenterProvider)presenterProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPlatformInfoService: AstryxPlatformInfo's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxPlatformInfo.mm) holds one and
// forwards to it; another engine links AstryxPlatformInfoService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxPlatformInfoModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxPlatformInfoModule): the React Native module forwards each
 * method here, and another engine calls it directly. `namespaceProvider` answers the namespace of the runtime the calls
 * come from (`app` for the app's own); a Preview project's runtime reads no process or install facts. `compatChecks`
 * answers the engine's private touchpoints the package leans on, checked in this binary.
 */
@interface AstryxPlatformInfoService : NSObject <AstryxPlatformInfoModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
                             compatChecks:(NSArray<AstryxPlatformInfoSeamPlatformCompatCheck *> * (^)(void))compatChecks NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END

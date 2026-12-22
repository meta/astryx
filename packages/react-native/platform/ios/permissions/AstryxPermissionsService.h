// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPermissionsService: AstryxPermissions's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxPermissions.mm) holds one and
// forwards to it; another engine links AstryxPermissionsService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxPermissionsModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxPermissionsModule): the React Native module forwards each
 * method here, and another engine calls it directly. `namespaceProvider` answers the namespace of the runtime the calls
 * come from: a namespaced runtime passes the capability gate first.
 */
@interface AstryxPermissionsService : NSObject <AstryxPermissionsModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END

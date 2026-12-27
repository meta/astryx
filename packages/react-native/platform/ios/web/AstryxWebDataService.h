// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebDataService: AstryxWebData's work behind its engine-neutral seam protocol,
// with no React Native dependency. React Native's Turbo Native Module (AstryxWebData.mm) holds one and forwards to it;
// another engine links AstryxWebDataService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxWebDataModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxWebDataModule). Any thread. `namespaceProvider` answers the
 * namespace of the runtime the calls come from; `imageLoaderProvider` answers the engine's image loader whose decoded
 * images `clear` empties in the app's runtime (nil: none to empty).
 */
@interface AstryxWebDataService : NSObject <AstryxWebDataModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider imageLoaderProvider:(id _Nullable (^)(void))imageLoaderProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxImagesWork: AstryxImages's work behind its engine-neutral seam protocol, with no
// React Native dependency. React Native's Turbo Native Module (AstryxImages.mm) holds one and forwards to it; another
// engine links AstryxImagesWork.mm and calls it directly.
#import <Foundation/Foundation.h>

#import "AstryxImagesModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work behind the generated seam (AstryxImagesModule): any engine calls it; the Turbo Native Module
 * (AstryxImages.mm) forwards React Native's calls to it. `runtimeNamespace` names the calling runtime ("app" for the app's own).
 */
@interface AstryxImagesWork : NSObject <AstryxImagesModule>
@property (nonatomic, copy) NSString *_Nullable (^runtimeNamespace)(void);
@end

NS_ASSUME_NONNULL_END

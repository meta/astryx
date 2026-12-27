// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxIconsWork: AstryxIcons's work behind its engine-neutral seam protocol, with no
// React Native dependency. React Native's Turbo Native Module (AstryxIcons.mm) holds one and forwards to it; another
// engine links AstryxIconsWork.mm and calls it directly.
#import <Foundation/Foundation.h>

#import "AstryxIconsModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work behind the generated seam (AstryxIconsModule): any engine calls it; the Turbo Native Module
 * (AstryxIcons.mm) forwards React Native's calls to it. `runtimeNamespace` names the calling runtime ("app" for the app's own).
 */
@interface AstryxIconsWork : NSObject <AstryxIconsModule>
@property (nonatomic, copy) NSString *_Nullable (^runtimeNamespace)(void);
@end

NS_ASSUME_NONNULL_END

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxClipboardService: AstryxClipboard's work behind its engine-neutral seam
// protocol, with no React Native dependency. React Native's Turbo Native Module (AstryxClipboard.mm) holds one and
// forwards to it; another engine links AstryxClipboardService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxClipboardModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxClipboardModule): the React Native module forwards each method
 * here, and another engine calls it directly. Main thread (UIPasteboard). `namespaceProvider` answers the namespace of
 * the runtime the calls come from: a namespaced runtime's reads (and writes under its policy) ask the person first.
 */
@interface AstryxClipboardService : NSObject <AstryxClipboardModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END

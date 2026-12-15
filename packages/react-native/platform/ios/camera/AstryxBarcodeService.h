// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxBarcodeService: AstryxBarcode's work behind its engine-neutral seam protocol,
// with no React Native dependency. React Native's Turbo Native Module (AstryxBarcode.mm) holds one and forwards to it;
// another engine links AstryxBarcodeService.mm and calls it directly.
#import <Foundation/Foundation.h>
#import "AstryxBarcodeModule.h"

NS_ASSUME_NONNULL_BEGIN

/**
 * The module's work, behind the engine-neutral seam (AstryxBarcodeModule): the React Native module forwards here, and
 * another engine calls it directly. Any thread (Vision runs on a utility queue). `namespaceProvider` answers the
 * namespace of the runtime the calls come from: a namespaced runtime decodes only its own files, after the camera consent.
 */
@interface AstryxBarcodeService : NSObject <AstryxBarcodeModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
@end

NS_ASSUME_NONNULL_END

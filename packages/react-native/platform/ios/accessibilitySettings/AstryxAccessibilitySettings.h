// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The accessibility settings TurboModule (UIAccessibility and Accessibility framework
// settings). See AstryxAccessibilitySettings.mm.
#import <Foundation/Foundation.h>

#import "AstryxAccessibilitySettingsModule.h"
#import "AstryxAccessibilitySettingsService.h"

#ifdef __cplusplus
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>

NS_ASSUME_NONNULL_BEGIN

// The generated base class carries the change event's emitter (`emitOnSettingsChange:`).
@interface AstryxAccessibilitySettings : NativeAstryxAccessibilitySettingsSpecBase
@end

NS_ASSUME_NONNULL_END
#endif

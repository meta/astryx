// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The permissions TurboModule: a permission's state, and the system prompt on request.
// See AstryxPermissions.mm.
#import <Foundation/Foundation.h>

#import "AstryxPermissionsModule.h"
#import "AstryxPermissionsService.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxPermissions : NSObject
@end

/** The reason a permission the app never declared answers (one token for both platforms). */
FOUNDATION_EXPORT NSString *const AstryxPermissionNotDeclared;

/**
 * Whether the app declares the camera's usage string (`NSCameraUsageDescription`, a non-empty string) in `info` (its
 * Info.plist dictionary). Without it the system prompt terminates the app, so the module answers instead (pure).
 */
FOUNDATION_EXPORT BOOL AstryxCameraUsageDeclared(NSDictionary *_Nullable info);

/** Whether the app declares the microphone's usage string (`NSMicrophoneUsageDescription`, a non-empty string) in `info` (pure). */
FOUNDATION_EXPORT BOOL AstryxMicrophoneUsageDeclared(NSDictionary *_Nullable info);

NS_ASSUME_NONNULL_END

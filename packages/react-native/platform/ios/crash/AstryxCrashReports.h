// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The app's own crash reports (src/specs/NativeAstryxCrashReports.ts): MetricKit crash
// diagnostics, uncaught Objective-C exceptions and fatal signals, kept on the device. Off unless the app declares
// `AstryxCrashReports` = YES (Bool) in its Info.plist. See AstryxCrashReports.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxCrashReports : NSObject
@end

/** Whether the app declared `AstryxCrashReports` = YES (a true Bool) in its Info.plist; read once. */
FOUNDATION_EXPORT BOOL AstryxCrashReportsEnabled(void);

NS_ASSUME_NONNULL_END

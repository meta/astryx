// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxShellLaunch.h.
#import "AstryxShellLaunch.h"

#import "AstryxAppearance.h"
#import "AstryxFontWarmup.h"
#import "AstryxTestProbes.h"

/** The navigation capability's launch warm-up (navigation/AstryxNavigationWarmUp.h), reached by name. */
@protocol AstryxShellLaunchWarmUp <NSObject>
+ (void)scheduleLaunchWarmUpWithRecord:(NSUInteger)record save:(void (^)(NSUInteger record))save;
@end

/** The warm-up's launch record: one small file in the app's caches folder (a purged cache only skips one warm-up). */
static NSURL *_Nullable AstryxLaunchWarmUpRecordURL(void)
{
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  return caches != nil ? [caches URLByAppendingPathComponent:@"AstryxNavigationLaunchChrome" isDirectory:NO] : nil;
}

/** The record the file holds (a decimal number), 0 when none or unreadable. */
static NSUInteger AstryxLaunchWarmUpReadRecord(void)
{
  NSURL *url = AstryxLaunchWarmUpRecordURL();
  NSData *data = url != nil ? [NSData dataWithContentsOfURL:url options:0 error:nil] : nil;
  if (data.length == 0 || data.length > 16) return 0;
  long long value = [[NSString alloc] initWithData:data encoding:NSASCIIStringEncoding].longLongValue;
  return value > 0 ? (NSUInteger)value : 0;
}

/** Replaces the record (0 removes the file), off the main thread. */
static void AstryxLaunchWarmUpWriteRecord(NSUInteger record)
{
  NSURL *url = AstryxLaunchWarmUpRecordURL();
  if (url == nil) return;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    if (record == 0) {
      [NSFileManager.defaultManager removeItemAtURL:url error:nil];
    } else {
      [[[NSString stringWithFormat:@"%lu", (unsigned long)record] dataUsingEncoding:NSASCIIStringEncoding] writeToURL:url options:NSDataWritingAtomic error:nil];
    }
  });
}

void AstryxShellLaunchBegin(NSDictionary *info, NSDictionary<NSString *, NSString *> *arguments)
{
  // The launch font warm-up, first: queued on a background queue so the system font and the launch theme's faces are
  // created while React Native starts and loads the bundle, off the JavaScript thread's first text measure. Nothing
  // waits for it. `-AstryxFontWarmup 0` leaves it out (a launch measurement's comparison run).
  if (![arguments[@"AstryxFontWarmup"] isEqualToString:@"0"]) AstryxFontWarmupStart(info);
  AstryxTestProbesInstall(arguments);
}

void AstryxShellWindowWillShow(UIWindow *window)
{
  // Before React Native makes the window key: the first frame and the status bar glyphs start in the saved choice
  // instead of cross-fading from the system's style once the JavaScript runs.
  AstryxAppearanceApplySaved(window);
}

void AstryxShellWindowDidShow(UIWindow *window)
{
  AstryxAppearanceSettleStatusBar(window);
  // After the window's first commit, in the main thread's idle time while the JavaScript renders the first screen.
  Class<AstryxShellLaunchWarmUp> warmUp = (Class<AstryxShellLaunchWarmUp>)NSClassFromString(@"AstryxNavigationWarmUp");
  if ([(id)warmUp respondsToSelector:@selector(scheduleLaunchWarmUpWithRecord:save:)]) {
    [warmUp scheduleLaunchWarmUpWithRecord:AstryxLaunchWarmUpReadRecord() save:^(NSUInteger record) {
      AstryxLaunchWarmUpWriteRecord(record);
    }];
  }
}

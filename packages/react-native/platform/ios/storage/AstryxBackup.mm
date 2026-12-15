// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app's iOS backup policy (AstryxBackup.h): the Info.plist read, the exclusion mark, the start pass, and the launch
// hook that runs the pass once the app has finished launching (before React Native mounts anything).
#import "AstryxBackup.h"
#import "AstryxLogRedaction.h"

#import <UIKit/UIKit.h>
#import <os/log.h>

AstryxBackupPolicy AstryxBackupPolicyFromPlistValue(id _Nullable value)
{
  return [value isKindOfClass:NSString.class] && [[(NSString *)value lowercaseString] isEqualToString:@"none"] ? AstryxBackupPolicyNone : AstryxBackupPolicySystem;
}

AstryxBackupPolicy AstryxBackupPolicyFromInfoPlist(void)
{
  static AstryxBackupPolicy policy;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    policy = AstryxBackupPolicyFromPlistValue([NSBundle.mainBundle objectForInfoDictionaryKey:@"AstryxBackup"]);
  });
  return policy;
}

BOOL AstryxBackupIsExcluded(NSURL *url)
{
  NSNumber *excluded = nil;
  return [url getResourceValue:&excluded forKey:NSURLIsExcludedFromBackupKey error:nil] && excluded.boolValue;
}

BOOL AstryxBackupMarkExcluded(NSURL *url, AstryxBackupPolicy policy)
{
  if (policy != AstryxBackupPolicyNone) return NO;
  if (![NSFileManager.defaultManager fileExistsAtPath:url.path]) return NO;
  NSError *error = nil;
  if (![url setResourceValue:@YES forKey:NSURLIsExcludedFromBackupKey error:&error]) {
    // The folder's last path component only (a container path names the app's home), and the error's domain and code.
    os_log_error(os_log_create("org.astryx.platform", "backup"), "backup exclusion of %{public}@ not set: %{public}@ %ld", AstryxLogText(url.lastPathComponent), error.domain ?: @"unknown", (long)error.code);
    return NO;
  }
  return YES;
}

NSArray<NSURL *> *AstryxBackupApplyPolicy(AstryxBackupPolicy policy, NSURL *container)
{
  if (policy != AstryxBackupPolicyNone) return @[];
  NSMutableArray<NSURL *> *marked = [NSMutableArray array];
  NSURL *documents = [container URLByAppendingPathComponent:@"Documents" isDirectory:YES];
  NSURL *library = [container URLByAppendingPathComponent:@"Library" isDirectory:YES];
  if (AstryxBackupMarkExcluded(documents, policy)) [marked addObject:documents];
  if (AstryxBackupMarkExcluded(library, policy)) [marked addObject:library];
  NSArray<NSURL *> *children = [NSFileManager.defaultManager contentsOfDirectoryAtURL:library includingPropertiesForKeys:nil options:0 error:nil];
  for (NSURL *child in children) {
    if ([child.lastPathComponent isEqualToString:@"Caches"]) continue;
    if (AstryxBackupMarkExcluded(child, policy)) [marked addObject:child];
  }
  return marked;
}

/** The start pass at launch (the registration lives in a class of its own, as the web data start hook does). */
@interface AstryxBackupStartup : NSObject
@end

@implementation AstryxBackupStartup

+ (void)load
{
  if (AstryxBackupPolicyFromInfoPlist() != AstryxBackupPolicyNone) return;
  [NSNotificationCenter.defaultCenter addObserverForName:UIApplicationDidFinishLaunchingNotification object:nil queue:nil usingBlock:^(NSNotification *note) {
    // Off the main thread: a handful of setxattr calls, nothing a page or a screen waits for.
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
      NSArray<NSURL *> *marked = AstryxBackupApplyPolicy(AstryxBackupPolicyNone, [NSURL fileURLWithPath:NSHomeDirectory() isDirectory:YES]);
      os_log_info(os_log_create("org.astryx.platform", "backup"), "backup policy none: %lu container(s) excluded from backup", (unsigned long)marked.count);
    });
  }];
}

@end

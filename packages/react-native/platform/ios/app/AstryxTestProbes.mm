// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxTestProbes.h. TEST PROBES, NOT API.
#import "AstryxTestProbes.h"

#import <math.h>

#import "AstryxPlatformRegistry.h"
#import "AstryxStorageNamespace.h"

NSString *const AstryxTestProbeForceNamespaceArgument = @"astryxForceProjectNamespace";
NSString *const AstryxTestProbeLeakArgument = @"astryxLeakProbe";
NSString *const AstryxTestProbeLeakRequestFile = @"leak-probe-request.json";
NSString *const AstryxTestProbeLeakSnapshotFile = @"leak-probe-snapshot.json";

// Test-only process state (host-state.json): set once when the probes start from their launch arguments.
static BOOL sInstalled;
static AstryxLeakSnapshotProvider sLeakSnapshotProvider;
static double sLeakAnswered;
static dispatch_source_t sLeakTimer;

void AstryxTestProbesSetLeakSnapshotProvider(AstryxLeakSnapshotProvider _Nullable provider)
{
  @synchronized([AstryxPlatformRegistry class]) {
    sLeakSnapshotProvider = [provider copy];
  }
}

static AstryxLeakSnapshotProvider _Nullable AstryxLeakSnapshotProviderNow(void)
{
  @synchronized([AstryxPlatformRegistry class]) {
    return sLeakSnapshotProvider;
  }
}

NSURL *AstryxTestProbesDirectory(void)
{
  // The same folder AstryxFiles uses for the app runtime (its `cacheDirectory`, namespace `app`).
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  return [[caches URLByAppendingPathComponent:@"AstryxFiles" isDirectory:YES] URLByAppendingPathComponent:@"app" isDirectory:YES];
}

double AstryxTestProbesRequestIn(NSData *_Nullable content)
{
  if (content.length == 0) return NAN;
  id json = [NSJSONSerialization JSONObjectWithData:content options:0 error:nil];
  id request = [json isKindOfClass:[NSDictionary class]] ? json[@"request"] : nil;
  return [request isKindOfClass:[NSNumber class]] ? [request doubleValue] : NAN;
}

NSData *AstryxTestProbesSnapshotContent(double request, NSString *snapshotJSON)
{
  id snapshot = [NSJSONSerialization JSONObjectWithData:[snapshotJSON dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data] options:0 error:nil] ?: snapshotJSON;
  return [NSJSONSerialization dataWithJSONObject:@{@"request" : @(request), @"snapshot" : snapshot} options:0 error:nil] ?: [NSData data];
}

static void AstryxInstallForcedNamespace(NSString *ns)
{
  // A project namespace only (`project-…`): the app's own namespace or another word would widen, not restrict.
  if (![ns hasPrefix:AstryxProjectNamespacePrefix] || ns.length <= AstryxProjectNamespacePrefix.length) return;
  AstryxPlatformRegistry.shared.forcedNamespaceForAppViews = ns;
}

static void AstryxInstallLeakChannel(void)
{
  NSURL *directory = AstryxTestProbesDirectory();
  [NSFileManager.defaultManager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:nil];
  NSURL *requestFile = [directory URLByAppendingPathComponent:AstryxTestProbeLeakRequestFile isDirectory:NO];
  NSURL *snapshotFile = [directory URLByAppendingPathComponent:AstryxTestProbeLeakSnapshotFile isDirectory:NO];
  [NSFileManager.defaultManager removeItemAtURL:requestFile error:nil];
  [NSFileManager.defaultManager removeItemAtURL:snapshotFile error:nil];
  sLeakAnswered = NAN;
  // The request file's content, four times a second on the main queue (content, never a timestamp: no required-reason API).
  sLeakTimer = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, dispatch_get_main_queue());
  dispatch_source_set_timer(sLeakTimer, dispatch_time(DISPATCH_TIME_NOW, 0), 250 * NSEC_PER_MSEC, 50 * NSEC_PER_MSEC);
  dispatch_source_set_event_handler(sLeakTimer, ^{
    double request = AstryxTestProbesRequestIn([NSData dataWithContentsOfURL:requestFile]);
    if (isnan(request) || request == sLeakAnswered) return;
    sLeakAnswered = request;
    // Two more main-queue turns: the cycle the harness just finished (an unmount, a dismissal) has run its deallocations.
    dispatch_async(dispatch_get_main_queue(), ^{
      dispatch_async(dispatch_get_main_queue(), ^{
        AstryxLeakSnapshotProvider provider = AstryxLeakSnapshotProviderNow();
        NSString *json = provider != nil ? provider(request) : nil;
        if (json != nil) [AstryxTestProbesSnapshotContent(request, json) writeToURL:snapshotFile atomically:YES];
      });
    });
  });
  dispatch_resume(sLeakTimer);
}

void AstryxTestProbesInstall(NSDictionary<NSString *, NSString *> *arguments)
{
  if (sInstalled || arguments.count == 0) return;
  sInstalled = YES;
  NSString *forced = arguments[AstryxTestProbeForceNamespaceArgument];
  if (forced.length > 0) AstryxInstallForcedNamespace(forced);
  if ([arguments[AstryxTestProbeLeakArgument] isEqualToString:@"1"]) AstryxInstallLeakChannel();
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxIcons: `prefetch({uris, scale})` loads a theme's remote (http/https) icon masks into AstryxIconCache so every
// AstryxIconView of the set draws in its first frame (the library calls it when its icon set changes). Misses only;
// the promise resolves with the counts once the last one has landed or failed (status ok / partial / unavailable).
// A Preview project's runtime gets `not-allowed` and nothing is fetched: the cache's session is the app's, and a
// project's requests go only through its own networking (namespace session, no Origin, public-suffix rules), which
// this module does not route through yet (README § Preview boundary).
// The work sits behind the generated seam (AstryxIconsModule, in AstryxIconsWork); the Turbo Native Module
// (AstryxIcons.mm) forwards to it.
#import "AstryxIcons.h"

#import "AstryxIconCache.h"
#import "AstryxIconsModule.h"
#import "../storage/AstryxStorageNamespace.h"
#import "AstryxIconsWork.h"

static NSDictionary *AstryxPrefetchResult(NSUInteger loaded, NSUInteger failed)
{
  NSString *status = failed == 0 ? @"ok" : loaded == 0 ? @"unavailable" : @"partial";
  return @{@"status" : status, @"loaded" : @(loaded), @"failed" : @(failed), @"reason" : failed == 0 ? @"" : @"fetch-failed", @"message" : failed == 0 ? @"" : [NSString stringWithFormat:@"%lu icon masks did not load", (unsigned long)failed]};
}

// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxIcons.ts).
static const double kModuleVersion = 1;

@implementation AstryxIconsWork

- (AstryxIconsSeamConstants *)constants
{
  return [[AstryxIconsSeamConstants alloc] initWithVersion:kModuleVersion];
}

- (BOOL)isSupported
{
  return YES;
}

- (AstryxIconsSeamCacheInfo *)cacheInfo
{
  return [[AstryxIconsSeamCacheInfo alloc] initWithCount:(double)[AstryxIconCache shared].count];
}

static AstryxIconsSeamPrefetchResult *AstryxPrefetchSeamResult(NSDictionary *result)
{
  return [[AstryxIconsSeamPrefetchResult alloc] initWithStatus:result[@"status"]
                                                        loaded:[result[@"loaded"] doubleValue]
                                                        failed:[result[@"failed"] doubleValue]
                                                        reason:result[@"reason"]
                                                       message:result[@"message"]];
}

- (void)prefetch:(AstryxIconsSeamPrefetchRequest *)request resolve:(void (^)(AstryxIconsSeamPrefetchResult *))resolve reject:(AstryxSeamReject)reject
{
  // The app's runtime only: a project's runtime (its namespace, handed by the project host) never borrows the app's
  // session. Its icon views still draw local masks; remote ones load as each view asks.
  NSString *ns = self.runtimeNamespace != nil ? self.runtimeNamespace() : @"app";
  if (![ns isEqualToString:@"app"]) {
    resolve(AstryxPrefetchSeamResult(@{@"status" : @"not-allowed", @"loaded" : @0, @"failed" : @0, @"reason" : @"not-allowed", @"message" : @"Icon prefetch runs in the app's runtime only."}));
    return;
  }
  AstryxIconCache *cache = [AstryxIconCache shared];
  CGFloat scale = (CGFloat)request.scale;
  // Remote masks only: a local one decodes synchronously in the view's updateProps, and a hundred of them here would
  // be a hundred decodes on the main queue at startup for nothing.
  NSMutableArray<NSString *> *missing = [NSMutableArray new];
  for (NSString *uri in request.uris) {
    if ([uri isKindOfClass:[NSString class]] && [AstryxIconCache isRemoteURI:uri] && [cache cachedImageForURI:uri scale:scale] == nil) [missing addObject:uri];
  }
  if (missing.count == 0) {
    resolve(AstryxPrefetchSeamResult(AstryxPrefetchResult(0, 0)));
    return;
  }
  __block NSUInteger pending = missing.count;
  __block NSUInteger loaded = 0;
  __block NSUInteger failed = 0;
  for (NSString *uri in missing) {
    [cache loadURI:uri scale:scale completion:^(UIImage *_Nullable image) {
      if (image != nil) loaded += 1;
      else failed += 1;
      pending -= 1;
      if (pending == 0) resolve(AstryxPrefetchSeamResult(AstryxPrefetchResult(loaded, failed)));
    }];
  }
}

@end

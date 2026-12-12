// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxImagesWork: `prefetch({uris, cachePolicy})` loads pictures into AstryxImagePipeline's caches (one load per URL,
// low priority) and `clearCache({memory, disk})` empties them. The app's runtime only: a Preview project's runtime
// answers `not-allowed` and touches nothing. No React Native dependency; the Turbo Native Module (AstryxImages.mm)
// forwards to it.
#import "AstryxImagesWork.h"

#import "AstryxImagePipeline.h"

static const double kModuleVersion = 1;

static AstryxImagesSeamPrefetchResult *AstryxImagesPrefetchResult(NSUInteger loaded, NSUInteger failed)
{
  NSString *status = failed == 0 ? @"ok" : loaded == 0 ? @"unavailable" : @"partial";
  NSString *message = failed == 0 ? @"" : [NSString stringWithFormat:@"%lu pictures did not load", (unsigned long)failed];
  return [[AstryxImagesSeamPrefetchResult alloc] initWithStatus:status loaded:loaded failed:failed reason:failed == 0 ? @"" : @"fetch-failed" message:message];
}

@implementation AstryxImagesWork

- (AstryxImagesSeamConstants *)constants
{
  return [[AstryxImagesSeamConstants alloc] initWithVersion:kModuleVersion];
}

- (BOOL)isAppRuntime
{
  NSString *ns = self.runtimeNamespace != nil ? self.runtimeNamespace() : @"app";
  return [ns isEqualToString:@"app"];
}

- (void)prefetch:(AstryxImagesSeamPrefetchRequest *)request resolve:(void (^)(AstryxImagesSeamPrefetchResult *))resolve reject:(AstryxSeamReject)reject
{
  if (![self isAppRuntime]) {
    resolve([[AstryxImagesSeamPrefetchResult alloc] initWithStatus:@"not-allowed" loaded:0 failed:0 reason:@"not-allowed" message:@"Image prefetch runs in the app's runtime only."]);
    return;
  }
  BOOL decode = ![request.cachePolicy isEqualToString:@"disk"];
  NSMutableArray<NSURL *> *urls = [NSMutableArray array];
  NSUInteger failed = 0;
  for (NSString *uri in [NSOrderedSet orderedSetWithArray:request.uris]) {
    NSURL *url = [uri isKindOfClass:NSString.class] ? [AstryxImagePipeline URLForURI:uri] : nil;
    if (url != nil && [AstryxImagePipeline canLoadURL:url]) [urls addObject:url];
    else failed += 1;
  }
  if (urls.count == 0) {
    resolve(AstryxImagesPrefetchResult(0, failed));
    return;
  }
  __block NSUInteger pending = urls.count, loaded = 0, missed = failed;
  for (NSURL *url in urls) {
    [AstryxImagePipeline.shared prefetchURL:url decode:decode completion:^(BOOL ok) {
      if (ok) loaded += 1;
      else missed += 1;
      if (--pending == 0) resolve(AstryxImagesPrefetchResult(loaded, missed));
    }];
  }
}

- (void)clearCache:(AstryxImagesSeamClearRequest *)request resolve:(void (^)(AstryxImagesSeamClearResult *))resolve reject:(AstryxSeamReject)reject
{
  if (![self isAppRuntime]) {
    resolve([[AstryxImagesSeamClearResult alloc] initWithStatus:@"not-allowed" reason:@"not-allowed" message:@"The image caches are the app's."]);
    return;
  }
  if (request.memory) [AstryxImagePipeline.shared clearMemory];
  AstryxImagesSeamClearResult *done = [[AstryxImagesSeamClearResult alloc] initWithStatus:@"ok" reason:@"" message:@""];
  if (!request.disk) {
    resolve(done);
    return;
  }
  [AstryxImagePipeline.shared clearDiskWithCompletion:^{
    resolve(done);
  }];
}

@end

// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxImageMarkup: the image markup flow as a promise (`markup({uri, rootTag?})` → {status: ok | cancelled | error,
// reason, message, uri, width, height, contentType}).
//
// The UIKit work is AstryxImageMarkupPresenter.swift (PencilKit over the image, the tool picker, the flatten and the
// encode), reached by name through AstryxImageMarkupPresenting.h; this file is the module's work around it.
// All on the main queue: one flow at a time (`busy`), presented from the calling surface's controller (`no-window`
// without one; a Preview project's request never falls back to the key window's top-most controller). The source must
// be a `file://` URL (`invalid-option`); a Preview project marks up only files it may read (AstryxNamespaceMayReadFile
// on the symlink-resolved path, as AstryxPdfModule; `not-allowed`, also under the app's `block` override for `files`).
// Save's bytes are written into the calling runtime's AstryxFiles cache as `markup-<uuid>.png|jpg` through a hidden
// temporary file committed only if the namespace's cache was not cleared since the flow opened (AstryxFilesCache.h).
// Logged at debug level (os_log, subsystem org.astryx.platform, category imageMarkup): how a flow ended, never a path.
#import "AstryxImageMarkup.h"
#import "AstryxImageMarkupPresenting.h"
#import "AstryxCapabilityGate.h"
#import "AstryxFilesCache.h"
#import "AstryxProjectNetworking.h"
#import "AstryxStorageNamespace.h"

#import <UIKit/UIKit.h>
#import <os/log.h>

static os_log_t AstryxImageMarkupLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "imageMarkup");
  });
  return log;
}

static AstryxImageMarkupSeamNativeResult *AstryxImageMarkupFailure(NSString *reason, NSString *message)
{
  return [[AstryxImageMarkupSeamNativeResult alloc] initWithStatus:@"error" reason:reason message:message uri:@"" width:0 height:0 contentType:@""];
}

static const double kModuleVersion = 1;

@implementation AstryxImageMarkupService {
  NSString * (^_namespaceProvider)(void);
  AstryxSurfacePresenterProvider _presenterProvider;
  id<AstryxImageMarkupPresenting> _presenter;
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider presenterProvider:(AstryxSurfacePresenterProvider)presenterProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
    _presenterProvider = [presenterProvider copy];
  }
  return self;
}

- (void)dismissWithoutSaving
{
  id<AstryxImageMarkupPresenting> presenter = _presenter;
  dispatch_async(dispatch_get_main_queue(), ^{
    [presenter dismissWithoutSaving];
  });
}

- (void)markup:(AstryxImageMarkupSeamRequest *)request resolve:(void (^)(AstryxImageMarkupSeamNativeResult *value))resolve reject:(AstryxSeamReject)reject
{
  Class<AstryxImageMarkupPresenting> presenterClass = AstryxImageMarkupPresenterClass();
  if (presenterClass == nil) {
    // The Swift half is not in this binary (a build that linked the Objective-C target alone).
    resolve(AstryxImageMarkupFailure(@"error", @"The markup presenter is not linked"));
    return;
  }
  NSString *uri = request.uri ?: @"";
  NSURL *url = [NSURL URLWithString:uri];
  if (url == nil || !url.isFileURL) {
    resolve(AstryxImageMarkupFailure(@"invalid-option", @"A file:// URL"));
    return;
  }
  NSString *ns = _namespaceProvider();
  // The path the flow opens, symlinks resolved: the project check below reads this one, not the URI as given.
  NSURL *resolved = url.URLByResolvingSymlinksInPath;
  if (![ns isEqualToString:@"app"]) {
    if (AstryxCapabilityBlocked(@"files", ns)) {
      resolve(AstryxImageMarkupFailure(@"not-allowed", @"Files are not allowed for this Preview project"));
      return;
    }
    if (!AstryxNamespaceMayReadFile(ns, resolved)) {
      resolve(AstryxImageMarkupFailure(@"not-allowed", @"This project may not read that file"));
      return;
    }
  }
  if (_presenter == nil) _presenter = [(Class)presenterClass new];
  if (_presenter.isPresenting) {
    resolve(AstryxImageMarkupFailure(@"busy", @"A markup flow is already open"));
    return;
  }
  UIViewController *presenter = _presenterProvider(request.rootTag, ns, NULL);
  if (presenter == nil) {
    resolve(AstryxImageMarkupFailure(@"no-window", @"No surface to present over"));
    return;
  }
  // Read when the flow opens: a clear of the namespace's cache (a sign-out) while it is up drops the saved file.
  uint64_t generation = AstryxFilesCacheGeneration(ns);
  // Called by the presenter OFF the main queue (with the encode): AstryxFilesTemporaryURLForName and
  // AstryxFilesCommitIfGeneration are safe from any thread (AstryxFilesCache.h; the commit and the generation share one lock).
  AstryxImageMarkupWriter write = ^NSURL *(NSData *bytes, NSString *fileExtension) {
    NSString *name = [NSString stringWithFormat:@"markup-%@.%@", NSUUID.UUID.UUIDString.lowercaseString, fileExtension];
    NSURL *temporary = AstryxFilesTemporaryURLForName(ns, name);
    if (temporary == nil) return nil;
    if (![bytes writeToURL:temporary options:0 error:nil]) {
      [NSFileManager.defaultManager removeItemAtURL:temporary error:nil];
      return nil;
    }
    return AstryxFilesCommitIfGeneration(ns, generation, temporary, name);
  };
  os_log_debug(AstryxImageMarkupLog(), "markup: opening");
  [_presenter presentWithFileURL:resolved
                            from:presenter
                           write:write
                      completion:^(NSDictionary<NSString *, id> *result) {
                        os_log_debug(AstryxImageMarkupLog(), "markup: %{public}@ %{public}@", result[@"status"], result[@"reason"]);
                        resolve([[AstryxImageMarkupSeamNativeResult alloc] initWithStatus:result[@"status"]
                                                                                   reason:result[@"reason"]
                                                                                  message:result[@"message"]
                                                                                      uri:result[@"uri"]
                                                                                    width:[result[@"width"] doubleValue]
                                                                                   height:[result[@"height"] doubleValue]
                                                                              contentType:result[@"contentType"]]);
                      }];
}

// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxImageMarkup.ts).
- (AstryxImageMarkupSeamConstants *)constants
{
  return [[AstryxImageMarkupSeamConstants alloc] initWithVersion:kModuleVersion isSupported:@YES];
}

@end

// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFilePicker: the system pickers as a promise (`pick(options, onLoading)` → {status: picked | cancelled |
// unavailable, files: [{uri, name, size, type}], reason, message}) and the sources this device offers (`getSources()`,
// read once on its first call, off the main queue). `onLoading` fires when the photo picker has closed and its items still load.
//
// The UIKit work is AstryxFilePickerPresenter.swift (PHPickerViewController, UIImagePickerController,
// UIDocumentPickerViewController), reached by name through AstryxFilePickerPresenting.h; this file is the
// codegen-conforming module around it. All on the main queue: one picker at a time (`busy`), presented from the top-most
// view controller (`no-window` without one; `unavailable` with reason `no-presenter` when the Swift half is not linked).
// Logged at debug level (os_log, subsystem org.astryx.platform, category filePicker): the source and how it
// ended, never a file name.
#import "AstryxFilePicker.h"
#import "AstryxFilePickerPresenting.h"
#import "AstryxStorageNamespace.h"

#import <AVFoundation/AVFoundation.h>
#import <UIKit/UIKit.h>
#import <os/log.h>

static os_log_t AstryxFilePickerLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "filePicker");
  });
  return log;
}

static AstryxFilePickerSeamPickResult *AstryxFilePickerUnavailable(NSString *reason)
{
  return [[AstryxFilePickerSeamPickResult alloc] initWithStatus:@"unavailable" files:@[] reason:reason message:@""];
}

/** The presenter's answer (status, files of {uri, name, size, type}, reason, message) as the typed record. */
static AstryxFilePickerSeamPickResult *AstryxFilePickerTypedResult(NSDictionary<NSString *, id> *result)
{
  NSMutableArray<AstryxFilePickerSeamNativePickedFile *> *files = [NSMutableArray array];
  for (NSDictionary *file in result[@"files"]) {
    // Feature media-details: a photo's or video's details, absent when the presenter could not read them.
    NSNumber * (^number)(NSString *) = ^NSNumber *(NSString *key) {
      id value = file[key];
      return [value isKindOfClass:NSNumber.class] ? value : nil;
    };
    [files addObject:[[AstryxFilePickerSeamNativePickedFile alloc] initWithUri:file[@"uri"]
                                                                          name:file[@"name"]
                                                                          size:[file[@"size"] doubleValue]
                                                                          type:file[@"type"]
                                                                         width:number(@"width")
                                                                        height:number(@"height")
                                                                      duration:number(@"duration")
                                                                  creationDate:number(@"creationDate")]];
  }
  return [[AstryxFilePickerSeamPickResult alloc] initWithStatus:result[@"status"] files:files reason:result[@"reason"] message:result[@"message"]];
}

static const double kModuleVersion = 1;

@implementation AstryxFilePickerService {
  NSString * (^_namespaceProvider)(void);
  AstryxSurfacePresenterProvider _presenterProvider;
  id<AstryxFilePickerPresenting> _presenter;
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider presenterProvider:(AstryxSurfacePresenterProvider)presenterProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
    _presenterProvider = [presenterProvider copy];
  }
  return self;
}

- (NSArray<NSString *> *)getSources
{
  // Synchronous, on the JS thread: no UIKit call here.
  // Menu order is Safari's file input menu: library, camera, files. The camera does not come or go while the app runs,
  // so it is read once, on the first call (H10, W2: not at module creation), from AVFoundation (a capture device
  // exists, which any thread may ask) and the app's NSCameraUsageDescription (the presenter's rule: a core-only app
  // without the key is never offered the camera); `pick` with `camera` re-reads cameraSourceRefusal at call time.
  static NSArray<NSString *> *sources;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSMutableArray<NSString *> *list = [NSMutableArray arrayWithObject:@"photos"];
    id purpose = [NSBundle.mainBundle objectForInfoDictionaryKey:@"NSCameraUsageDescription"];
    BOOL declared = [purpose isKindOfClass:NSString.class] && [purpose length] > 0;
    if (declared && [AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeVideo] != nil) [list addObject:@"camera"];
    [list addObject:@"files"];
    sources = [list copy];
  });
  return sources;
}

- (void)pick:(AstryxFilePickerSeamPickOptions *)options
    onLoading:(void (^)(void))onLoading
      resolve:(void (^)(AstryxFilePickerSeamPickResult *value))resolve
       reject:(AstryxSeamReject)reject
{
  Class<AstryxFilePickerPresenting> presenterClass = AstryxFilePickerPresenterClass();
  if (presenterClass == nil) {
    // The Swift half is not in this binary (a build that linked the Objective-C target alone).
    resolve(AstryxFilePickerUnavailable(@"no-presenter"));
    return;
  }
  if (_presenter == nil) _presenter = [(Class)presenterClass new];
  // Once per process (the project host's runtime has its own module instance but shares tmp): earlier launches' copies.
  static dispatch_once_t cleaned;
  dispatch_once(&cleaned, ^{
    [presenterClass removeEarlierCopies];
  });
  if (_presenter.isPresenting) {
    resolve(AstryxFilePickerUnavailable(@"busy"));
    return;
  }
  // Version 2: the calling surface's controller when the request names its root tag; else the top-most (version 1).
  // A project runtime's request never falls back to the key window's top-most controller (the Preview boundary).
  UIViewController *presenter = _presenterProvider(options.rootTag, _namespaceProvider(), NULL);
  if (presenter == nil) {
    resolve(AstryxFilePickerUnavailable(@"no-window"));
    return;
  }
  NSMutableArray<NSString *> *mimeTypes = [NSMutableArray new];
  for (NSString *type in options.mimeTypes) {
    [mimeTypes addObject:type.lowercaseString];
  }
  NSMutableArray<NSString *> *extensions = [NSMutableArray new];
  for (NSString *ext in options.extensions) {
    [extensions addObject:ext.lowercaseString];
  }
  NSString *source = options.source;
  os_log_debug(AstryxFilePickerLog(), "pick: %{public}@ (multiple %d, limit %d)", source, options.multiple, (int)options.limit);
  [_presenter presentWithSource:source
                       multiple:options.multiple
                          limit:(NSInteger)options.limit
                          media:options.media
                      mimeTypes:mimeTypes
                     extensions:extensions
                           from:presenter
                      onLoading:^{
                        os_log_debug(AstryxFilePickerLog(), "pick: loading the chosen items");
                        onLoading();
                      }
                     completion:^(NSDictionary<NSString *, id> *result) {
                       os_log_debug(AstryxFilePickerLog(), "pick: %{public}@ (%lu files)", result[@"status"], (unsigned long)[result[@"files"] count]);
                       resolve(AstryxFilePickerTypedResult(result));
                     }];
}

// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxFilePicker.ts).
- (AstryxFilePickerSeamConstants *)constants
{
  return [[AstryxFilePickerSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end

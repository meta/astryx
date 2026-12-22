// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFilePicker on iOS: React Native's Turbo Native Module over
// AstryxFilePickerService
// (AstryxFilePickerService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxFilePickerService without this file.

#import "AstryxFilePickerService.h"
#import "AstryxFilePicker.h"
#import "AstryxFilePickerPresenting.h"
#import "AstryxSurfacePresenter.h"
#import "AstryxStorageNamespace.h"
#import <AVFoundation/AVFoundation.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>
#import <UIKit/UIKit.h>
#import <os/log.h>

@interface AstryxFilePicker () <NativeAstryxFilePickerSpec>
@end

@implementation AstryxFilePicker {
  AstryxFilePickerService *_service;
}

RCT_EXPORT_MODULE(AstryxFilePicker)

@synthesize viewRegistry_DEPRECATED = _viewRegistry_DEPRECATED;

+ (BOOL)requiresMainQueueSetup
{
  // Nothing UIKit at creation (H10, W2): the sources are read on first use.
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (AstryxFilePickerService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxFilePicker *weakSelf = self;
      _service = [[AstryxFilePickerService alloc] initWithNamespaceProvider:^NSString * {
        AstryxFilePicker *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }
          presenterProvider:^UIViewController *_Nullable(NSNumber *_Nullable rootTag, NSString *_Nullable ns, UIViewController *_Nullable __autoreleasing *_Nullable owner) {
            return AstryxPresenterForSurfaceInNamespace(weakSelf.viewRegistry_DEPRECATED, rootTag, ns, owner);
          }];
    }
    return _service;
  }
}

- (NSArray<NSString *> *)getSources
{
  return [[self service] getSources];
}

- (void)pick:(JS::NativeAstryxFilePicker::PickOptions &)options
    onLoading:(RCTResponseSenderBlock)onLoading
      resolve:(RCTPromiseResolveBlock)resolve
       reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<NSString *> *mimeTypes = [NSMutableArray new];
  for (NSString *type : options.mimeTypes()) {
    [mimeTypes addObject:type];
  }
  NSMutableArray<NSString *> *extensions = [NSMutableArray new];
  for (NSString *ext : options.extensions()) {
    [extensions addObject:ext];
  }
  std::optional<double> rootTag = options.rootTag();
  AstryxFilePickerSeamPickOptions *typed = [[AstryxFilePickerSeamPickOptions alloc] initWithSource:options.source()
                                                                                          multiple:options.multiple()
                                                                                             limit:options.limit()
                                                                                             media:options.media()
                                                                                         mimeTypes:mimeTypes
                                                                                        extensions:extensions
                                                                                           rootTag:rootTag.has_value() ? @(rootTag.value()) : nil];
  [[self service] pick:typed
      onLoading:^{
        onLoading(@[]);
      }
      resolve:^(AstryxFilePickerSeamPickResult *result) {
        NSMutableArray *files = [NSMutableArray arrayWithCapacity:result.files.count];
        for (AstryxFilePickerSeamNativePickedFile *file in result.files) {
          NSMutableDictionary *entry = [@{@"uri" : file.uri, @"name" : file.name, @"size" : @(file.size), @"type" : file.type} mutableCopy];
          if (file.width != nil) entry[@"width"] = file.width;
          if (file.height != nil) entry[@"height"] = file.height;
          if (file.duration != nil) entry[@"duration"] = file.duration;
          if (file.creationDate != nil) entry[@"creationDate"] = file.creationDate;
          [files addObject:entry];
        }
        resolve(@{@"status" : result.status, @"files" : files, @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxFilePicker::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxFilePicker::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxFilePicker::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxFilePickerSpecJSI>(params);
}

@end

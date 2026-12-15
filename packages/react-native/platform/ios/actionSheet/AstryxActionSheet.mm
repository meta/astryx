// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxActionSheet on iOS: React Native's Turbo Native Module over
// AstryxActionSheetService
// (AstryxActionSheetService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxActionSheetService without this file.

#import "AstryxActionSheetService.h"
#import "AstryxActionSheet.h"
#import "AstryxSurfacePresenter.h"
#import "AstryxStorageNamespace.h"
#import "AstryxViewControllerBoundary.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>
#import <UIKit/UIKit.h>

@interface AstryxActionSheet () <NativeAstryxActionSheetSpec>
@end

@implementation AstryxActionSheet {
  AstryxActionSheetService *_service;
}

RCT_EXPORT_MODULE(AstryxActionSheet)

@synthesize viewRegistry_DEPRECATED = _viewRegistry_DEPRECATED;

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (AstryxActionSheetService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxActionSheet *weakSelf = self;
      _service = [[AstryxActionSheetService alloc] initWithNamespaceProvider:^NSString * {
        AstryxActionSheet *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }
          presenterProvider:^UIViewController *_Nullable(NSNumber *_Nullable rootTag, NSString *_Nullable ns, UIViewController *_Nullable __autoreleasing *_Nullable owner) {
            return AstryxPresenterForSurfaceInNamespace(weakSelf.viewRegistry_DEPRECATED, rootTag, ns, owner);
          }];
    }
    return _service;
  }
}

- (NSNumber *)isSupported
{
  return @([[self service] isSupported]);
}

- (void)show:(NSString *)title
         message:(NSString *)message
         actions:(NSArray *)actions
     destructive:(NSArray *)destructive
     cancelLabel:(NSString *)cancelLabel
         resolve:(RCTPromiseResolveBlock)resolve
          reject:(RCTPromiseRejectBlock)reject
{
  [[self service] show:title
      message:message
      actions:actions
      destructive:destructive
      cancelLabel:cancelLabel
      resolve:^(double index) {
        resolve(@((NSInteger)index));
      }
      reject:^(NSString *code, NSString *text) {
        reject(code, text, nil);
      }];
}

- (void)present:(JS::NativeAstryxActionSheet::ActionSheetRequest &)request
        resolve:(RCTPromiseResolveBlock)resolve
         reject:(RCTPromiseRejectBlock)reject
{
  NSMutableArray<NSString *> *actions = [NSMutableArray new];
  for (NSString *label : request.actions()) {
    [actions addObject:label ?: @""];
  }
  NSMutableArray<NSNumber *> *destructive = [NSMutableArray new];
  for (double index : request.destructive()) {
    [destructive addObject:@(index)];
  }
  std::optional<double> rootTag = request.rootTag();
  AstryxActionSheetSeamRequest *typed = [[AstryxActionSheetSeamRequest alloc] initWithTitle:request.title() ?: @""
                                                                                    message:request.message() ?: @""
                                                                                    actions:actions
                                                                                destructive:destructive
                                                                                cancelLabel:request.cancelLabel() ?: @""
                                                                                    rootTag:rootTag.has_value() ? @(rootTag.value()) : nil];
  [[self service] present:typed
      resolve:^(AstryxActionSheetSeamResult *result) {
        resolve(@{@"index" : @((NSInteger)result.index), @"reason" : result.reason, @"message" : result.message});
      }
      reject:^(NSString *code, NSString *text) {
        reject(code, text, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxActionSheet::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxActionSheet::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxActionSheet::Constants>({.version = [[self service] constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxActionSheetSpecJSI>(params);
}

@end

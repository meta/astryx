// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPlatformInfo on iOS: React Native's Turbo Native Module over
// AstryxPlatformInfoService
// (AstryxPlatformInfoService.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxPlatformInfoService without this file.

#import "AstryxPlatformInfoService.h"
#import "AstryxPlatformInfo.h"
#import "AstryxStorageNamespace.h"
#import "AstryxPlatformRegistry.h"
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <React/RCTConstants.h>
#import <react/featureflags/ReactNativeFeatureFlags.h>
#import <mach/mach.h>
#import <sys/sysctl.h>
#import <unistd.h>

static NSArray<NSDictionary *> *AstryxComponentDictionaries(NSArray<AstryxPlatformInfoSeamPlatformComponent *> *components)
{
  NSMutableArray<NSDictionary *> *out = [NSMutableArray arrayWithCapacity:components.count];
  for (AstryxPlatformInfoSeamPlatformComponent *component in components) [out addObject:@{@"name" : component.name, @"revision" : @(component.revision)}];
  return out;
}

static NSDictionary *AstryxMeasureDictionary(AstryxPlatformInfoSeamPlatformMeasureResult *result)
{
  return @{@"status" : result.status, @"bytes" : @(result.bytes), @"measure" : result.measure, @"reason" : result.reason, @"message" : result.message};
}

static AstryxPlatformInfoSeamRequest *AstryxPlatformInfoRequest(JS::NativeAstryxPlatformInfo::PlatformInfoRequest &request)
{
  return [[AstryxPlatformInfoSeamRequest alloc] initWithDetail:request.detail().has_value() ? @(request.detail().value()) : nil];
}

@interface AstryxPlatformInfo () <NativeAstryxPlatformInfoSpec>
@end

@implementation AstryxPlatformInfo {
  AstryxPlatformInfoService *_service;
}

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxPlatformInfo)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (AstryxPlatformInfoService *)service
{
  @synchronized(self) {
    if (_service == nil) {
      __weak AstryxPlatformInfo *weakSelf = self;
      _service = [[AstryxPlatformInfoService alloc] initWithNamespaceProvider:^NSString * {
        AstryxPlatformInfo *module = weakSelf;
        return module != nil ? AstryxStorageNamespaceForModule(module) : @"";
      }
          compatChecks:^NSArray<AstryxPlatformInfoSeamPlatformCompatCheck *> * {
            // The private touchpoints the package leans on in React Native, checked in this binary (H11's self-check).
            BOOL cxxAnimated = facebook::react::ReactNativeFeatureFlags::cxxNativeAnimatedEnabled() && facebook::react::ReactNativeFeatureFlags::useSharedAnimatedBackend();
            BOOL legacyRoute = RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED != nil;
            BOOL touchHandler = NSClassFromString(@"RCTSurfaceTouchHandler") != nil;
            return @[
              [[AstryxPlatformInfoSeamPlatformCompatCheck alloc] initWithName:@"gestureFrameRoute" isOk:cxxAnimated || legacyRoute note:cxxAnimated ? @"Fabric direct events (the C++ Animated backend); used by the swipe row, zoom pager, drag snap and the stack screen's bar edge" : @"the legacy event-dispatcher notification (RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED); used by the swipe row, zoom pager, drag snap and the stack screen's bar edge"],
              [[AstryxPlatformInfoSeamPlatformCompatCheck alloc] initWithName:@"surfaceTouchHandler" isOk:touchHandler note:@"RCTSurfaceTouchHandler, cancelled when a native gesture begins"],
            ];
          }];
    }
    return _service;
  }
}

- (void)getInfo:(JS::NativeAstryxPlatformInfo::PlatformInfoRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getInfo:AstryxPlatformInfoRequest(request)
      resolve:^(AstryxPlatformInfoSeamResult *result) {
        NSMutableArray *features = [NSMutableArray arrayWithCapacity:result.features.count];
        for (AstryxPlatformInfoSeamPlatformFeature *feature in result.features) {
          [features addObject:@{@"name" : feature.name, @"isSupported" : @(feature.isSupported), @"note" : feature.note}];
        }
        NSMutableArray *compat = [NSMutableArray arrayWithCapacity:result.compat.count];
        for (AstryxPlatformInfoSeamPlatformCompatCheck *check in result.compat) {
          [compat addObject:@{@"name" : check.name, @"isOk" : @(check.isOk), @"note" : check.note}];
        }
        resolve(@{
          @"status" : result.status,
          @"platform" : result.platform,
          @"namespace" : result.namespaceField,
          @"components" : AstryxComponentDictionaries(result.components),
          @"features" : features,
          @"compat" : compat,
          @"reason" : result.reason,
          @"message" : result.message,
        });
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)getMemory:(JS::NativeAstryxPlatformInfo::PlatformInfoRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getMemory:AstryxPlatformInfoRequest(request)
      resolve:^(AstryxPlatformInfoSeamPlatformMeasureResult *result) {
        resolve(AstryxMeasureDictionary(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)getBundleSize:(JS::NativeAstryxPlatformInfo::PlatformInfoRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [[self service] getBundleSize:AstryxPlatformInfoRequest(request)
      resolve:^(AstryxPlatformInfoSeamPlatformMeasureResult *result) {
        resolve(AstryxMeasureDictionary(result));
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPlatformInfo::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPlatformInfo::Constants>)getConstants
{
  AstryxPlatformInfoSeamConstants *constants = [[self service] constants];
  std::optional<JS::NativeAstryxPlatformInfo::PlatformLaunch::Builder> launch;
  if (constants.launch != nil) {
    launch = JS::NativeAstryxPlatformInfo::PlatformLaunch::Builder({.processStartedAt = constants.launch.processStartedAt, .isPrewarmed = constants.launch.isPrewarmed});
  }
  std::vector<JS::NativeAstryxPlatformInfo::PlatformComponent::Builder> components;
  for (AstryxPlatformInfoSeamPlatformComponent *component in constants.components) {
    components.push_back(JS::NativeAstryxPlatformInfo::PlatformComponent::Builder({.name = component.name, .revision = component.revision}));
  }
  std::vector<NSString *> features;
  for (NSString *name in constants.contractFeatures) features.push_back(name);
  return facebook::react::typedConstants<JS::NativeAstryxPlatformInfo::Constants>({
      .version = constants.version,
      .app = JS::NativeAstryxPlatformInfo::ConstantsApp::Builder({
          .version = constants.app.version,
          .build = constants.app.build,
          .identifier = constants.app.identifier,
          .installedAt = constants.app.installedAt,
      }),
      .capabilities = constants.capabilities,
      .components = components,
      .launch = launch,
      .contractFeatures = features,
  });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxPlatformInfoSpecJSI>(params);
}

@end

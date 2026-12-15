// Copyright (c) Meta Platforms, Inc. and affiliates.

// Test-only (spec: src/specs/NativeAstryxFrameRecorder.ts; JavaScript: src/testing/frameRecorder.ts). Debug builds only:
// the whole module — class, export and registration — is inside `#if DEBUG`, so a Release binary has no
// AstryxFrameRecorder class, the nullable TurboModuleRegistry.get answers null and `recordFrames` fails as unsupported
// (codegen's NativeAstryxFrameRecorderSpecJSI stays as unreachable generated code). It is deliberately absent from
// package.json's codegenConfig.ios.modulesProvider: that map is resolved at launch and a missing class logs an error in
// every Release launch; Debug finds the module by its RCT_EXPORT_MODULE name instead. While armed, a
// display link records once per frame, in window points, the frontmost navigation bar's frame and the frames of the views
// whose accessibility identifier (`testID`) a case named — read from presentation layers, so UIKit's own animations (a
// large title's collapse and snap, a push) show as drawn, not where they end. The project policy's module
// table does not list it, so a namespaced runtime never reaches it. The window is the key window: while a namespaced runtime's
// window is key, a recording started from the app's runtime measures the project's bar (a case that needs the app's bar
// under an embedder would take the requesting runtime's root window instead).
// A recording stops on its own after kMaxRecordingSeconds (a caller that never calls `stop`, say after an exception, must
// not keep a display link and a growing sample list until the next reload); `stop` then answers `timed-out` with the
// samples it has.
#import "AstryxFrameRecorder.h"
#import "AstryxDisplayLinkPolicy.h"

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <QuartzCore/QuartzCore.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTInvalidating.h>
#import <React/RCTUtils.h>
#import <UIKit/UIKit.h>

#if DEBUG

static const NSInteger kModuleVersion = 1;
/** How long one recording may run before the recorder stops itself (a time bound; no case pans for nearly this long). */
static const CFTimeInterval kMaxRecordingSeconds = 60;
/** How many frames a missing view waits between searches of the window (a missing id must not walk the window per frame). */
static const NSInteger kMissSearchInterval = 10;

static NSDictionary *AstryxFrameRecorderResult(NSString *status, NSString *reason, NSString *message)
{
  return @{@"status" : status, @"reason" : reason, @"message" : message};
}


static NSDictionary *_Nullable AstryxRectJSON(CGRect rect)
{
  if (CGRectIsNull(rect) || CGRectIsInfinite(rect)) return nil;
  return @{@"x" : @(rect.origin.x), @"y" : @(rect.origin.y), @"width" : @(rect.size.width), @"height" : @(rect.size.height)};
}

/** The view's frame in the window's coordinates as the screen shows it now (the presentation trees). */
static CGRect AstryxOnScreenFrame(UIView *view, UIWindow *window)
{
  CALayer *layer = view.layer.presentationLayer ?: view.layer;
  CALayer *windowLayer = window.layer.presentationLayer ?: window.layer;
  return [windowLayer convertRect:layer.bounds fromLayer:layer];
}

/** The frontmost navigation controller under `controller`: presented first, then the selected tab, then the last visible child. */
static UINavigationController *_Nullable AstryxFrontNavigation(UIViewController *_Nullable controller)
{
  if (controller == nil) return nil;
  UIViewController *presented = controller.presentedViewController;
  if (presented != nil && !presented.isBeingDismissed) {
    UINavigationController *inPresented = AstryxFrontNavigation(presented);
    if (inPresented != nil) return inPresented;
  }
  if ([controller isKindOfClass:UINavigationController.class]) {
    UINavigationController *navigation = (UINavigationController *)controller;
    return AstryxFrontNavigation(navigation.topViewController) ?: navigation;
  }
  if ([controller isKindOfClass:UITabBarController.class]) return AstryxFrontNavigation(((UITabBarController *)controller).selectedViewController);
  for (UIViewController *child in controller.childViewControllers.reverseObjectEnumerator) {
    if (!child.isViewLoaded || child.view.window == nil || child.view.isHidden) continue;
    UINavigationController *found = AstryxFrontNavigation(child);
    if (found != nil) return found;
  }
  return nil;
}

/** The first view under `root` (depth first) with this accessibility identifier, or nil. */
static UIView *_Nullable AstryxFindView(UIView *root, NSString *identifier)
{
  if ([root.accessibilityIdentifier isEqualToString:identifier]) return root;
  for (UIView *child in root.subviews) {
    UIView *found = AstryxFindView(child, identifier);
    if (found != nil) return found;
  }
  return nil;
}


@interface AstryxFrameRecorder () <NativeAstryxFrameRecorderSpec, RCTInvalidating>
@end

@implementation AstryxFrameRecorder {
  // Main queue only.
  CADisplayLink *_link;
  CFTimeInterval _startedAt;
  NSArray<NSString *> *_ids;
  NSMapTable<NSString *, UIView *> *_views;
  NSMutableArray<NSDictionary *> *_samples;
  NSMutableDictionary<NSString *, NSNumber *> *_missedFrames;
  BOOL _recording;
  BOOL _timedOut;
}

RCT_EXPORT_MODULE(AstryxFrameRecorder)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (facebook::react::ModuleConstants<JS::NativeAstryxFrameRecorder::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxFrameRecorder::Constants>)getConstants
{
  NSDictionary *constants = @{@"version" : @(kModuleVersion), @"isRecordingAvailable" : @YES};
  return (facebook::react::ModuleConstants<JS::NativeAstryxFrameRecorder::Constants>)[_RCTTypedModuleConstants newWithUnsafeDictionary:constants];
}

- (void)start:(JS::NativeAstryxFrameRecorder::FrameRecorderStartRequest &)request
      resolve:(RCTPromiseResolveBlock)resolve
       reject:(RCTPromiseRejectBlock)reject
{
  if (_recording) {
    resolve(AstryxFrameRecorderResult(@"error", @"busy", @"The frame recorder is already recording"));
    return;
  }
  NSMutableArray<NSString *> *ids = [NSMutableArray array];
  auto requested = request.ids();
  for (size_t i = 0; i < requested.size(); i++) [ids addObject:requested[i]];
  _ids = [ids copy];
  _views = [NSMapTable strongToWeakObjectsMapTable];
  _samples = [NSMutableArray array];
  _missedFrames = [NSMutableDictionary dictionary];
  _recording = YES;
  _timedOut = NO;
  _startedAt = CACurrentMediaTime();
  [self record];
  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];
  // The animating phase: the display's full rate while it runs, so a snap's in-between frames are seen.
  AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseAnimating);
  [_link addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
  resolve(AstryxFrameRecorderResult(@"ok", @"", @""));
}

- (void)stop:(JS::NativeAstryxFrameRecorder::FrameRecorderStopRequest &)request
     resolve:(RCTPromiseResolveBlock)resolve
      reject:(RCTPromiseRejectBlock)reject
{
  if (!_recording) {
    NSMutableDictionary *result = [AstryxFrameRecorderResult(@"error", @"not-recording", @"stop without start") mutableCopy];
    result[@"samples"] = @"[]";
    resolve(result);
    return;
  }
  if (!_timedOut) [self record];
  BOOL timedOut = _timedOut;
  [self endRecording];
  NSData *data = [NSJSONSerialization dataWithJSONObject:_samples options:0 error:nil];
  _samples = nil;
  _views = nil;
  _ids = nil;
  _missedFrames = nil;
  _recording = NO;
  NSString *limit = [NSString stringWithFormat:@"The recording ran past %.0f s and stopped itself", kMaxRecordingSeconds];
  NSMutableDictionary *result = [(timedOut ? AstryxFrameRecorderResult(@"error", @"timed-out", limit) : AstryxFrameRecorderResult(@"ok", @"", @"")) mutableCopy];
  result[@"samples"] = data != nil ? [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] : @"[]";
  resolve(result);
}


- (void)tick:(CADisplayLink *)link
{
  [self record];
  if (CACurrentMediaTime() - _startedAt > kMaxRecordingSeconds) {
    _timedOut = YES;
    [self endRecording];
  }
}

/** Stops the display link (which retains this module while it runs); the samples stay until `stop` takes them. */
- (void)endRecording
{
  [_link invalidate];
  _link = nil;
}

/** One sample: the time, the frontmost navigation bar and each named view, as on screen now. */
- (void)record
{
  UIWindow *window = (UIWindow *)RCTKeyWindow();
  NSMutableDictionary *frames = [NSMutableDictionary dictionaryWithCapacity:_ids.count];
  id navBar = NSNull.null;
  if (window != nil) {
    UINavigationController *navigation = AstryxFrontNavigation(window.rootViewController);
    UINavigationBar *bar = navigation.navigationBar;
    if (bar != nil && !navigation.isNavigationBarHidden && !bar.isHidden && bar.window == window) navBar = AstryxRectJSON(AstryxOnScreenFrame(bar, window)) ?: NSNull.null;
    for (NSString *identifier in _ids) {
      UIView *view = [_views objectForKey:identifier];
      if (view != nil && view.window != window) view = nil;
      if (view == nil) {
        // Search on the first frame a view is missing, then every kMissSearchInterval frames while it stays missing.
        NSInteger missed = _missedFrames[identifier].integerValue;
        if (missed % kMissSearchInterval == 0) view = AstryxFindView(window, identifier);
        if (view != nil) {
          [_views setObject:view forKey:identifier];
          [_missedFrames removeObjectForKey:identifier];
        } else {
          _missedFrames[identifier] = @(missed + 1);
        }
      }
      frames[identifier] = view != nil ? (AstryxRectJSON(AstryxOnScreenFrame(view, window)) ?: NSNull.null) : NSNull.null;
    }
  }
  [_samples addObject:@{@"t" : @((CACurrentMediaTime() - _startedAt) * 1000.0), @"navBar" : navBar, @"frames" : frames}];
}


- (void)invalidate
{
  [self endRecording];
  _recording = NO;
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxFrameRecorderSpecJSI>(params);
}

@end

#endif // DEBUG

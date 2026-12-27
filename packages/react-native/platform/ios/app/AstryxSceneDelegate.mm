// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxSceneDelegate.h.
#import "AstryxSceneDelegate.h"

#import <React/RCTBundleURLProvider.h>
#import <React/RCTDevMenu.h>
#import <React/RCTLinkingManager.h>
// React Native's factory: CocoaPods exposes the React-RCTAppDelegate pod's headers under its own name; the Swift package
// (React Native's SwiftPM autolinking) farms every React header under <React/…>.
#if __has_include(<React-RCTAppDelegate/RCTReactNativeFactory.h>)
#import <React-RCTAppDelegate/RCTDefaultReactNativeFactoryDelegate.h>
#import <React-RCTAppDelegate/RCTReactNativeFactory.h>
#else
#import <React/RCTDefaultReactNativeFactoryDelegate.h>
#import <React/RCTReactNativeFactory.h>
#endif
// The app's generated dependency provider (React Native's codegen writes it into the app's build folder; the
// ReactAppDependencyProvider pod under CocoaPods, the React-GeneratedCode package's ReactAppHeaders under SwiftPM).
#import <ReactAppDependencyProvider/RCTAppDependencyProvider.h>

#import <os/log.h>

#import "AstryxAppearance.h"
#import "AstryxOpenURLClaim.h"
#import "AstryxPlatformRegistry.h"
#import "AstryxShellConfiguration.h"
#import "AstryxShellLaunch.h"
#import "AstryxStatusBarForwarding.h"

@class RCTHost;

/** The URLs of a set of open-URL contexts (order is the set's; the launch link step takes the last that asks for a mode). */
static NSArray<NSURL *> *AstryxSceneDelegateURLs(NSSet<UIOpenURLContext *> *_Nullable contexts)
{
  NSMutableArray<NSURL *> *urls = [NSMutableArray array];
  for (UIOpenURLContext *context in contexts) {
    if (context.URL != nil) [urls addObject:context.URL];
  }
  return urls;
}

// Revision 2: the saved appearance override (AstryxAppearance) is the window's style before the window is shown.
// The opted-in launch link's appearance (cold and warm) is AstryxAppearance's (a binary with getRunOverride has it).
const NSInteger AstryxSceneDelegateRevision = 1;

namespace {
NSMutableArray<void (^)(void *)> *gRuntimeInitializers;

/** A copy of the runtime initializers added so far, in order. */
NSArray<void (^)(void *)> *AstryxRuntimeInitializers()
{
  @synchronized(AstryxSceneDelegate.class) {
    return gRuntimeInitializers ? [gRuntimeInitializers copy] : @[];
  }
}
} // namespace

/** React Native's factory delegate, forwarding its two decisions to the scene delegate (the override points). */
@interface AstryxReactNativeFactoryDelegate : RCTDefaultReactNativeFactoryDelegate
@property (nonatomic, weak) AstryxSceneDelegate *owner;
@end

@implementation AstryxReactNativeFactoryDelegate

- (NSURL *_Nullable)bundleURL
{
  return [self.owner bundleURL];
}

- (UIViewController *)createRootViewController
{
  return [self.owner createRootViewController];
}

// The app runtime, before React Native loads the app's bundle: the app's own runtime initializers run here
// (+[AstryxSceneDelegate addRuntimeInitializer:]).
- (void)host:(RCTHost *)host didInitializeRuntime:(facebook::jsi::Runtime &)runtime
{
  for (void (^initializer)(void *) in AstryxRuntimeInitializers()) initializer(&runtime);
}

@end

@implementation AstryxSceneDelegate {
  AstryxReactNativeFactoryDelegate *_factoryDelegate;
  RCTReactNativeFactory *_factory;
}

+ (void)addRuntimeInitializer:(nullable void (^)(void *runtime))initializer
{
  if (initializer == nil) return;
  @synchronized(AstryxSceneDelegate.class) {
    if (gRuntimeInitializers == nil) gRuntimeInitializers = [NSMutableArray array];
    [gRuntimeInitializers addObject:[initializer copy]];
  }
}

+ (void)load
{
  // The shell's revision, beside the native components' (AstryxPlatformInfo.components), so a status screen and the
  // parity checks can see a binary runs on the platform's shell.
  [AstryxPlatformRegistry.shared setRevision:AstryxSceneDelegateRevision forComponent:@"AstryxSceneDelegate"];
}

- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)connectionOptions
{
  if (![scene isKindOfClass:[UIWindowScene class]]) return;
  NSDictionary<NSString *, NSString *> *arguments = AstryxLaunchArguments(NSProcessInfo.processInfo.arguments);
  // The launch font warm-up and the test harnesses' probes (AstryxShellLaunch.h: the same steps a foreign shell's hooks
  // run), first, before React Native starts.
  AstryxShellLaunchBegin(NSBundle.mainBundle.infoDictionary ?: @{}, arguments);
  _factoryDelegate = [AstryxReactNativeFactoryDelegate new];
  _factoryDelegate.owner = self;
  _factoryDelegate.dependencyProvider = [RCTAppDependencyProvider new];
  _factory = [[RCTReactNativeFactory alloc] initWithDelegate:_factoryDelegate];
  UIWindow *window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
  // A cold launch link's appearance (the app's opt-in Info.plist AstryxAppearanceLaunchLinkParameter): this run's own
  // override before the window is shown, so the step below starts the window in it (nothing saved).
  AstryxAppearanceApplyLaunchLinks(AstryxSceneDelegateURLs(connectionOptions.URLContexts), NSBundle.mainBundle.infoDictionary ?: @{}, @[]);
  // The app's saved light / dark choice, before React Native makes the window key (AstryxShellLaunch.h). Before
  // configureWindow, so an app's own configureWindow still has the last word.
  AstryxShellWindowWillShow(window);
  [self configureWindow:window];
  self.window = window;
#if DEBUG
  _factory.devMenuConfiguration = [[RCTDevMenuConfiguration alloc] initWithDevMenuEnabled:YES shakeGestureEnabled:YES keyboardShortcutsEnabled:YES];
#endif
  [_factory startReactNativeWithModuleName:[self launchModuleName] inWindow:window connectionOptions:connectionOptions];
  // The window is key now: the status bar settles under the saved choice and the navigation chrome's launch warm-up is
  // scheduled (AstryxShellLaunch.h).
  AstryxShellWindowDidShow(window);
}

- (NSString *)launchModuleName
{
  NSDictionary *info = NSBundle.mainBundle.infoDictionary ?: @{};
  NSDictionary<NSString *, NSString *> *arguments = AstryxLaunchArguments(NSProcessInfo.processInfo.arguments);
  NSString *name = AstryxLaunchModuleName(info, arguments);
  // A testing shell's operator asked for a module this build does not list (or a shipped shell lists none): say so once,
  // or the default runs with no clue why. The requested name is the operator's own argument, not user data.
  NSString *requested = AstryxLaunchModuleRequested(info, arguments);
  if (requested != nil && ![requested isEqualToString:name ?: @""]) {
    os_log_info(os_log_create("org.astryx.platform", "shell"), "launch module %{public}@ is not listed in Info.plist AstryxLaunchModules; running %{public}@", requested, name ?: @"the default");
  }
  if (name == nil) {
    // A shell the generator did not write: the executable's name, the template's convention for the module.
    name = info[(__bridge NSString *)kCFBundleNameKey] ?: @"main";
  }
  return name;
}

- (void)configureWindow:(UIWindow *)window
{
  window.backgroundColor = UIColor.systemBackgroundColor;
}

- (UIViewController *)createRootViewController
{
  return [AstryxRootViewController new];
}

- (NSURL *_Nullable)bundleURL
{
  NSDictionary *info = NSBundle.mainBundle.infoDictionary ?: @{};
#if DEBUG
  RCTBundleURLProvider *provider = RCTBundleURLProvider.sharedSettings;
#if TARGET_OS_SIMULATOR
  // Simulator Metro is on the local host; the build passes its port (Info.plist AstryxMetroPort = $(RCT_METRO_PORT)).
  provider.jsLocation = AstryxMetroHost(info);
#endif
  return [provider jsBundleURLForBundleRoot:AstryxBundleRoot(info)];
#else
  (void)info;
  return [NSBundle.mainBundle URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

- (void)scene:(UIScene *)scene openURLContexts:(NSSet<UIOpenURLContext *> *)URLContexts
{
  // A URL a registered claimant takes is claimed here (AstryxOpenURLClaim: the registry's claimant; none registers in this
  // package); every other URL goes to Linking.
  NSSet<UIOpenURLContext *> *remaining = AstryxOpenURLUnclaimedContexts(URLContexts);
  if (remaining.count == 0) return;
  // A warm link's appearance, as at launch (nothing without the app's opt-in), on every window of the app's scenes (nil:
  // AstryxAppearance gathers them, as setOverride does).
  AstryxAppearanceApplyLaunchLinks(AstryxSceneDelegateURLs(remaining), NSBundle.mainBundle.infoDictionary ?: @{}, nil);
  [RCTLinkingManager scene:scene openURLContexts:remaining];
}

- (void)scene:(UIScene *)scene continueUserActivity:(NSUserActivity *)userActivity
{
  [RCTLinkingManager scene:scene continueUserActivity:userActivity];
}

@end

// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxForeignShellHooks.h.
#import "AstryxForeignShellHooks.h"

#import <objc/runtime.h>
#import <os/log.h>

#import "AstryxSceneDelegate.h"
#import "AstryxShellConfiguration.h"
#import "AstryxShellLaunch.h"
#import "AstryxStatusBarForwarding.h"

/** Per-window marks: the will-show and did-show steps ran on this window. */
static const void *const AstryxForeignShellWillShowKey = &AstryxForeignShellWillShowKey;
static const void *const AstryxForeignShellDidShowKey = &AstryxForeignShellDidShowKey;

static NSArray<NSString *> *AstryxSceneDelegateClassNames(NSDictionary *info)
{
  NSDictionary *manifest = [info[@"UIApplicationSceneManifest"] isKindOfClass:[NSDictionary class]] ? info[@"UIApplicationSceneManifest"] : nil;
  NSDictionary *configurations = [manifest[@"UISceneConfigurations"] isKindOfClass:[NSDictionary class]] ? manifest[@"UISceneConfigurations"] : nil;
  NSArray *roles = [configurations[@"UIWindowSceneSessionRoleApplication"] isKindOfClass:[NSArray class]] ? configurations[@"UIWindowSceneSessionRoleApplication"] : nil;
  NSMutableArray<NSString *> *names = [NSMutableArray new];
  for (id entry in roles) {
    if (![entry isKindOfClass:[NSDictionary class]]) continue;
    id name = ((NSDictionary *)entry)[@"UISceneDelegateClassName"];
    if ([name isKindOfClass:[NSString class]] && [(NSString *)name length] > 0) [names addObject:name];
  }
  return names;
}

BOOL AstryxForeignShellHooksApply(NSDictionary *info)
{
  for (NSString *name in AstryxSceneDelegateClassNames(info)) {
    Class cls = NSClassFromString(name);
    if (cls != Nil && [cls isSubclassOfClass:[AstryxSceneDelegate class]]) return NO;
  }
  return YES;
}

NSString *_Nullable AstryxForeignShellLaunchModule(NSDictionary *info, NSDictionary<NSString *, NSString *> *_Nullable arguments)
{
  if (!AstryxForeignShellHooksApply(info)) return nil;
  NSString *requested = AstryxLaunchModuleRequested(info, arguments);
  if (requested == nil) return nil;
  id allowed = info[AstryxLaunchModulesKey];
  if ([allowed isKindOfClass:[NSArray class]]) {
    for (id name in (NSArray *)allowed) {
      if ([name isKindOfClass:[NSString class]] && [name isEqualToString:requested]) return requested;
    }
  }
  // An operator asked for a module this build does not list (or a shipped build lists none): say so, or the shell's
  // module runs with no clue why. The name is the operator's own launch argument, not user data.
  os_log_info(os_log_create("org.astryx.platform", "shell"), "launch module %{public}@ is not listed in AstryxLaunchModules; running the shell's module", requested);
  return nil;
}

/** Whether the window's scene runs the platform's own scene delegate (then the shell ran the steps itself). */
static BOOL AstryxWindowRunsPlatformShell(UIWindow *window)
{
  return [window.windowScene.delegate isKindOfClass:[AstryxSceneDelegate class]];
}

static void AstryxForeignShellWindowVisible(UIWindow *window)
{
  if (AstryxWindowRunsPlatformShell(window) || objc_getAssociatedObject(window, AstryxForeignShellWillShowKey) != nil) return;
  objc_setAssociatedObject(window, AstryxForeignShellWillShowKey, @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  AstryxShellWindowWillShow(window);
  os_log_info(os_log_create("org.astryx.platform", "shell"), "foreign shell hooks: window will show, style %ld", (long)window.overrideUserInterfaceStyle);
}

static void AstryxForeignShellWindowKey(UIWindow *window)
{
  if (AstryxWindowRunsPlatformShell(window)) return;
  // A window made key before it was reported visible still gets its style first.
  AstryxForeignShellWindowVisible(window);
  if (objc_getAssociatedObject(window, AstryxForeignShellDidShowKey) != nil) return;
  objc_setAssociatedObject(window, AstryxForeignShellDidShowKey, @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  AstryxShellWindowDidShow(window);
  os_log_info(os_log_create("org.astryx.platform", "shell"), "foreign shell hooks: window did show, root %{public}@", NSStringFromClass([window.rootViewController class]));
}

@implementation AstryxForeignShellHooks

static BOOL sInstallRan = NO;
static BOOL sInstalled = NO;

+ (void)install
{
  if (sInstallRan) return;
  sInstallRan = YES;
  NSDictionary *info = NSBundle.mainBundle.infoDictionary ?: @{};
  os_log_t log = os_log_create("org.astryx.platform", "shell");
  if (!AstryxForeignShellHooksApply(info)) {
    // Default level (kept in the log store): whether a shell's launch steps are wired is the first thing to check.
    os_log(log, "foreign shell hooks: not installed (the app runs AstryxSceneDelegate)");
    return;
  }
  sInstalled = YES;
  os_log(log, "foreign shell hooks: installed");
  AstryxShellLaunchBegin(info, AstryxLaunchArguments(NSProcessInfo.processInfo.arguments));
  NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
  [center addObserverForName:UIWindowDidBecomeVisibleNotification object:nil queue:nil usingBlock:^(NSNotification *note) {
    if ([note.object isKindOfClass:[UIWindow class]]) AstryxForeignShellWindowVisible(note.object);
  }];
  [center addObserverForName:UIWindowDidBecomeKeyNotification object:nil queue:nil usingBlock:^(NSNotification *note) {
    if ([note.object isKindOfClass:[UIWindow class]]) AstryxForeignShellWindowKey(note.object);
  }];
}

+ (BOOL)isInstalled
{
  return sInstalled;
}

+ (NSString *)launchModule
{
  NSDictionary *info = NSBundle.mainBundle.infoDictionary ?: @{};
  NSString *module = AstryxForeignShellLaunchModule(info, AstryxLaunchArguments(NSProcessInfo.processInfo.arguments));
  if (module != nil) os_log_info(os_log_create("org.astryx.platform", "shell"), "foreign shell: launch module %{public}@ (launch argument)", module);
  return module;
}

+ (UIViewController *)rootViewController
{
  id based = [NSBundle.mainBundle objectForInfoDictionaryKey:@"UIViewControllerBasedStatusBarAppearance"];
  if (![based respondsToSelector:@selector(boolValue)] || ![based boolValue]) return nil;
  return [AstryxRootViewController new];
}

@end

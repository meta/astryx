// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxAppearance (AstryxAppearance.h; src/specs/NativeAstryxAppearance.ts): the app's own light / dark choice.
//
// Kept in `Application Support/AstryxAppearance/override` as the word `light` or `dark` (no file: `system`), a plain file
// as the platform keeps its other records (no user defaults, so no required-reason API), backed up as the app's container
// is unless the app's `ios.backup` is `none` (AstryxBackup). The generated shell reads it before its window is shown
// (AstryxAppearanceApplySaved from AstryxSceneDelegate), so the first frame, the window's background and the status bar
// glyphs start in the saved style; with a choice opposite the system they used to start in the system's and cross-fade
// once the JavaScript applied the choice. The launch storyboard cannot follow it: the system draws it from
// the system's style before any app code runs.
//
// setOverride keeps the choice and applies it at once to the app's own windows of every connected scene (normal level; never
// a Preview project's window, whose appearance is the project's, nor the host's chrome window, which follows the app
// window, nor a system or framework window at another level). React Native's own Appearance.setColorScheme writes the
// same windows' style: at runtime the last of the two to write wins, and the saved choice is applied again at the next
// launch. React Native's Appearance
// module then reports the chosen scheme: the root view's trait change, or the presentation host's relay while a
// full-screen presentation holds the root view out of the window. A Preview project's runtime is answered `not-allowed`
// and reads `system`: the host app's appearance is not a project's to read or change.
//
// The named feature `persist-false`: the request's optional `persist`. `false` applies the override to the same windows now, exactly as a saved
// change, but writes nothing (no file, no user defaults): it is held in memory as this process's run-only override, so
// a window opened later in the run starts in it too, while `getConstants().initialOverride` and every new process (a
// cold start, or the system ending the app in the background) read the saved choice. A later saved change (the default)
// forgets it; `setOverride(<the saved choice>)` is the way back.
//
// Also at version 2: `getRunOverride()` (synchronous, any thread: the run-only override in force, `''` when the saved choice is)
// and the opt-in launch link: an app whose Info.plist names AstryxAppearanceLaunchLinkParameter (the config plugin's
// `appearance.launchLinkParameter`) has a link on one of its own URL schemes, with that query parameter set to `light`,
// `dark` or `system`, applied as a run-only override — before the first scene window is shown for a cold link
// (AstryxSceneDelegate passes the connection options' URLs), at once for a warm one. Nothing is saved. The launch
// storyboard is drawn by the system before any app code runs, so it keeps the system's style.
#import "AstryxAppearance.h"
#import "AstryxEngineHooks.h"
#import "AstryxBackup.h"
#import "AstryxSceneWindows.h"
#import "AstryxStorageNamespace.h"


#import <os/lock.h>

static const double kModuleVersion = 1;

NSString *const AstryxAppearanceOverrideLight = @"light";
NSString *const AstryxAppearanceOverrideDark = @"dark";
NSString *const AstryxAppearanceOverrideSystem = @"system";

NSURL *_Nullable AstryxAppearanceFileURL(void)
{
  NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
  if (support == nil) return nil;
  return [[support URLByAppendingPathComponent:@"AstryxAppearance" isDirectory:YES] URLByAppendingPathComponent:@"override" isDirectory:NO];
}

NSString *AstryxAppearanceReadOverride(NSURL *_Nullable file)
{
  if (file == nil) return AstryxAppearanceOverrideSystem;
  NSData *data = [NSData dataWithContentsOfURL:file options:0 error:nil];
  if (data == nil || data.length > 16) return AstryxAppearanceOverrideSystem;
  NSString *word = [[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
  if ([word isEqualToString:AstryxAppearanceOverrideLight]) return AstryxAppearanceOverrideLight;
  if ([word isEqualToString:AstryxAppearanceOverrideDark]) return AstryxAppearanceOverrideDark;
  return AstryxAppearanceOverrideSystem;
}

BOOL AstryxAppearanceWriteOverride(NSString *override, NSURL *file)
{
  if ([override isEqualToString:AstryxAppearanceOverrideSystem]) {
    NSError *error = nil;
    if ([NSFileManager.defaultManager removeItemAtURL:file error:&error]) return YES;
    return ![NSFileManager.defaultManager fileExistsAtPath:file.path];
  }
  if (![override isEqualToString:AstryxAppearanceOverrideLight] && ![override isEqualToString:AstryxAppearanceOverrideDark]) return NO;
  NSURL *folder = file.URLByDeletingLastPathComponent;
  if (![NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:nil]) return NO;
  AstryxBackupMarkExcluded(folder, AstryxBackupPolicyFromInfoPlist());
  return [[override dataUsingEncoding:NSUTF8StringEncoding] writeToURL:file options:NSDataWritingAtomic error:nil];
}

/** This process's run-only override: written on the main thread, read on any (getRunOverride); never saved, gone with the process. */
static NSString *_Nullable gAstryxAppearanceRunOverride = nil;
static os_unfair_lock gAstryxAppearanceRunLock = OS_UNFAIR_LOCK_INIT;

NSString *_Nullable AstryxAppearanceRunOverride(void)
{
  os_unfair_lock_lock(&gAstryxAppearanceRunLock);
  NSString *value = gAstryxAppearanceRunOverride;
  os_unfair_lock_unlock(&gAstryxAppearanceRunLock);
  return value;
}

static void AstryxAppearanceSetRunOverride(NSString *_Nullable value)
{
  NSString *copy = [value copy];
  os_unfair_lock_lock(&gAstryxAppearanceRunLock);
  gAstryxAppearanceRunOverride = copy;
  os_unfair_lock_unlock(&gAstryxAppearanceRunLock);
}

#if ASTRYX_TEST_SEAMS
void AstryxAppearanceResetRunOverrideForTesting(void)
{
  AstryxAppearanceSetRunOverride(nil);
}
#endif

static BOOL AstryxAppearanceKnown(NSString *override)
{
  return [override isEqualToString:AstryxAppearanceOverrideLight] || [override isEqualToString:AstryxAppearanceOverrideDark] || [override isEqualToString:AstryxAppearanceOverrideSystem];
}

BOOL AstryxAppearanceKeepOverride(NSString *override, BOOL persist, NSURL *_Nullable file)
{
  if (!AstryxAppearanceKnown(override)) return NO;
  if (!persist) return YES;
  return file != nil && AstryxAppearanceWriteOverride(override, file);
}

UIUserInterfaceStyle AstryxAppearanceStyleForOverride(NSString *_Nullable override)
{
  if ([override isEqualToString:AstryxAppearanceOverrideLight]) return UIUserInterfaceStyleLight;
  if ([override isEqualToString:AstryxAppearanceOverrideDark]) return UIUserInterfaceStyleDark;
  return UIUserInterfaceStyleUnspecified;
}

void AstryxAppearanceSettleStatusBar(UIWindow *window)
{
  if (window.overrideUserInterfaceStyle == UIUserInterfaceStyleUnspecified || window.rootViewController == nil) return;
  [UIView performWithoutAnimation:^{
    [window.rootViewController setNeedsStatusBarAppearanceUpdate];
  }];
}

BOOL AstryxAppearanceAppliesToWindow(UIWindow *window)
{
  if ([window isKindOfClass:AstryxProjectWindow.class] || [window isKindOfClass:AstryxChromeWindow.class]) return NO;
  if (window.windowLevel != UIWindowLevelNormal) return NO;
  return !AstryxViewBelongsToProject(window);
}

void AstryxAppearanceApplySaved(UIWindow *window)
{
  if (!AstryxAppearanceAppliesToWindow(window)) return;
  NSString *choice = AstryxAppearanceRunOverride() ?: AstryxAppearanceReadOverride(AstryxAppearanceFileURL());
  if ([choice isEqualToString:AstryxAppearanceOverrideSystem]) return;
  window.overrideUserInterfaceStyle = AstryxAppearanceStyleForOverride(choice);
}

void AstryxAppearanceApplyOverride(NSString *override, BOOL persist, NSArray<UIWindow *> *windows)
{
  AstryxAppearanceSetRunOverride(persist ? nil : override);
  UIUserInterfaceStyle style = AstryxAppearanceStyleForOverride(override);
  for (UIWindow *window in windows) {
    if (!AstryxAppearanceAppliesToWindow(window)) continue;
    window.overrideUserInterfaceStyle = style;
    [window.rootViewController setNeedsStatusBarAppearanceUpdate];
  }
}

NSString *const AstryxAppearanceLaunchLinkParameterKey = @"AstryxAppearanceLaunchLinkParameter";

NSString *_Nullable AstryxAppearanceLaunchLinkOverride(NSURL *_Nullable url, NSDictionary *info)
{
  id rawName = info[AstryxAppearanceLaunchLinkParameterKey];
  if (![rawName isKindOfClass:NSString.class]) return nil;
  NSString *name = [(NSString *)rawName stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
  if (name.length == 0 || url == nil) return nil;
  NSString *scheme = url.scheme.lowercaseString;
  if (scheme.length == 0) return nil;
  BOOL own = NO;
  id types = info[@"CFBundleURLTypes"];
  if ([types isKindOfClass:NSArray.class]) {
    for (id type in (NSArray *)types) {
      if (![type isKindOfClass:NSDictionary.class]) continue;
      id schemes = ((NSDictionary *)type)[@"CFBundleURLSchemes"];
      if (![schemes isKindOfClass:NSArray.class]) continue;
      for (id candidate in (NSArray *)schemes) {
        if ([candidate isKindOfClass:NSString.class] && [((NSString *)candidate).lowercaseString isEqualToString:scheme]) own = YES;
      }
    }
  }
  if (!own) return nil;
  NSURLComponents *components = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  for (NSURLQueryItem *item in components.queryItems) {
    if (![item.name isEqualToString:name]) continue;
    NSString *value = item.value ?: @"";
    return AstryxAppearanceKnown(value) ? value : nil;
  }
  return nil;
}

static NSArray<UIWindow *> *AstryxAppearanceSceneWindows(void);

NSString *_Nullable AstryxAppearanceApplyLaunchLinks(NSArray<NSURL *> *urls, NSDictionary *info, NSArray<UIWindow *> *_Nullable windows)
{
  NSString *chosen = nil;
  for (NSURL *url in urls) {
    NSString *value = AstryxAppearanceLaunchLinkOverride(url, info);
    if (value != nil) chosen = value;
  }
  if (chosen == nil) return nil;
  AstryxAppearanceApplyOverride(chosen, NO, windows ?: AstryxAppearanceSceneWindows());
  return chosen;
}

/** The windows of every connected window scene (main thread). */
static NSArray<UIWindow *> *AstryxAppearanceSceneWindows(void)
{
  NSMutableArray<UIWindow *> *windows = [NSMutableArray array];
  for (UIScene *scene in AstryxSharedApplication().connectedScenes) {
    if (![scene isKindOfClass:UIWindowScene.class]) continue;
    [windows addObjectsFromArray:((UIWindowScene *)scene).windows];
  }
  return windows;
}

@implementation AstryxAppearanceService {
  NSString * (^_namespaceProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

/** The app's runtime: anything but a Preview project's. */
- (BOOL)servesApp
{
  return [_namespaceProvider() isEqualToString:@"app"];
}

- (void)setOverride:(AstryxAppearanceSeamOverrideRequest *)request resolve:(void (^)(AstryxAppearanceSeamOverrideResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *requested = request.override ?: @"";
  NSURL *file = AstryxAppearanceFileURL();
  if (![self servesApp]) {
    return resolve([[AstryxAppearanceSeamOverrideResult alloc] initWithStatus:@"error" reason:@"not-allowed" message:@"The host app's appearance is not a Preview project's to change" override:AstryxAppearanceOverrideSystem]);
  }
  NSString *saved = AstryxAppearanceReadOverride(file);
  if (!AstryxAppearanceKnown(requested)) {
    return resolve([[AstryxAppearanceSeamOverrideResult alloc] initWithStatus:@"error" reason:@"invalid" message:[NSString stringWithFormat:@"Not an appearance override: %@", requested] override:saved]);
  }
  // The `persist-false` feature: `persist: false` writes nothing (absent: saved, as before the feature).
  BOOL persist = request.persist != nil ? request.persist.boolValue : YES;
  if (!AstryxAppearanceKeepOverride(requested, persist, file)) {
    return resolve([[AstryxAppearanceSeamOverrideResult alloc] initWithStatus:@"error" reason:@"error" message:@"The choice could not be kept" override:saved]);
  }
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxAppearanceApplyOverride(requested, persist, AstryxAppearanceSceneWindows());
    resolve([[AstryxAppearanceSeamOverrideResult alloc] initWithStatus:@"ok" reason:@"" message:@"" override:requested]);
  });
}

// Synchronous (the caller's thread): this run's own override, '' when the saved choice is in force (and always in a
// Preview project's runtime).
- (NSString *)getRunOverride
{
  if (![self servesApp]) return @"";
  return AstryxAppearanceRunOverride() ?: @"";
}

- (AstryxAppearanceSeamConstants *)constants
{
  NSString *saved = [self servesApp] ? AstryxAppearanceReadOverride(AstryxAppearanceFileURL()) : AstryxAppearanceOverrideSystem;
  return [[AstryxAppearanceSeamConstants alloc] initWithVersion:kModuleVersion initialOverride:saved];
}

@end

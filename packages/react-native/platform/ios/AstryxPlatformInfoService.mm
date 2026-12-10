// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPlatformInfo (iOS): what this binary has. The tables below are kept equal to the specs' version histories and to
// the Android twin (android/…/AstryxPlatformInfoWork.kt) by src/platformInfo/platformInfo.test.ts, which reads both
// files. Nothing runs at module creation; getInfo computes the compat checks when asked.
#import "AstryxPlatformInfo.h"
#import "AstryxStorageNamespace.h"
#import "AstryxPlatformRegistry.h"


#import <mach/mach.h>
#import <sys/sysctl.h>
#import <unistd.h>

// Version 4: `app.installedAt` (the bundle container's creation date, ISO 8601; '' for a Preview project). Version 5:
// `launch` (the process's start), `getMemory` and `getBundleSize` (the app runtime only).
static const double kModuleVersion = 1;

/// Whether `ns` is the app's own runtime's namespace: the host's process and install are not a Preview project's to read.
static BOOL AstryxIsAppRuntime(NSString *ns)
{
  return [ns isEqualToString:@"app"];
}

/// When the kernel started this process (`kinfo_proc.p_starttime` from `sysctl`, KERN_PROC_PID: this process's own
/// record, not the boot time), epoch milliseconds; 0 when the kernel does not answer. A native reference app's ProcessStart reads
/// the same field.
static double AstryxProcessStartedAtMs(void)
{
  struct kinfo_proc info;
  size_t size = sizeof(info);
  int name[4] = {CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()};
  if (sysctl(name, 4, &info, &size, NULL, 0) != 0 || size == 0) return 0;
  struct timeval start = info.kp_proc.p_un.__p_starttime;
  return (double)start.tv_sec * 1000.0 + (double)start.tv_usec / 1000.0;
}

/// iOS ran this process ahead of the person opening the app (`ActivePrewarm` is "1", iOS 15+): its kernel start can be
/// minutes or hours before the launch, so a caller counts a prewarmed launch from its own first window instead.
static BOOL AstryxIsPrewarmed(void)
{
  return [NSProcessInfo.processInfo.environment[@"ActivePrewarm"] isEqualToString:@"1"];
}

/// The process's `phys_footprint` (what iOS counts against the app's memory limit), in bytes; -1 when `task_info` fails.
static double AstryxPhysFootprintBytes(void)
{
  task_vm_info_data_t info;
  mach_msg_type_number_t count = TASK_VM_INFO_COUNT;
  if (task_info(mach_task_self(), TASK_VM_INFO, (task_info_t)&info, &count) != KERN_SUCCESS) return -1;
  return (double)info.phys_footprint;
}

/// The allocated size of every regular file under `url` (the installed .app), in bytes; -1 when it cannot be listed. No
/// cap: the walk visits every file once.
static double AstryxAllocatedBytes(NSURL *url)
{
  if (url == nil) return -1;
  NSArray<NSURLResourceKey> *keys = @[ NSURLTotalFileAllocatedSizeKey, NSURLIsRegularFileKey ];
  NSDirectoryEnumerator<NSURL *> *files = [NSFileManager.defaultManager enumeratorAtURL:url includingPropertiesForKeys:keys options:0 errorHandler:nil];
  if (files == nil) return -1;
  unsigned long long total = 0;
  for (NSURL *file in files) {
    NSDictionary<NSURLResourceKey, id> *values = [file resourceValuesForKeys:keys error:nil];
    if (![values[NSURLIsRegularFileKey] boolValue]) continue;
    total += [values[NSURLTotalFileAllocatedSizeKey] unsignedLongLongValue];
  }
  return (double)total;
}

static AstryxPlatformInfoSeamPlatformMeasureResult *AstryxMeasure(double bytes, NSString *measure)
{
  if (bytes < 0) return [[AstryxPlatformInfoSeamPlatformMeasureResult alloc] initWithStatus:@"error" bytes:0 measure:measure reason:@"unavailable" message:@"The system did not answer"];
  return [[AstryxPlatformInfoSeamPlatformMeasureResult alloc] initWithStatus:@"ok" bytes:bytes measure:measure reason:@"" message:@""];
}

static AstryxPlatformInfoSeamPlatformMeasureResult *AstryxMeasureNotAllowed(NSString *measure)
{
  return [[AstryxPlatformInfoSeamPlatformMeasureResult alloc] initWithStatus:@"error" bytes:0 measure:measure reason:@"not-allowed" message:@"The app's process is not a Preview project's to measure"];
}

/// When this binary was installed, ISO 8601 (UTC). The subject is this binary, not the first install: iOS creates a fresh
/// bundle container (…/Bundle/Application/<UUID>/, the .app's parent) for every install, update and development reinstall,
/// so its creation date is the install time; the .app directory itself is unpacked from the archive and may carry the
/// archive's dates, so it is the fallback only. '' when the attributes cannot be read, and '' for a Preview project's
/// runtime (a project reads the host's install time otherwise: meaningless to it and a needless fingerprint).
static NSString *AstryxInstalledAt(NSString *ns)
{
  if (!AstryxIsAppRuntime(ns)) return @"";
  NSString *bundlePath = NSBundle.mainBundle.bundlePath;
  if (bundlePath.length == 0) return @"";
  NSDate *created = nil;
  for (NSString *path in @[ bundlePath.stringByDeletingLastPathComponent, bundlePath ]) {
    NSDictionary<NSFileAttributeKey, id> *attributes = [NSFileManager.defaultManager attributesOfItemAtPath:path error:nil];
    id date = attributes[NSFileCreationDate] ?: attributes[NSFileModificationDate];
    if ([date isKindOfClass:NSDate.class]) {
      created = date;
      break;
    }
  }
  if (created == nil) return @"";
  NSISO8601DateFormatter *formatter = [NSISO8601DateFormatter new];
  formatter.formatOptions = NSISO8601DateFormatWithInternetDateTime;
  formatter.timeZone = [NSTimeZone timeZoneForSecondsFromGMT:0];
  return [formatter stringFromDate:created] ?: @"";
}

// BEGIN COMPONENT REVISIONS
// Core's own components; each capability pod sets its own in AstryxPlatformRegistry when it loads.
static NSArray<NSArray *> *AstryxComponentRevisions(void)
{
  return @[
    @[ @"AstryxDragItem", @1 ], @[ @"AstryxDropZone", @1 ], @[ @"AstryxGestureOwnerView", @1 ], @[ @"AstryxGestureRootView", @1 ], @[ @"AstryxGlassContainerView", @1 ], @[ @"AstryxGlassView", @1 ],
    @[ @"AstryxIconView", @1 ], @[ @"AstryxImageView", @1 ], @[ @"AstryxKeyboardDock", @1 ], @[ @"AstryxMaterialView", @1 ], @[ @"AstryxModalHost", @1 ], @[ @"AstryxPresentationHost", @1 ], @[ @"AstryxSafeAreaProvider", @1 ], @[ @"AstryxSafeAreaView", @1 ],
    @[ @"AstryxScrollEdgeView", @1 ], @[ @"AstryxSelectableText", @1 ], @[ @"AstryxSymbolView", @1 ],
    @[ @"AstryxSystemMenu", @1 ], @[ @"AstryxTouchShieldView", @1 ], @[ @"AstryxVectorView", @1 ],
  ];
}
// END COMPONENT REVISIONS

// BEGIN FEATURES
static NSArray<NSArray *> *AstryxFeatures(void)
{
  return @[
    @[ @"authSession.prefersEphemeral", @YES, @"ASWebAuthenticationSession's private session (no cookies shared with Safari)" ],
    @[ @"authSession.safariView", @YES, @"SFSafariViewController presenter with app-declared callback schemes" ],
    @[ @"authSession.followUp", @YES, @"a declared follow-up rides the sign-in's consent (one sheet; bound to its destination, 20 s, single-use)" ],
    @[ @"secureStorage.requireUserPresence", @YES, @"Keychain access control with user presence (Face ID, Touch ID or passcode)" ],
    @[ @"files.shareCompletion", @YES, @"shared means an activity completed" ],
    @[ @"media.autoPictureInPicture", @YES, @"startsPictureInPictureAutomatically: AVPictureInPictureController's canStartPictureInPictureAutomaticallyFromInline (iOS 14.2+)" ],
    @[ @"media.stopPictureInPicture", @YES, @"AVPictureInPictureController stops on request" ],
    @[ @"presentationHost.nativeSheet", @YES, @"UIKit sheet presentation with detents" ],
    @[ @"symbols.systemSymbols", @YES, @"SF Symbols" ],
    @[ @"material.systemMaterial", @YES, @"UIVisualEffectView materials" ],
    @[ @"datePicker.dialogModule", @NO, @"iOS uses the inline date picker view; the dialog module is Android's" ],
    @[ @"webView.ephemeralStore", @YES, @"a non-persistent WKWebsiteDataStore: nothing on disk" ],
    @[ @"dailyMetrics.systemReport", @YES, @"MetricKit's daily MXMetricPayload (AstryxDailyMetrics.latest()): a real device, about once a day; none on the Simulator" ],
    @[ @"systemMenu.preview", @YES, @"a long-press system menu shows the app's own preview card (AstryxSystemMenu revision 2)" ],
  ];
}
// END FEATURES

@implementation AstryxPlatformInfoService {
  NSString * (^_namespaceProvider)(void);
  NSArray<AstryxPlatformInfoSeamPlatformCompatCheck *> * (^_compatChecks)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider compatChecks:(NSArray<AstryxPlatformInfoSeamPlatformCompatCheck *> * (^)(void))compatChecks
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
    _compatChecks = [compatChecks copy];
  }
  return self;
}

/** The private touchpoints the package leans on, checked in this binary (H11's self-check): the engine answers them. */
- (NSArray<AstryxPlatformInfoSeamPlatformCompatCheck *> *)compatChecks
{
  return _compatChecks();
}

// BEGIN CONTRACT FEATURES
// Core's named contract features (platform/contracts/features.json); each capability pod adds its own to the registry.
static NSArray<NSString *> *AstryxCoreContractFeatures(void)
{
  return @[ @"AstryxAppearance.launch-link", @"AstryxAppearance.persist-false", @"AstryxAppearance.run-override", @"AstryxFilePicker.media-details", @"AstryxImageView.hash-placeholder", @"AstryxNativeTextField.search-field", @"AstryxPermissions.microphone" ];
}
// END CONTRACT FEATURES

/** Every named contract feature this binary has, sorted: core's table and what the capability pods added. */
static NSArray<NSString *> *AstryxContractFeatureList(void)
{
  NSMutableSet<NSString *> *names = [NSMutableSet setWithArray:AstryxPlatformRegistry.shared.contractFeatures];
  [names addObjectsFromArray:AstryxCoreContractFeatures()];
  return [names.allObjects sortedArrayUsingSelector:@selector(compare:)];
}

/** Each native component's revision, by name: core's table over what the capability pods registered. */
static NSArray<AstryxPlatformInfoSeamPlatformComponent *> *AstryxComponentList(void)
{
  NSMutableDictionary<NSString *, NSNumber *> *revisions = [AstryxPlatformRegistry.shared.componentRevisions mutableCopy];
  for (NSArray *row in AstryxComponentRevisions()) revisions[row[0]] = row[1];
  NSMutableArray<AstryxPlatformInfoSeamPlatformComponent *> *components = [NSMutableArray array];
  for (NSString *name in [revisions.allKeys sortedArrayUsingSelector:@selector(compare:)]) {
    [components addObject:[[AstryxPlatformInfoSeamPlatformComponent alloc] initWithName:name revision:revisions[name].doubleValue]];
  }
  return components;
}

- (void)getInfo:(AstryxPlatformInfoSeamRequest *)request resolve:(void (^)(AstryxPlatformInfoSeamResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSArray<AstryxPlatformInfoSeamPlatformComponent *> *components = AstryxComponentList();
  NSMutableArray<AstryxPlatformInfoSeamPlatformFeature *> *features = [NSMutableArray array];
  for (NSArray *row in AstryxFeatures()) {
    [features addObject:[[AstryxPlatformInfoSeamPlatformFeature alloc] initWithName:row[0] isSupported:[row[1] boolValue] note:row[2]]];
  }
  resolve([[AstryxPlatformInfoSeamResult alloc] initWithStatus:@"ok" platform:@"ios" namespaceField:_namespaceProvider() components:components features:features compat:[self compatChecks] reason:@"" message:@""]);
}

/** Version 5: the process's memory now, `phys_footprint` in bytes (the app runtime only). */
- (void)getMemory:(AstryxPlatformInfoSeamRequest *)request resolve:(void (^)(AstryxPlatformInfoSeamPlatformMeasureResult *value))resolve reject:(AstryxSeamReject)reject
{
  if (!AstryxIsAppRuntime(_namespaceProvider())) return resolve(AstryxMeasureNotAllowed(@"phys-footprint"));
  resolve(AstryxMeasure(AstryxPhysFootprintBytes(), @"phys-footprint"));
}

/** Version 5: the installed .app's allocated size in bytes, walked on a utility queue (the app runtime only). */
- (void)getBundleSize:(AstryxPlatformInfoSeamRequest *)request resolve:(void (^)(AstryxPlatformInfoSeamPlatformMeasureResult *value))resolve reject:(AstryxSeamReject)reject
{
  if (!AstryxIsAppRuntime(_namespaceProvider())) return resolve(AstryxMeasureNotAllowed(@"bundle-allocated"));
  NSURL *bundle = NSBundle.mainBundle.bundleURL;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    resolve(AstryxMeasure(AstryxAllocatedBytes(bundle), @"bundle-allocated"));
  });
}

- (AstryxPlatformInfoSeamConstants *)constants
{
  NSString *ns = _namespaceProvider();
  NSDictionary *info = NSBundle.mainBundle.infoDictionary;
  NSString *(^text)(id) = ^NSString *(id value) { return [value isKindOfClass:NSString.class] ? value : @""; };
  // Version 3: the components too, so JavaScript reads a revision synchronously (componentRevision). Version 4: app.installedAt.
  // Version 5: launch, when this process started (the app runtime only).
  AstryxPlatformInfoSeamPlatformLaunch *launch = nil;
  double startedAt = AstryxProcessStartedAtMs();
  if (AstryxIsAppRuntime(ns) && startedAt > 0) {
    launch = [[AstryxPlatformInfoSeamPlatformLaunch alloc] initWithProcessStartedAt:startedAt isPrewarmed:AstryxIsPrewarmed()];
  }
  AstryxPlatformInfoSeamConstantsApp *app = [[AstryxPlatformInfoSeamConstantsApp alloc] initWithVersion:text(info[@"CFBundleShortVersionString"])
                                                                                                    build:text(info[@"CFBundleVersion"])
                                                                                               identifier:NSBundle.mainBundle.bundleIdentifier ?: @""
                                                                                              installedAt:AstryxInstalledAt(ns)];
  return [[AstryxPlatformInfoSeamConstants alloc] initWithVersion:kModuleVersion
                                                              app:app
                                                     capabilities:[[AstryxPlatformRegistry.shared.linkedCapabilities sortedArrayUsingSelector:@selector(compare:)] componentsJoinedByString:@","]
                                                       components:AstryxComponentList()
                                                           launch:launch
                                                 contractFeatures:AstryxContractFeatureList()];
}

@end

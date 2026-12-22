// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxHaptics: plays core's nine UIKit feedback kinds (`selection`, `impactLight|Medium|Heavy|Soft|Rigid`,
// `notificationSuccess|Warning|Error`) for the library's haptic moments (its capabilities/hapticMap resolves a moment
// to a kind; Android constants passed alongside are ignored here).
//
// Latency: one generator per kind is created on first use and kept; after each play it is prepared again, and the
// library calls `prepare(kind)` on the touch start of a drag that may play (Slider `edge`, Item swipe `threshold`),
// so the Taptic Engine is warm when the moment arrives. Generators are bound to the key window on iOS 17.5+
// (`feedbackGeneratorWithStyle:forView:` / `feedbackGeneratorForView:`; the plain initialisers are marked to be
// deprecated) and fall back to the plain initialisers before that or with no window yet.
// The system haptics setting governs: UIFeedbackGenerator plays nothing when System Haptics is off or the device has
// no Taptic Engine (the simulator plays nothing either). Each play and prepare is logged at debug level (os_log,
// subsystem org.astryx.platform, category haptics) so a simulator run can verify the calls.
#import "AstryxHaptics.h"
#import "AstryxEngineHooks.h"

#import <UIKit/UIKit.h>
#import <os/log.h>

static os_log_t AstryxHapticsLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "haptics");
  });
  return log;
}

/// The view a generator is prepared for (iOS 17.5+): the foreground scene's key window, through the engine's lookup
/// (AstryxEngineHooks.h). React Native's walks the connected scenes by activation state, so a scene in the background never
/// wins over the one on screen.
static UIView *_Nullable AstryxKeyWindow(void)
{
  return AstryxHostKeyWindow();
}

@implementation AstryxHapticsService {
  NSMutableDictionary<NSString *, UIFeedbackGenerator *> *_generators;
}

- (instancetype)init
{
  if (self = [super init]) {
    _generators = [NSMutableDictionary new];
  }
  return self;
}

- (nullable UIFeedbackGenerator *)generatorForKind:(NSString *)kind
{
  UIFeedbackGenerator *existing = _generators[kind];
  if (existing != nil) return existing;
  UIView *window = AstryxKeyWindow();
  UIFeedbackGenerator *generator = nil;
  NSDictionary<NSString *, NSNumber *> *impacts = @{
    @"impactLight" : @(UIImpactFeedbackStyleLight),
    @"impactMedium" : @(UIImpactFeedbackStyleMedium),
    @"impactHeavy" : @(UIImpactFeedbackStyleHeavy),
    @"impactSoft" : @(UIImpactFeedbackStyleSoft),
    @"impactRigid" : @(UIImpactFeedbackStyleRigid),
  };
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  if (impacts[kind] != nil) {
    UIImpactFeedbackStyle style = (UIImpactFeedbackStyle)impacts[kind].integerValue;
    if (@available(iOS 17.5, *)) {
      generator = window != nil ? [UIImpactFeedbackGenerator feedbackGeneratorWithStyle:style forView:window] : [[UIImpactFeedbackGenerator alloc] initWithStyle:style];
    } else {
      generator = [[UIImpactFeedbackGenerator alloc] initWithStyle:style];
    }
  } else if ([kind isEqualToString:@"selection"]) {
    if (@available(iOS 17.5, *)) {
      generator = window != nil ? [UISelectionFeedbackGenerator feedbackGeneratorForView:window] : [UISelectionFeedbackGenerator new];
    } else {
      generator = [UISelectionFeedbackGenerator new];
    }
  } else if ([kind hasPrefix:@"notification"]) {
    // One notification generator serves the three notification kinds.
    UIFeedbackGenerator *shared = _generators[@"notification"];
    if (shared != nil) return shared;
    if (@available(iOS 17.5, *)) {
      generator = window != nil ? [UINotificationFeedbackGenerator feedbackGeneratorForView:window] : [UINotificationFeedbackGenerator new];
    } else {
      generator = [UINotificationFeedbackGenerator new];
    }
    _generators[@"notification"] = generator;
    return generator;
  }
#pragma clang diagnostic pop
  // A generator made before the window existed is replaced on a later call (it is not cached).
  if (generator != nil && window != nil) _generators[kind] = generator;
  return generator;
}

- (BOOL)isSupported
{
  return YES;
}

- (void)play:(NSString *)kind androidConstants:(NSArray<NSString *> *)androidConstants
{
  UIFeedbackGenerator *generator = [self generatorForKind:kind];
  if (generator == nil) {
    os_log_error(AstryxHapticsLog(), "unknown haptic kind %{public}@", kind);
    return;
  }
  if ([generator isKindOfClass:[UIImpactFeedbackGenerator class]]) {
    [(UIImpactFeedbackGenerator *)generator impactOccurred];
  } else if ([generator isKindOfClass:[UISelectionFeedbackGenerator class]]) {
    [(UISelectionFeedbackGenerator *)generator selectionChanged];
  } else if ([generator isKindOfClass:[UINotificationFeedbackGenerator class]]) {
    UINotificationFeedbackType type = [kind isEqualToString:@"notificationError"] ? UINotificationFeedbackTypeError
        : [kind isEqualToString:@"notificationWarning"]                         ? UINotificationFeedbackTypeWarning
                                                                                : UINotificationFeedbackTypeSuccess;
    [(UINotificationFeedbackGenerator *)generator notificationOccurred:type];
  }
  // Stay warm for the next moment of the same kind (UIKit lets a prepared generator idle down after a few seconds).
  [generator prepare];
  os_log_debug(AstryxHapticsLog(), "play %{public}@", kind);
}

- (void)prepare:(NSString *)kind
{
  [[self generatorForKind:kind] prepare];
  os_log_debug(AstryxHapticsLog(), "prepare %{public}@", kind);
}

// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxHaptics.ts).
static const double kModuleVersion = 1;

- (AstryxHapticsSeamConstants *)constants
{
  return [[AstryxHapticsSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end

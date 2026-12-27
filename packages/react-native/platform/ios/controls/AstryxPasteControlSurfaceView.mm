// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPasteControlSurfaceView: the paste control's UIKit half, free of any engine (the Fabric component
// AstryxPasteControl.mm fills it). The system paste control (UIPasteControl, iOS 16+) for the library's PasteButton.
//
// - The person taps the system's own control, so iOS pastes without its paste prompt. The pasted content reaches
//   the engine only through `onPaste`; nothing here reads the pasteboard on its own.
// - `acceptedTypes` (`text`, `url`, `image`; empty: `text`) become the control's UIPasteConfiguration; UIKit enables the
//   control only while the pasteboard holds one of them. The paste target is a private object, not this view: a view
//   with a paste configuration would also take drops, and content must arrive only from a tap on the control.
// - A paste sends one `onPaste`, the most specific accepted kind first: a URL (`type: url`, `text` the absolute URL),
//   an image (`type: image`, `uri` a PNG this view wrote under the app's temporary folder, `width`/`height` in pixels),
//   then plain text (`type: text`). Loading happens off the main thread; the event is sent on it.
// - Appearance is UIPasteControl.Configuration's: `displayMode` icon and label (default) or label only (`label`; the
//   system's words and glyph either way), the base foreground and background colours when sent, a fixed corner radius
//   (≥ 0) or UIKit's capsule (< 0). The configuration is read-only once the control exists, so a change builds a new
//   control (and measures it again). `appearance.colorScheme` → overrideUserInterfaceStyle. Colours may come as UIColors
//   from an engine with dynamic colours (foregroundTintUIColor, backgroundTintUIColor).
// - Project boundary: a view inside a namespaced runtime's window delivers nothing (AstryxViewBelongsToProject, read at
//   paste time, fail-closed); the library renders its clipboard-reading fallback there, which asks for consent.
// - Below iOS 16 (no UIPasteControl) the view draws nothing; the library never renders it there.
// - Accessibility: the UIPasteControl is the element; its spoken name stays the system's ("Paste": the secure control's
//   words tell a VoiceOver user what the tap grants), only `axHint` is set. The host view is not an element.
// - Image files live in tmp/astryx-paste/, emptied on the first image paste of each launch (no file from a previous run
//   is still referenced), so a pasted image's file is valid until the next launch.
// - Secure-control rule: iOS refuses a paste from a control it judges hidden, covered or too low in contrast (it logs a
//   rejection), so the library never sends a clear background (ghost keeps UIKit's own fill).
// - Size rule: a UIPasteControl laid out SMALLER than its own fitting size (sizeThatFits; iOS 26–27 at the default text
//   size, every display mode: 34.33 pt tall, 87.33 pt wide with icon and label, narrower with the label only) is an
//   invalid secure control — UIKit
//   draws its content slot at 25% opacity with no words or glyph (an empty tinted rectangle) and ignores taps. Larger is
//   fine. So this view reports its fitting size (`onIntrinsicSize`, with the display mode it was measured for) once UIKit
//   has measured it in a window (sizeThatFits answers zero before, and for a moment after), again on layout, when the
//   text size changes and when a new control is built (a display mode change changes the width), and the library never
//   sizes it below the report for the mode it asked for (NativePasteControl.tsx). The engine drops repeats.
#import "AstryxPasteControlSurfaceView.h"
#import "AstryxSeamColor.h"

#import <AstryxPlatform/AstryxSceneWindows.h>

static NSString *const kTypeText = @"public.plain-text";
static NSString *const kTypeURL = @"public.url";
static NSString *const kTypeImage = @"public.image";

/** tmp/astryx-paste/, emptied once per launch before its first use (a previous run's files are no longer referenced). */
static NSURL *AstryxPasteImageFolder(void)
{
  NSURL *folder = [[NSURL fileURLWithPath:NSTemporaryDirectory() isDirectory:YES] URLByAppendingPathComponent:@"astryx-paste" isDirectory:YES];
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    [NSFileManager.defaultManager removeItemAtURL:folder error:nil];
  });
  [NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:nil];
  return folder;
}

/** The control's paste target: receives the item providers of a paste the person made with the control. */
@interface AstryxPasteTarget : NSObject <UIPasteConfigurationSupporting>
@property (nonatomic, copy, nullable) UIPasteConfiguration *pasteConfiguration;
@property (nonatomic, copy, nullable) void (^onPaste)(NSArray<NSItemProvider *> *providers);
@end

@implementation AstryxPasteTarget

- (BOOL)canPasteItemProviders:(NSArray<NSItemProvider *> *)itemProviders
{
  return itemProviders.count > 0;
}

- (void)pasteItemProviders:(NSArray<NSItemProvider *> *)itemProviders
{
  if (self.onPaste) self.onPaste(itemProviders);
}

@end

@implementation AstryxPasteControlSurfaceView {
  UIControl *_control;
  AstryxPasteTarget *_target;
  NSArray<NSString *> *_accepted;
  /** The configuration the current control was built with (UIPasteControl's is read-only). */
  UIColor *_builtForeground;
  UIColor *_builtBackground;
  CGFloat _builtRadius;
  BOOL _builtLabelOnly;
}

@synthesize acceptedTypes = _acceptedTypes;
@synthesize enabledProp = _enabledProp;
@synthesize foregroundTint = _foregroundTint;
@synthesize backgroundTint = _backgroundTint;
@synthesize cornerRadius = _cornerRadius;
@synthesize displayMode = _displayMode;
@synthesize appearance = _appearance;
@synthesize axHint = _axHint;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _acceptedTypes = @[];
    _enabledProp = YES;
    _foregroundTint = AstryxSeamColorUnset();
    _backgroundTint = AstryxSeamColorUnset();
    _target = [AstryxPasteTarget new];
    _accepted = @[ kTypeText ];
    _builtRadius = NAN;
    __weak __typeof(self) weakSelf = self;
    _target.onPaste = ^(NSArray<NSItemProvider *> *providers) {
      [weakSelf deliver:providers];
    };
    self.isAccessibilityElement = NO;
  }
  return self;
}

- (UIControl *)control
{
  return _control;
}

- (void)setForegroundTint:(AstryxSeamOptionalColor)foregroundTint
{
  _foregroundTint = foregroundTint;
  _foregroundTintUIColor = AstryxSeamOptionalUIColor(foregroundTint);
}

- (void)setBackgroundTint:(AstryxSeamOptionalColor)backgroundTint
{
  _backgroundTint = backgroundTint;
  _backgroundTintUIColor = AstryxSeamOptionalUIColor(backgroundTint);
}

- (void)didUpdateProps
{
  NSString *scheme = _appearance.colorScheme;
  if (scheme.length > 0) {
    self.overrideUserInterfaceStyle = [scheme isEqualToString:@"dark"] ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
  } else {
    self.overrideUserInterfaceStyle = UIUserInterfaceStyleUnspecified;
  }
  NSMutableArray<NSString *> *accepted = [NSMutableArray array];
  for (NSString *type in _acceptedTypes) {
    NSString *identifier = [type isEqualToString:@"url"] ? kTypeURL : [type isEqualToString:@"image"] ? kTypeImage : [type isEqualToString:@"text"] ? kTypeText : nil;
    if (identifier != nil && ![accepted containsObject:identifier]) [accepted addObject:identifier];
  }
  if (accepted.count == 0) [accepted addObject:kTypeText];
  _accepted = [accepted copy];
  _target.pasteConfiguration = [[UIPasteConfiguration alloc] initWithAcceptableTypeIdentifiers:_accepted];

  BOOL labelOnly = [_displayMode isEqualToString:@"label"];
  BOOL rebuilt = [self buildControlWithForeground:_foregroundTintUIColor background:_backgroundTintUIColor radius:_cornerRadius labelOnly:labelOnly];
  _control.enabled = _enabledProp;
  _control.accessibilityHint = _axHint.length > 0 ? _axHint : nil;
  // A new control measures zero for a moment after it replaces the old one: keep measuring until UIKit has sized it.
  if (rebuilt) {
    [self reportIntrinsicSizeWhenMeasured:0];
  } else {
    [self reportIntrinsicSize];
  }
}

static BOOL AstryxSameColor(UIColor *_Nullable a, UIColor *_Nullable b)
{
  return a == b || [a isEqual:b];
}

/**
 * Builds the UIPasteControl for this configuration, unless the current one already has it (its configuration is
 * read-only). YES when a new control was built.
 */
- (BOOL)buildControlWithForeground:(UIColor *_Nullable)foreground
                        background:(UIColor *_Nullable)background
                            radius:(CGFloat)radius
                         labelOnly:(BOOL)labelOnly
{
  if (@available(iOS 16.0, *)) {
    if (_control != nil && AstryxSameColor(foreground, _builtForeground) && AstryxSameColor(background, _builtBackground) && radius == _builtRadius &&
        labelOnly == _builtLabelOnly) {
      return NO;
    }
    UIPasteControlConfiguration *configuration = [UIPasteControlConfiguration new];
    configuration.displayMode = labelOnly ? UIPasteControlDisplayModeLabelOnly : UIPasteControlDisplayModeIconAndLabel;
    if (radius >= 0) {
      configuration.cornerStyle = UIButtonConfigurationCornerStyleFixed;
      configuration.cornerRadius = radius;
    } else {
      configuration.cornerStyle = UIButtonConfigurationCornerStyleCapsule;
    }
    if (foreground != nil) configuration.baseForegroundColor = foreground;
    if (background != nil) configuration.baseBackgroundColor = background;
    UIPasteControl *control = [[UIPasteControl alloc] initWithConfiguration:configuration];
    control.target = _target;
    NSString *identifier = _control.accessibilityIdentifier;
    [_control removeFromSuperview];
    _control = control;
    _builtForeground = foreground;
    _builtBackground = background;
    _builtRadius = radius;
    _builtLabelOnly = labelOnly;
    // A leaf: the control fills this view (the library renders no children into it).
    control.frame = self.bounds;
    control.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    control.accessibilityIdentifier = identifier;
    [self addSubview:control];
    return YES;
  }
  return NO;
}

/** The first provider's most specific accepted kind: a URL, an image, then text. */
- (void)deliver:(NSArray<NSItemProvider *> *)providers
{
  if (!NSThread.isMainThread) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [self deliver:providers];
    });
    return;
  }
  // Fail-closed: a namespaced runtime's view never hands pasted content to its runtime (the library's fallback there asks).
  if (AstryxViewBelongsToProject(self) || !_control.enabled || providers.count == 0) return;
  NSItemProvider *provider = providers.firstObject;
  __weak __typeof(self) weakSelf = self;
  if ([_accepted containsObject:kTypeURL] && [provider canLoadObjectOfClass:NSURL.class]) {
    [provider loadObjectOfClass:NSURL.class completionHandler:^(id<NSItemProviderReading> object, NSError *error) {
      NSString *url = [(NSURL *)object isKindOfClass:NSURL.class] ? ((NSURL *)object).absoluteString : nil;
      if (url.length > 0) [weakSelf emitType:@"url" text:url uri:@"" size:CGSizeZero];
    }];
    return;
  }
  if ([_accepted containsObject:kTypeImage] && [provider canLoadObjectOfClass:UIImage.class]) {
    [provider loadObjectOfClass:UIImage.class completionHandler:^(id<NSItemProviderReading> object, NSError *error) {
      UIImage *image = [(UIImage *)object isKindOfClass:UIImage.class] ? (UIImage *)object : nil;
      NSData *png = image != nil ? UIImagePNGRepresentation(image) : nil;
      if (png == nil) return;
      NSURL *folder = AstryxPasteImageFolder();
      NSURL *file = [folder URLByAppendingPathComponent:[NSString stringWithFormat:@"%@.png", NSUUID.UUID.UUIDString]];
      if (![png writeToURL:file options:NSDataWritingAtomic | NSDataWritingFileProtectionCompleteUntilFirstUserAuthentication error:nil]) return;
      CGSize pixels = CGSizeMake(image.size.width * image.scale, image.size.height * image.scale);
      [weakSelf emitType:@"image" text:@"" uri:file.absoluteString size:pixels];
    }];
    return;
  }
  if ([_accepted containsObject:kTypeText] && [provider canLoadObjectOfClass:NSString.class]) {
    [provider loadObjectOfClass:NSString.class completionHandler:^(id<NSItemProviderReading> object, NSError *error) {
      NSString *text = [(NSString *)object isKindOfClass:NSString.class] ? (NSString *)object : nil;
      if (text != nil) [weakSelf emitType:@"text" text:text uri:@"" size:CGSizeZero];
    }];
  }
}

- (void)emitType:(NSString *)type text:(NSString *)text uri:(NSString *)uri size:(CGSize)size
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (AstryxViewBelongsToProject(self)) return;
    [self.eventSink onPaste:type text:text ?: @"" uri:uri ?: @"" width:size.width height:size.height];
  });
}

/**
 * Sends the control's fitting size, the smallest size UIKit accepts for it (the size rule above). Only from a window:
 * a UIPasteControl outside one measures zero, so a report from props alone never happens. YES when measured.
 */
- (BOOL)reportIntrinsicSize
{
  if (_control == nil || self.window == nil) return NO;
  CGSize fitting = [_control sizeThatFits:CGSizeMake(CGFLOAT_MAX, CGFLOAT_MAX)];
  if (fitting.width <= 0 || fitting.height <= 0) fitting = _control.intrinsicContentSize;
  if (fitting.width <= 0 || fitting.height <= 0) return NO;
  CGSize size = CGSizeMake(ceil(fitting.width), ceil(fitting.height));
  [self.eventSink onIntrinsicSize:size.width height:size.height displayMode:_builtLabelOnly ? @"label" : @"iconAndLabel"];
  return YES;
}

/**
 * Measures until UIKit has sized the control: it answers zero for a moment after entering a window (its content comes
 * from the system's paste service), so the measure is retried on a short bounded schedule (12 tries over ≈ 13 s).
 */
- (void)reportIntrinsicSizeWhenMeasured:(NSUInteger)attempt
{
  if ([self reportIntrinsicSize] || attempt >= 12 || self.window == nil) return;
  __weak __typeof(self) weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.05 * (1 << MIN(attempt, (NSUInteger)5)) * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    [weakSelf reportIntrinsicSizeWhenMeasured:attempt + 1];
  });
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self reportIntrinsicSizeWhenMeasured:0];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self reportIntrinsicSize];
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  if (previousTraitCollection.preferredContentSizeCategory == self.traitCollection.preferredContentSizeCategory) return;
  // The control re-measures for the new text size after its parent hears of it: measure on the next main-queue turn.
  __weak __typeof(self) weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    [weakSelf reportIntrinsicSizeWhenMeasured:0];
  });
}

@end

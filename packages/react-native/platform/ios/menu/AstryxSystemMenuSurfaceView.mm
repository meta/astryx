// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSystemMenuSurfaceView: the system menu host's UIKit half, free of any engine (the Fabric component
// AstryxSystemMenu.mm fills it). The system menu host of an Astryx menu (DropdownMenu, MoreMenu, ContextMenu, the iOS
// Selector).
//
// Structure. The engine's children (the Astryx trigger, or a ContextMenu's area) are mounted inside a custom UIButton
// (AstryxMenuButton, `childHost`) that fills the view. The button carries the UIMenu built from the `menu` JSON prop:
//   - trigger "tap":       button.showsMenuAsPrimaryAction = YES (UIKit's pull-down button). hitTest returns the button
//                          for any point inside, so the touch is the button's (UIControl tracking opens the menu on touch
//                          down) and React's responder system sees this view as the target, not the Pressable inside it:
//                          the JS trigger never also opens its own menu.
//   - trigger "longPress": the button carries no menu; a UIContextMenuInteraction on this view opens the system context
//                          menu on a long press: the area lifts as the preview, the backdrop dims, the system plays
//                          its haptic. Taps go to the children as usual. `presentMenu` (no public API opens a context
//                          interaction from code) lends the menu to the button as its primary action for one opening.
// Accessibility. With a tap trigger (a pull-down menu button: DropdownMenu, MoreMenu, a bar's menu item) the button IS
// the accessibility element, and it reads as the trigger: its label, value, hint, traits, identifier, input labels and
// custom actions and path are the trigger's (the first accessibility element among the React children), and activating,
// incrementing, decrementing, a magic tap or an escape reach the trigger (a magic tap or an escape answers what the
// trigger answers), so VoiceOver reads and orders it as before and a double tap reaches JS (which sends
// `presentMenu`) or is synthesized as a tap at the element (which the press hit test gives to the button); both open the
// menu. Nothing below the button is offered to accessibility clients: an element under a UIButton that is not itself
// the element (the earlier container shape) made XCUITest's whole-app snapshot fail with kAXErrorIllegalArgument inside
// a header with a scroll edge (iOS 27.0 simulator, AppHeader with a menu item over a soft edge), so every query and
// gesture on that screen failed. With a long-press trigger (a ContextMenu area, which may hold several controls) the
// button is not an element but a container whose elements are the React children (M4: it was taken for a leaf button by
// hierarchy-walking clients, so a context-menu area's buttons were unreachable).
//
// JSON → UIMenu (src/menu/toNative.ts writes it; built by the shared AstryxMenuBuilder, which the navigation hosts' bar
// item and title menus use too): action → UIAction (subtitle, SF Symbol image, state on/off,
// destructive, disabled, keepsMenuPresented on iOS 16+; a `glyph` — an emoji or short text — rendered to an image when
// there is no symbol, see AstryxMenuGlyphImage); menu → UIMenu (inline → displayInline, singleSelection on iOS 15+, `size`
// small/medium → preferredElementSize on iOS 16+, the horizontal row of icon elements; nested otherwise; a disabled
// sub-menu becomes a disabled action, since UIMenu has no disabled attribute);
// loading → an uncached UIDeferredMenuElement whose provider never completes (the system's loading row) until JS sends
// a menu without it. The root menu is untitled (the trigger already names it) unless JSON sends a `heading`.
//
// Built lazily: a `menu` update only keeps the JSON; the UIMenu is built the first time it is needed — the long press's
// configuration, the tap's primary action (until then the button carries an empty placeholder menu, which keeps it a
// pull-down button; the hit test that gives a touch to the button builds and installs the real one, and the button's own
// configuration does too as a second line), `presentMenu`, or an update while the menu is
// shown — so a list of closed menus parses and builds nothing at mount (a closed ContextMenu cell cost scroll frame
// time). A menu that builds with no rows opens nothing on a long press (no bare lift).
//
// Updates while shown: a new `menu` updates the visible menu (updateVisibleMenuWithBlock: on whichever interaction shows
// it), so a checkbox row that keeps the menu presented shows its new state; the button's own `menu` is replaced when the
// menu ends.
//
// Shielded (the engine's `shieldCheck` says so: React Native's enclosing AstryxTouchShieldView is on, the Component
// Inspector), neither the button nor the context interaction offers a menu and the button does not track: a tap only
// selects.
//
// Custom preview (revision 2; `hasPreview`, `colorScheme`): a long-press context menu can show the app's own preview
// card instead of lifting the area itself, as a SwiftUI `.contextMenu { } preview: { }` does. JS lays the preview out
// off screen inside a View the engine recognises (`previewRootMatcher`; React Native's: the nativeID
// astryxSystemMenuPreview, src/menu/NativeSystemMenu.tsx), so the engine gives it its own size. That View must be a
// DIRECT child: only the engine's own unmount of it (-childWillUnmount:) can put it back before the engine removes or
// moves it (a grandchild's parent would assert on the index, or in Release
// leave the placeholder behind). When the menu opens, that view moves into the preview view controller (its place in the
// button is kept by a placeholder, so Fabric's child indexes stay right): a container whose bounds origin is the
// view's own frame origin shows it at the card's top-left, whatever frame Fabric keeps giving it. The card is the view's
// size, clamped to the window (width at most W − 32, height at most 0.6 H; JS clamps the same way); `colorScheme` sets
// the controller's user-interface style. The lift starts from the trigger (the highlight and dismissal previews target
// it, not the off-screen preview), a tap on the card dismisses the menu, and the view returns to its place once the
// menu's end animation completes — or at once when Fabric unmounts it, or when this view goes away while the menu is
// open (the menu is dismissed then). The card's size and the container's origin are read when the menu opens: JS pins
// the root's origin (left −10000, top 0), and a preview whose size changes while the menu is open keeps the opening's
// card size (its content is clipped or padded). Without `hasPreview` nothing here applies and the area lifts as usual.
// Only the app's own runtime gets the card (AstryxSystemMenuPreviewGate.h): in a namespaced runtime this view
// ignores `hasPreview` and lifts the project's own area (revision 1's behaviour), so a project cannot present a card of
// its own drawing at scene level, above the host's chrome.
//
// Events: onMenuSelect {id}; onMenuOpenChange {isOpen} from willDisplay/willEnd (overridden on the button; the context
// interaction's delegate is this view). When a long press's menu displays, the engine's touch is cancelled
// (`cancelEngineTouches`; React Native's in the surface) right after the open event, so the release under the menu
// presses nothing in the area;
// onMenuUnavailable {reason} when `presentMenu` cannot open it: before iOS 17.4 (no performPrimaryAction), disabled, or
// not shown shortly after the request. Simulator evidence only.
#import "AstryxSystemMenuSurfaceView.h"
#import "AstryxMenuBuilder.h"
#import "AstryxSystemMenuPreviewGate.h"

#import <os/log.h>
#import <UIKit/UIGestureRecognizerSubclass.h>


/** How long after `presentMenu` the menu must have appeared before JS is told to use its own menu (seconds). */
static const NSTimeInterval AstryxMenuPresentTimeout = 0.6;
/** How long a `presentMenu` that arrived before the view was in a window waits for one (seconds). */
static const NSTimeInterval AstryxMenuWindowTimeout = 2.0;
/** The trigger's content alpha while a pull-down button is pressed (UIKit dims a custom button's content). */
static const CGFloat AstryxMenuPressedAlpha = 0.5;

/** The empty menu a tap trigger's button carries until its real menu is first needed (it keeps the button a pull-down). */
static UIMenu *AstryxMenuPlaceholder(void)
{
  static UIMenu *placeholder;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    placeholder = [UIMenu menuWithTitle:@"" children:@[]];
  });
  return placeholder;
}
/**
 * The name suffix of the recognizer UIKit's context-menu (click presentation) machinery ends when it commits to
 * presenting a long press's menu, and fails on a tap. Traced on iOS 26.2 (lldb): on a 0.6 s hold it ends
 * ~0.1 s before the release, while the interaction's will-display callback comes only after the release; on a 0.45 s
 * hold UIKit decides only after the release (it ends ~70 ms after touch-up), so no native signal precedes that release
 * and the library defers the press instead. Matched by name; when UIKit has none by that name the will-display cancel
 * below still runs. This relies on a UIKit-internal recognizer name: an XCTest asserts it is found on the iOS versions
 * we test, and a Debug build logs once when the fallback engages, so a rename shows instead of silently degrading.
 */
static NSString *const AstryxMenuCommitRecognizerSuffix = @"clickPresentationExclusion";
/**
 * How long a resting hold lasts before the release no longer presses: the commit recognizer
 * above ends only at the next touch event, which for a resting finger is the release itself, so a hold released just
 * past UIKit's threshold (0.39–0.41 s on iOS 26.2) raced React Native's touch end and pressed the cell under the menu
 * UIKit then opened. The view's own public long-press recognizer, timed here, cancels React Native's touch at this hold
 * while the finger is still down. Swift's reference (the SwiftUI reference app's Library rows, iPhone 17 Pro, iOS 26.2)
 * answered every hold of 0.40–0.43 s with the menu and opened nothing (80 of 80); a tap or shorter hold keeps its instant press.
 */
static const NSTimeInterval AstryxMenuHoldSuppressAfter = 0.40;
/** The hold recognizer's slop: UIKit's long-press menu driver allows 10 pt before a moving touch stops being a hold. */
static const CGFloat AstryxMenuHoldAllowableMovement = 10;
/** The nativeID of the child View that holds the custom preview (revision 2; src/menu/NativeSystemMenu.tsx renders it). */
/** The preview card's clamp: its width at most the window's less this (16 pt each side)… */
static const CGFloat AstryxMenuPreviewHorizontalInset = 32;
/** …and its height at most this fraction of the window's. */
static const CGFloat AstryxMenuPreviewMaxHeightFraction = 0.6;

@class AstryxSystemMenuSurfaceView;

/**
 * Watches one resting touch on a long-press menu and calls `onHold` once it has rested AstryxMenuHoldSuppressAfter since
 * touch-down within the slop. It never leaves the possible state on its own (it fails at the release, on movement or after
 * firing), so no failure requirement, exclusion or other recognizer can hold it back, and it cancels, delays and prevents
 * no touch or recognizer: an observer, built on the public subclassing API only. The hold is timed by a one-shot timer
 * armed at touch-down and voided on movement past the slop, the release or a cancel; no clock is read.
 */
// a11y-alternative: the menu itself is reachable with VoiceOver through the "Show menu" accessibility action
// (useContextMenuAccessibilityActions in the library); this observer adds no gesture of its own, it only suppresses the
// stray press a resting finger's release would otherwise send to the row under the menu (docs/architecture/gesture-accessibility.md).
@interface AstryxMenuHoldObserver : UIGestureRecognizer
@property (nonatomic, copy, nullable) void (^onHold)(void);
@property (nonatomic, readonly) BOOL armed;
/** Arms the timer for a touch-down at `location` that has already rested `elapsed` seconds (0 from touchesBegan). */
- (void)holdBeganAt:(CGPoint)location elapsed:(NSTimeInterval)elapsed;
- (void)holdMovedTo:(CGPoint)location;
- (void)holdEnded;
@end

@implementation AstryxMenuHoldObserver {
  NSUInteger _generation;
  CGPoint _origin;
}

- (instancetype)initWithTarget:(nullable id)target action:(nullable SEL)action
{
  if (self = [super initWithTarget:target action:action]) {
    self.cancelsTouchesInView = NO;
    self.delaysTouchesBegan = NO;
    self.delaysTouchesEnded = NO;
  }
  return self;
}

- (void)holdBeganAt:(CGPoint)location elapsed:(NSTimeInterval)elapsed
{
  NSUInteger generation = ++_generation;
  _armed = YES;
  _origin = location;
  NSTimeInterval wait = MAX(0, AstryxMenuHoldSuppressAfter - elapsed);
  __weak AstryxMenuHoldObserver *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(wait * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    AstryxMenuHoldObserver *strongSelf = weakSelf;
    if (strongSelf == nil || !strongSelf->_armed || strongSelf->_generation != generation) return;
    [strongSelf finish];
    if (strongSelf.onHold) strongSelf.onHold();
  });
}

- (void)holdMovedTo:(CGPoint)location
{
  if (_armed && hypot(location.x - _origin.x, location.y - _origin.y) > AstryxMenuHoldAllowableMovement) [self finish];
}

- (void)holdEnded
{
  [self finish];
}

- (void)finish
{
  _armed = NO;
  _generation++;
  if (self.state == UIGestureRecognizerStatePossible) self.state = UIGestureRecognizerStateFailed;
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  UITouch *touch = touches.anyObject;
  if (_armed || touches.count != 1 || touch == nil) {
    [self finish]; // a second finger is no resting hold
    return;
  }
  [self holdBeganAt:[touch locationInView:nil] elapsed:0]; // touchesBegan arrives at touch-down
}

- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  UITouch *touch = touches.anyObject;
  if (touch != nil) [self holdMovedTo:[touch locationInView:nil]];
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [self holdEnded];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [self holdEnded];
}

- (void)reset
{
  [super reset];
  _armed = NO;
  _generation++;
}

- (BOOL)canPreventGestureRecognizer:(UIGestureRecognizer *)preventedGestureRecognizer
{
  return NO;
}

- (BOOL)canBePreventedByGestureRecognizer:(UIGestureRecognizer *)preventingGestureRecognizer
{
  return NO;
}

@end


/**
 * The menu host's presentation log (os_log, subsystem org.astryx.platform, category system-menu): a request
 * from JS to present, whether it was shown, and why it fell back to the drawn menu. Debug level, no menu contents.
 */
static os_log_t AstryxSystemMenuLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "system-menu");
  });
  return log;
}

@interface AstryxSystemMenuSurfaceView () <UIGestureRecognizerDelegate>
- (void)menuWillDisplay:(UIContextMenuInteraction *)interaction;
- (void)menuWillEnd;
- (BOOL)isPreviewRoot:(UIView *)view;
- (BOOL)isShielded;
- (BOOL)prepareButtonMenu;
- (BOOL)isPressTrigger;
@end

@interface AstryxMenuButton : UIButton
@property (nonatomic, weak, nullable) AstryxSystemMenuSurfaceView *owner;
@property (nonatomic, assign) BOOL dimsWhenHighlighted;
@end

@implementation AstryxMenuButton

/**
 * The first accessibility element among `view` and its descendants, depth first in the order accessibility reads them
 * (a view's own accessibilityElements, else its subviews); nil when every one is hidden.
 */
static id AstryxMenuFirstAccessibilityElement(id node)
{
  if ([node isKindOfClass:UIView.class]) {
    UIView *view = node;
    if (view.hidden || view.accessibilityElementsHidden) return nil;
  }
  if ([node isAccessibilityElement]) return node;
  NSArray *vended = [node accessibilityElements];
  if (vended == nil && [node isKindOfClass:UIView.class]) vended = ((UIView *)node).subviews;
  for (id child in vended) {
    id found = AstryxMenuFirstAccessibilityElement(child);
    if (found != nil) return found;
  }
  return nil;
}

/**
 * Accessibility (see the header). Tap trigger: the button is the element and reads as the trigger, with nothing offered
 * below it. Long-press trigger (M4): the button is a container, not an element; with only isAccessibilityElement NO,
 * accessibility clients that walk the hierarchy as UIKit containers (idb's accessibility bridge, which drives AXPress)
 * still took the UIButton for a leaf "Button" and never reached the React children inside a context-menu area (the
 * Threads post's "Open thread", Like and the avatar), so its children are its accessibility elements, in order, and it
 * carries no button trait of its own.
 */
- (nullable id)triggerElement
{
  for (UIView *child in self.subviews) {
    if ([self.owner isPreviewRoot:child]) continue; // the off-screen custom preview (revision 2) is not the trigger
    id found = AstryxMenuFirstAccessibilityElement(child);
    if (found != nil) return found;
  }
  return nil;
}

- (BOOL)readsAsTrigger
{
  return [self.owner isPressTrigger];
}

- (BOOL)isAccessibilityElement
{
  return [self readsAsTrigger] && [self triggerElement] != nil;
}

- (NSArray *)accessibilityElements
{
  if ([self readsAsTrigger]) return nil;
  // The off-screen custom preview (revision 2) is not part of the area.
  NSMutableArray *elements = [NSMutableArray arrayWithCapacity:self.subviews.count];
  for (UIView *child in self.subviews) {
    if (![self.owner isPreviewRoot:child]) [elements addObject:child];
  }
  return elements;
}

- (UIAccessibilityTraits)accessibilityTraits
{
  return [self readsAsTrigger] ? [[self triggerElement] accessibilityTraits] : UIAccessibilityTraitNone;
}

- (nullable NSString *)accessibilityLabel
{
  return [self readsAsTrigger] ? [[self triggerElement] accessibilityLabel] : nil;
}

- (nullable NSString *)accessibilityValue
{
  return [self readsAsTrigger] ? [[self triggerElement] accessibilityValue] : nil;
}

- (nullable NSString *)accessibilityHint
{
  return [self readsAsTrigger] ? [[self triggerElement] accessibilityHint] : nil;
}

- (nullable NSString *)accessibilityLanguage
{
  return [self readsAsTrigger] ? [[self triggerElement] accessibilityLanguage] : [super accessibilityLanguage];
}

- (nullable NSString *)accessibilityIdentifier
{
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  if ([trigger respondsToSelector:@selector(accessibilityIdentifier)]) return [trigger accessibilityIdentifier];
  return [super accessibilityIdentifier];
}

- (NSArray<NSString *> *)accessibilityUserInputLabels
{
  return [self readsAsTrigger] ? [[self triggerElement] accessibilityUserInputLabels] : [super accessibilityUserInputLabels];
}

- (nullable NSArray<UIAccessibilityCustomAction *> *)accessibilityCustomActions
{
  return [self readsAsTrigger] ? [[self triggerElement] accessibilityCustomActions] : [super accessibilityCustomActions];
}

- (CGRect)accessibilityFrame
{
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  return trigger != nil ? [trigger accessibilityFrame] : [super accessibilityFrame];
}

- (CGPoint)accessibilityActivationPoint
{
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  return trigger != nil ? [trigger accessibilityActivationPoint] : [super accessibilityActivationPoint];
}

- (BOOL)accessibilityActivate
{
  // As before, when the trigger was the element: JS answers (and sends presentMenu), or NO lets the system tap the
  // activation point, which the press hit test gives to this button.
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  return trigger != nil ? [trigger accessibilityActivate] : NO;
}

// The trigger's remaining actions reach it too, so a trigger with the adjustable role, a magic tap or an escape keeps
// them. The long-press shape is a container, not an element, so these are not asked of it.
- (void)accessibilityIncrement
{
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  if (trigger != nil) [trigger accessibilityIncrement];
}

- (void)accessibilityDecrement
{
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  if (trigger != nil) [trigger accessibilityDecrement];
}

- (BOOL)accessibilityPerformMagicTap
{
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  return trigger != nil ? [trigger accessibilityPerformMagicTap] : NO;
}

- (BOOL)accessibilityPerformEscape
{
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  return trigger != nil ? [trigger accessibilityPerformEscape] : NO;
}

- (nullable UIBezierPath *)accessibilityPath
{
  // accessibilityPath is in screen coordinates for every element, like accessibilityFrame, so the trigger's path needs
  // no conversion; nil when the trigger has none.
  id trigger = [self readsAsTrigger] ? [self triggerElement] : nil;
  return trigger != nil ? [trigger accessibilityPath] : [super accessibilityPath];
}

- (void)setHighlighted:(BOOL)highlighted
{
  BOOL changed = highlighted != self.highlighted;
  [super setHighlighted:highlighted];
  if (!changed || !self.dimsWhenHighlighted) return;
  CGFloat alpha = highlighted ? AstryxMenuPressedAlpha : 1;
  [UIView animateWithDuration:highlighted ? 0 : 0.2
                        delay:0
                      options:UIViewAnimationOptionBeginFromCurrentState | UIViewAnimationOptionAllowUserInteraction
                   animations:^{
                     for (UIView *child in self.subviews) child.alpha = alpha;
                   }
                   completion:nil];
}

// Shielded, the primary-action menu is not offered and the touch is not tracked (no highlight, no touch-down menu).
- (nullable UIContextMenuConfiguration *)contextMenuInteraction:(UIContextMenuInteraction *)interaction configurationForMenuAtLocation:(CGPoint)location
{
  if ([self.owner isShielded]) return nil;
  // The lazily built menu replaces the placeholder before UIKit reads `menu`.
  if (![self.owner prepareButtonMenu]) return nil;
  return [super contextMenuInteraction:interaction configurationForMenuAtLocation:location];
}

- (BOOL)beginTrackingWithTouch:(UITouch *)touch withEvent:(nullable UIEvent *)event
{
  if ([self.owner isShielded]) return NO;
  return [super beginTrackingWithTouch:touch withEvent:event];
}

- (void)contextMenuInteraction:(UIContextMenuInteraction *)interaction
    willDisplayMenuForConfiguration:(UIContextMenuConfiguration *)configuration
                           animator:(id<UIContextMenuInteractionAnimating>)animator
{
  [super contextMenuInteraction:interaction willDisplayMenuForConfiguration:configuration animator:animator];
  [self.owner menuWillDisplay:interaction];
}

- (void)contextMenuInteraction:(UIContextMenuInteraction *)interaction
           willEndForConfiguration:(UIContextMenuConfiguration *)configuration
                          animator:(id<UIContextMenuInteractionAnimating>)animator
{
  [super contextMenuInteraction:interaction willEndForConfiguration:configuration animator:animator];
  [self.owner menuWillEnd];
}

@end

@implementation AstryxSystemMenuSurfaceView {
  AstryxMenuButton *_button;
  NSString *_menuJSON;
  BOOL _isPress;
  BOOL _disabled;
  BOOL _shown;
  BOOL _presentRequested;
  BOOL _restoreLongPress;
  // `presentMenu` arrived before the view was in a window (a deep link that mounts a page with its menu open):
  // UIKit asserts when a menu is shown from a view outside a window, so the request waits for the window.
  BOOL _presentPending;
  UIMenu *_menu; // built from _menuJSON on first need (see the header); nil while stale or disabled
  BOOL _menuStale; // _menuJSON changed since _menu was built
  // The button carries the placeholder (tracked here: UIButton copies `menu`, so the placeholder is never the same
  // object when read back).
  BOOL _buttonHasPlaceholder;
  UIContextMenuInteraction *_contextInteraction; // long press: the system context menu with the lifted preview
  __weak UIContextMenuInteraction *_activeInteraction; // whichever interaction shows the menu now
  // Custom preview (revision 2).
  NSHashTable<UIGestureRecognizer *> *_commitRecognizers; // UIKit's commit recognizers this view observes (weak)
  AstryxMenuHoldObserver *_holdRecognizer; // timed at AstryxMenuHoldSuppressAfter (long-press trigger only)
  BOOL _hasPreview;
  UIUserInterfaceStyle _previewStyle;
  UIView *_hostedPreview; // the preview root while it is in the preview controller
  UIView *_previewPlaceholder; // holds its place (and the engine's child indexes) in the button meanwhile
}

@synthesize menu = _menuProp;
@synthesize trigger = _trigger;
@synthesize menuDisabled = _menuDisabled;
@synthesize hasPreview = _hasPreviewProp;
@synthesize colorScheme = _colorScheme;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _menuProp = @"";
    _trigger = AstryxSystemMenuSeamTriggerTap;
    _colorScheme = AstryxSystemMenuSeamColorSchemeSystem;
    _isPress = YES;
    _button = [AstryxMenuButton buttonWithType:UIButtonTypeCustom];
    _button.owner = self;
    _button.isAccessibilityElement = NO;
    _button.frame = self.bounds;
    [self addSubview:_button];
  }
  return self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _button.frame = self.bounds;
}

- (void)prepareForReuse
{
  [self releasePreview];
}

- (void)dealloc
{
  [self releasePreview];
  [self stopObservingMenuCommit];
}

#pragma mark - Children live in the button

- (UIView *)childHost
{
  return _button;
}

- (void)childWillUnmount:(UIView *)child
{
  // The hosted preview root goes back to its slot first (clearing it), so the engine's removal takes it out of the
  // button, never leaving it in the preview controller's container.
  if (child == _hostedPreview) [self returnPreview];
}

- (BOOL)isPressTrigger
{
  return _isPress;
}

- (BOOL)isShielded
{
  return self.shieldCheck != nil && self.shieldCheck(self);
}

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  if (_isPress && _button.menu != nil && self.userInteractionEnabled && !self.hidden && [self pointInside:point withEvent:event]) {
    // The touch is about to reach the button: build its real menu now, before UIKit's menu interaction sees the touch
    // (the button's own configuration swaps it in too, as a second line). A menu that builds nothing gives the touch to
    // the children, as a button without a menu always did.
    if ([self prepareButtonMenu]) return _button;
  }
  return [super hitTest:point withEvent:event];
}

#pragma mark - Props

- (void)didUpdateProps
{
  NSString *json = _menuProp ?: @"";
  BOOL isPress = _trigger == AstryxSystemMenuSeamTriggerTap;
  BOOL disabled = _menuDisabled;
  _hasPreview = _hasPreviewProp;
  switch (_colorScheme) {
    case AstryxSystemMenuSeamColorSchemeLight:
      _previewStyle = UIUserInterfaceStyleLight;
      break;
    case AstryxSystemMenuSeamColorSchemeDark:
      _previewStyle = UIUserInterfaceStyleDark;
      break;
    default:
      _previewStyle = UIUserInterfaceStyleUnspecified;
      break;
  }
  BOOL menuChanged = ![json isEqualToString:_menuJSON ?: @""] || disabled != _disabled;
  BOOL triggerChanged = isPress != _isPress || _menuJSON == nil;
  _menuJSON = json;
  _isPress = isPress;
  _disabled = disabled;
  _button.dimsWhenHighlighted = isPress;
  if (triggerChanged) {
    if (isPress && _contextInteraction) {
      [self stopObservingMenuCommit];
      [self removeInteraction:_contextInteraction];
      _contextInteraction = nil;
    } else if (!isPress && !_contextInteraction) {
      _contextInteraction = [[UIContextMenuInteraction alloc] initWithDelegate:self];
      [self addInteraction:_contextInteraction];
      [self observeMenuCommit];
    }
  }
  if (menuChanged) {
    // Built on first need, not here: a closed menu costs no parse or build at mount.
    _menu = nil;
    _menuStale = !_disabled;
  }
  if (menuChanged || triggerChanged) [self applyMenu];
}

/** The menu for the current JSON, built now if it is stale; nil while disabled or when the JSON builds nothing. */
- (nullable UIMenu *)currentMenu
{
  if (_disabled) return nil;
  if (_menuStale) {
    _menu = [self buildMenu];
    _menuStale = NO;
  }
  return _menu;
}

/** The tap path: swaps the placeholder for the real menu (built now); NO when there is none. */
- (BOOL)prepareButtonMenu
{
  if (!_buttonHasPlaceholder) return _button.menu != nil;
  UIMenu *menu = [self currentMenu];
  _buttonHasPlaceholder = NO;
  _button.menu = menu;
  return menu != nil;
}

- (void)applyMenu
{
  if (_shown) {
    UIMenu *menu = [self currentMenu];
    if (menu != nil) {
      [_activeInteraction updateVisibleMenuWithBlock:^UIMenu *(UIMenu *visibleMenu) {
        return menu;
      }];
    } else {
      [_activeInteraction dismissMenu];
    }
    return; // the button's own menu is brought up to date when the menu ends
  }
  // Tap: the button carries the menu as its primary action (the placeholder until it is built). Long press: the context
  // interaction asks for it.
  _buttonHasPlaceholder = _isPress && !_disabled && _menuStale;
  _button.menu = !_isPress || _disabled ? nil : (_buttonHasPlaceholder ? AstryxMenuPlaceholder() : _menu);
  _button.showsMenuAsPrimaryAction = YES;
}

#pragma mark - Context menu (long press)

- (nullable UIContextMenuConfiguration *)contextMenuInteraction:(UIContextMenuInteraction *)interaction configurationForMenuAtLocation:(CGPoint)location
{
  if (_disabled || [self isShielded]) return nil;
  UIMenu *menu = [self currentMenu];
  if (menu == nil || menu.children.count == 0) return nil; // nothing to show: no bare lift
  __weak AstryxSystemMenuSurfaceView *weakSelf = self;
  // Revision 2: the app's own preview card when JS sent one; otherwise UIKit lifts the area itself.
  UIContextMenuContentPreviewProvider previewProvider = nil;
  if ([self mayShowCustomPreview] && [self previewRoot] != nil) {
    previewProvider = ^UIViewController *_Nullable {
      return [weakSelf takePreview];
    };
  }
  return [UIContextMenuConfiguration configurationWithIdentifier:nil
                                                 previewProvider:previewProvider
                                                  actionProvider:^UIMenu *(NSArray<UIMenuElement *> *suggested) {
                                                    AstryxSystemMenuSurfaceView *strongSelf = weakSelf;
                                                    return [strongSelf currentMenu];
                                                  }];
}

- (void)contextMenuInteraction:(UIContextMenuInteraction *)interaction
    willDisplayMenuForConfiguration:(UIContextMenuConfiguration *)configuration
                           animator:(id<UIContextMenuInteractionAnimating>)animator
{
  [self menuWillDisplay:interaction];
#if DEBUG
  if (_commitRecognizers.count == 0) {
    static dispatch_once_t logged;
    dispatch_once(&logged, ^{
      os_log_error(AstryxSystemMenuLog(), "UIKit's context-menu commit recognizer (*%{public}@) was not found: a long press's touch is cancelled only at will-display, after a short hold's release", AstryxMenuCommitRecognizerSuffix);
    });
  }
#endif
  // The hold that opened the menu is no longer a press: React Native's touch is cancelled here, after the open event,
  // so releasing under the menu fires no onPress in the area at any depth (UIKit swallows the tap the same way; the
  // drawn menu's hold scope does on Android).
  [self cancelReactTouches];
}

/**
 * Cancels React Native's touch in this view's surface: its touch handler, an ancestor's recognizer that recognizers
 * inside the surface cannot prevent, is disabled and re-enabled, which sends touchCancel for the active touches (the
 * AstryxSwipeRow and stack back-swipe pattern).
 */
/**
 * Follows the recognizer UIKit ends when it commits to presenting the long press's menu (AstryxMenuCommitRecognizerSuffix),
 * so React Native's touch is cancelled before a release that comes between that commit and the menu's will-display (a
 * 0.45–0.7 s hold pressed the area under the open menu). Idempotent: each recognizer is followed once.
 */
- (void)observeMenuCommit
{
  if (_commitRecognizers == nil) _commitRecognizers = [NSHashTable weakObjectsHashTable];
  for (UIGestureRecognizer *recognizer in self.gestureRecognizers) {
    if (![recognizer.name hasSuffix:AstryxMenuCommitRecognizerSuffix] || [_commitRecognizers containsObject:recognizer]) continue;
    [_commitRecognizers addObject:recognizer];
    [recognizer addTarget:self action:@selector(menuCommitRecognizerChanged:)];
  }
  if (_holdRecognizer == nil) {
    _holdRecognizer = [[AstryxMenuHoldObserver alloc] initWithTarget:nil action:nil];
    _holdRecognizer.name = @"org.astryx.systemMenu.hold";
    _holdRecognizer.delegate = self;
    __weak AstryxSystemMenuSurfaceView *weakSelf = self;
    _holdRecognizer.onHold = ^{
      [weakSelf menuHoldReached];
    };
    [self addGestureRecognizer:_holdRecognizer];
  }
}

/** Stops following UIKit's recognizers (they do not retain their targets, and can outlive this view mid-gesture). */
- (void)stopObservingMenuCommit
{
  for (UIGestureRecognizer *recognizer in _commitRecognizers.allObjects) {
    [recognizer removeTarget:self action:@selector(menuCommitRecognizerChanged:)];
  }
  [_commitRecognizers removeAllObjects];
  if (_holdRecognizer != nil) {
    [self removeGestureRecognizer:_holdRecognizer];
    _holdRecognizer = nil;
  }
}

- (void)menuCommitRecognizerChanged:(UIGestureRecognizer *)recognizer
{
  // Ended (recognized): UIKit presents the menu; a tap fails it instead and keeps its press.
  if (recognizer.state == UIGestureRecognizerStateEnded && _contextInteraction != nil && !_disabled) [self cancelReactTouches];
}

/**
 * The finger rested AstryxMenuHoldSuppressAfter with the touch still down: React Native's touch is cancelled now, so the
 * release presses nothing. Suppression, not a delay: a release before then disarms the observer and keeps its instant
 * press; a touch that moves past the slop (a scroll) disarms it too.
 */
- (void)menuHoldReached
{
  if (_contextInteraction != nil && !_disabled) [self cancelReactTouches];
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer
    shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)otherGestureRecognizer
{
  return gestureRecognizer == _holdRecognizer;
}

- (void)cancelReactTouches
{
  if (self.cancelEngineTouches) self.cancelEngineTouches();
}

- (void)contextMenuInteraction:(UIContextMenuInteraction *)interaction
           willEndForConfiguration:(UIContextMenuConfiguration *)configuration
                          animator:(id<UIContextMenuInteractionAnimating>)animator
{
  [self menuWillEnd];
  // The card animates away holding the preview: it goes back to its place once that animation completes.
  UIView *hosted = _hostedPreview;
  if (hosted == nil) return;
  __weak AstryxSystemMenuSurfaceView *weakSelf = self;
  __weak UIView *weakHosted = hosted;
  if (animator != nil) {
    [animator addCompletion:^{
      // Only the root this ending holds: an unmount meanwhile already put it back (and cleared it), and a new opening
      // may hold it again.
      AstryxSystemMenuSurfaceView *strongSelf = weakSelf;
      UIView *root = weakHosted;
      if (strongSelf != nil && root != nil && strongSelf->_hostedPreview == root) [strongSelf returnPreview];
    }];
  } else {
    [self returnPreview];
  }
}

/** This view is going away (or would be reused) with its menu open: dismiss it and put the preview root back. */
- (void)releasePreview
{
  if (_hostedPreview == nil && _previewPlaceholder == nil) return;
  [_activeInteraction dismissMenu];
  [self returnPreview];
}

#pragma mark - Custom preview (revision 2)

- (BOOL)isPreviewRoot:(UIView *)view
{
  if (view == _previewPlaceholder) return YES;
  return view != nil && self.previewRootMatcher != nil && self.previewRootMatcher(view);
}

/** The direct child View JS laid the preview out in, or nil (a deeper one is ignored: see the header). */
- (nullable UIView *)previewRoot
{
  for (UIView *child in _button.subviews) {
    if (child != _previewPlaceholder && [self isPreviewRoot:child]) return child;
  }
  return nil;
}

/** The trigger the lift starts from: the button's first child that is not the preview. */
- (nullable UIView *)triggerView
{
  for (UIView *child in _button.subviews) {
    if (![self isPreviewRoot:child]) return child;
  }
  return nil;
}

/** Moves the preview root into a new preview controller (its place kept by a placeholder) and returns the controller. */
- (nullable UIViewController *)takePreview
{
  if (_hostedPreview != nil) [self returnPreview];
  UIView *root = [self previewRoot];
  if (root == nil || root.superview == nil) return nil;
  CGRect frame = root.frame;
  CGRect window = self.window != nil ? self.window.bounds : root.window.bounds;
  CGSize size = CGSizeMake(MIN(frame.size.width, MAX(0, window.size.width - AstryxMenuPreviewHorizontalInset)),
                           MIN(frame.size.height, window.size.height * AstryxMenuPreviewMaxHeightFraction));
  if (size.width <= 0 || size.height <= 0) return nil;

  UIView *home = root.superview;
  NSUInteger index = [home.subviews indexOfObject:root];
  _previewPlaceholder = [[UIView alloc] initWithFrame:frame];
  _previewPlaceholder.hidden = YES;
  _previewPlaceholder.userInteractionEnabled = NO;
  [home insertSubview:_previewPlaceholder atIndex:index];

  UIViewController *controller = [UIViewController new];
  controller.view.backgroundColor = UIColor.systemBackgroundColor;
  controller.overrideUserInterfaceStyle = _previewStyle;
  // The container's bounds origin is the preview's own frame origin: the view shows at the card's top-left whatever
  // frame Fabric gives it (it keeps laying it out off screen).
  UIView *container = [[UIView alloc] initWithFrame:CGRectMake(0, 0, size.width, size.height)];
  container.bounds = CGRectMake(frame.origin.x, frame.origin.y, size.width, size.height);
  container.clipsToBounds = YES;
  [controller.view addSubview:container];
  [container addSubview:root];
  controller.preferredContentSize = size;
  _hostedPreview = root;
  return controller;
}

/** Puts the preview root back where it was in the button (at its placeholder). */
- (void)returnPreview
{
  UIView *root = _hostedPreview;
  UIView *placeholder = _previewPlaceholder;
  _hostedPreview = nil;
  _previewPlaceholder = nil;
  if (root != nil && placeholder.superview != nil) {
    [placeholder.superview insertSubview:root aboveSubview:placeholder];
  }
  [placeholder removeFromSuperview];
}

/** The lift starts from the trigger, not the whole view (which holds the off-screen preview). Nil: UIKit's default. */
/** Whether this menu shows the custom card: `hasPreview`, in the app's own runtime only (never a namespaced runtime's). */
- (BOOL)mayShowCustomPreview
{
  return AstryxSystemMenuMayShowCustomPreview(self, _hasPreview);
}

- (nullable UITargetedPreview *)triggerTargetedPreview
{
  if (![self mayShowCustomPreview]) return nil;
  UIView *trigger = [self triggerView];
  if (trigger == nil || trigger.window == nil) return nil;
  return [[UITargetedPreview alloc] initWithView:trigger];
}

- (nullable UITargetedPreview *)contextMenuInteraction:(UIContextMenuInteraction *)interaction
                                         configuration:(UIContextMenuConfiguration *)configuration
                 highlightPreviewForItemWithIdentifier:(id<NSCopying>)identifier API_AVAILABLE(ios(16.0))
{
  return [self triggerTargetedPreview];
}

- (nullable UITargetedPreview *)contextMenuInteraction:(UIContextMenuInteraction *)interaction
                                         configuration:(UIContextMenuConfiguration *)configuration
                   dismissalPreviewForItemWithIdentifier:(id<NSCopying>)identifier API_AVAILABLE(ios(16.0))
{
  return [self triggerTargetedPreview];
}

// Before iOS 16 (the same previews through the older delegate methods).
- (nullable UITargetedPreview *)contextMenuInteraction:(UIContextMenuInteraction *)interaction
        previewForHighlightingMenuWithConfiguration:(UIContextMenuConfiguration *)configuration
{
  return [self triggerTargetedPreview];
}

- (nullable UITargetedPreview *)contextMenuInteraction:(UIContextMenuInteraction *)interaction
          previewForDismissingMenuWithConfiguration:(UIContextMenuConfiguration *)configuration
{
  return [self triggerTargetedPreview];
}

/** A tap on the preview card dismisses the menu (no JS event). */
- (void)contextMenuInteraction:(UIContextMenuInteraction *)interaction
    willPerformPreviewActionForMenuWithConfiguration:(UIContextMenuConfiguration *)configuration
                                            animator:(id<UIContextMenuInteractionCommitAnimating>)animator
{
  animator.preferredCommitStyle = UIContextMenuInteractionCommitStyleDismiss;
}

- (nullable UIMenu *)buildMenu
{
  // The shared builder (menu/AstryxMenuBuilder.mm): the same UIMenu the navigation hosts build.
  __weak AstryxSystemMenuSurfaceView *weakSelf = self;
  return AstryxMenuFromJSON(_menuJSON, ^(NSString *identifier) {
    [weakSelf emitAction:identifier];
  });
}

#pragma mark - Open state

- (void)menuWillDisplay:(UIContextMenuInteraction *)interaction
{
  _shown = YES;
  _activeInteraction = interaction;
  _presentRequested = NO;
  [self emitOpenChange:YES];
}

- (void)menuWillEnd
{
  _shown = NO;
  _activeInteraction = nil;
  _restoreLongPress = NO;
  [self applyMenu];
  [self emitOpenChange:NO];
}

#pragma mark - Commands


- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window != nil && _contextInteraction != nil) [self observeMenuCommit];
  if (!_presentPending || self.window == nil) return;
  _presentPending = NO;
  // The next turn of the run loop: the page that just entered the window has laid out its trigger.
  __weak AstryxSystemMenuSurfaceView *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    [weakSelf presentMenu];
  });
}

- (void)presentMenu
{
  os_log_debug(AstryxSystemMenuLog(), "presentMenu requested (shown %d, in window %d, press %d)", _shown, self.window != nil, _isPress);
  if (_shown) return;
  if (self.window == nil || _button.window == nil) {
    // UITargetedPreview requires a view in a window (an assertion, and the app ends; M2: a deep link with the menu
    // open crashed on launch). Present once the view enters a window; if it never does, JS draws its own menu.
    _presentPending = YES;
    __weak AstryxSystemMenuSurfaceView *weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(AstryxMenuWindowTimeout * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      AstryxSystemMenuSurfaceView *strongSelf = weakSelf;
      if (strongSelf == nil || !strongSelf->_presentPending) return;
      strongSelf->_presentPending = NO;
      [strongSelf emitUnavailable:@"not-shown"];
    });
    return;
  }
  UIMenu *menu = [self currentMenu];
  if (_disabled || menu == nil) {
    [self emitUnavailable:@"disabled"];
    return;
  }
  if (@available(iOS 17.4, *)) {
    if (!_isPress) {
      // UIContextMenuInteraction has no public way to open from code: for this one presentation the button carries
      // the menu as its primary action (anchored at the area, without the lifted preview).
      _restoreLongPress = YES;
      _buttonHasPlaceholder = NO;
      _button.menu = menu;
    } else {
      // A tap trigger may still carry the placeholder: performPrimaryAction never goes through the hit test, so the
      // real menu goes in here first.
      [self prepareButtonMenu];
    }
    _presentRequested = YES;
    [_button performPrimaryAction];
    __weak AstryxSystemMenuSurfaceView *weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(AstryxMenuPresentTimeout * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      [weakSelf checkPresented];
    });
  } else {
    [self emitUnavailable:@"os"];
  }
}

- (void)checkPresented
{
  if (!_presentRequested || _shown) return;
  _presentRequested = NO;
  if (_restoreLongPress) {
    _restoreLongPress = NO;
    [self applyMenu];
  }
  [self emitUnavailable:@"not-shown"];
}

- (void)dismissMenu
{
  if (_shown) [_activeInteraction dismissMenu];
}

#pragma mark - Events

- (void)emitAction:(NSString *)identifier
{
  [self.eventSink onMenuSelect:identifier];
}

- (void)emitOpenChange:(BOOL)isOpen
{
  os_log_debug(AstryxSystemMenuLog(), "menu %{public}s", isOpen ? "shown" : "ended");
  [self.eventSink onMenuOpenChange:isOpen];
}

- (void)emitUnavailable:(NSString *)reason
{
  os_log_debug(AstryxSystemMenuLog(), "unavailable (%{public}@): the drawn menu opens instead", reason);
  [self.eventSink onMenuUnavailable:reason];
}

@end

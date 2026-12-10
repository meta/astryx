// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSegmentedControl: a UISegmentedControl for SegmentedControl's native presentation (iOS).
//
// - Segments: each segment is a title (read by its title), or — with `titleHidden` — its SF Symbol image named by
//   `axLabel` (UIKit draws a title or an image in a segment, not both: an icon beside a visible title is left out).
//   `enabled` per segment. The control is this view's contentView (a leaf).
//   The segments are rebuilt only when their content changes (a selection or appearance change keeps them).
// - Selection: `selectedIndex` (-1 none) is applied as given; a tap shows the new segment at once (UIKit) and reports
//   `onNativeChange` with its index. The JavaScript side owns the value: it sends the new index back, or — when its value
//   did not follow, so the props did not change — the `restoreSelectedIndex` command with the index it holds.
// - Layout: `hug` apportions segment widths by content; `fill` makes them equal.
// - Size and text: the title face is the system font at 13 pt (`sm`, `md`) or 15 pt (`lg`), regular, semibold when
//   selected, scaled with Dynamic Type through UIFontMetrics (footnote / subheadline): UISegmentedControl's own 13 pt
//   stays fixed otherwise. The height is 28 / 32 / 40 pt at the default size, scaled the same way. The library draws
//   its own segments at large text and whenever the fitting width exceeds its room, so a title is never truncated.
// - Appearance: the mode (`appearance.colorScheme`) sets overrideUserInterfaceStyle; the selected segment keeps UIKit's
//   fill and title colours unless `selectedTint` / `selectedForeground` paint them. No haptic of the package's own: UIKit's
//   feel (a tap plays none; the slide between segments plays its own selection ticks).
// - Accessibility: UIKit's segment elements (button, Selected), each named by its title or `axLabel`; the control
//   carries `axGroupLabel`. The host view itself is not an element. Disabled: UIKit's dimmed state.
// - Size report: the fitting size (sizeThatFits, then the size's height) goes through onIntrinsicSize whenever the
//   content or the text size changes; the JS wrapper sizes the view with it.
#import "AstryxSegmentedControl.h"

#import "AstryxSegmentedControlView.h"

#import <React/RCTConversions.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

// The Fabric half: the UIKit work lives in AstryxSegmentedControlView (no React Native types), this view's contentView.
// Each update writes the props that changed since the last update through the generated AstryxSegmentedControlHost,
// then calls didUpdateProps once; colours go through the view's UIColor setters (React Native's colours may be dynamic).
// Events come back through AstryxSegmentedControlEvents and go out through the emitter; restoreSelectedIndex calls the
// view.

@interface AstryxSegmentedControl () <RCTAstryxSegmentedControlViewProtocol, AstryxSegmentedControlEvents>
@end

// Codegen's enums and the seam's both list the spec's cases in order from 0: a case converts by value.
static_assert((int)AstryxSegmentedControlLayout::Fill == AstryxSegmentedControlSeamLayoutFill, "layout cases");
static_assert((int)AstryxSegmentedControlSize::Lg == AstryxSegmentedControlSeamSizeLg, "size cases");

static bool AstryxSegmentsEqual(const std::vector<AstryxSegmentedControlSegmentsStruct> &a, const std::vector<AstryxSegmentedControlSegmentsStruct> &b)
{
  if (a.size() != b.size()) return false;
  for (size_t i = 0; i < a.size(); i++) {
    if (a[i].title != b[i].title || a[i].titleHidden != b[i].titleHidden || a[i].systemImage != b[i].systemImage ||
        a[i].enabled != b[i].enabled || a[i].axLabel != b[i].axLabel) {
      return false;
    }
  }
  return true;
}

@implementation AstryxSegmentedControl {
  AstryxSegmentedControlView *_host;
  // The props last written to the view (null: none yet), diffed against each update.
  std::shared_ptr<const AstryxSegmentedControlProps> _written;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxSegmentedControlComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxSegmentedControlProps>();
    _props = defaultProps;
    _host = [[AstryxSegmentedControlView alloc] initWithFrame:self.bounds];
    // A leaf: the control's view is the content view (the library renders no children into this view).
    self.contentView = _host;
    self.isAccessibilityElement = NO;
  }
  return self;
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxSegmentedControlHandleCommand(self, commandName, args);
}

- (void)restoreSelectedIndex:(NSInteger)index
{
  [_host restoreSelectedIndex:(int32_t)index];
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  [super updateProps:props oldProps:oldProps];
  static const AstryxSegmentedControlProps defaults{};
  const auto nextShared = std::static_pointer_cast<const AstryxSegmentedControlProps>(props);
  const AstryxSegmentedControlProps &next = *nextShared;
  const AstryxSegmentedControlProps &was = _written ? *_written : defaults;
  AstryxSegmentedControlView *view = _host;
  if (!_written || !AstryxSegmentsEqual(was.segments, next.segments)) {
    NSMutableArray<AstryxSegmentedControlSeamSegment *> *segments = [NSMutableArray arrayWithCapacity:next.segments.size()];
    for (const auto &segment : next.segments) {
      [segments addObject:[[AstryxSegmentedControlSeamSegment alloc] initWithTitle:RCTNSStringFromString(segment.title)
                                                                       titleHidden:segment.titleHidden
                                                                       systemImage:RCTNSStringFromString(segment.systemImage)
                                                                           enabled:segment.enabled
                                                                           axLabel:RCTNSStringFromString(segment.axLabel)]];
    }
    view.segments = segments;
  }
  if (was.selectedIndex != next.selectedIndex) view.selectedIndex = next.selectedIndex;
  if (was.layout != next.layout) view.layout = (AstryxSegmentedControlSeamLayout)next.layout;
  if (was.size != next.size) view.size = (AstryxSegmentedControlSeamSize)next.size;
  if (was.enabled != next.enabled) view.enabledProp = next.enabled;
  if (was.appearance.colorScheme != next.appearance.colorScheme) {
    view.appearance = [[AstryxSegmentedControlSeamAppearance alloc] initWithColorScheme:RCTNSStringFromString(next.appearance.colorScheme)];
  }
  if (was.selectedTint != next.selectedTint) view.selectedTintUIColor = RCTUIColorFromSharedColor(next.selectedTint);
  if (was.selectedForeground != next.selectedForeground) view.selectedForegroundUIColor = RCTUIColorFromSharedColor(next.selectedForeground);
  if (was.axGroupLabel != next.axGroupLabel) view.axGroupLabel = RCTNSStringFromString(next.axGroupLabel);
  [view didUpdateProps];
  // The mode the view chose holds for this whole component view, as it always has.
  self.overrideUserInterfaceStyle = view.overrideUserInterfaceStyle;
  _written = nextShared;
}

#pragma mark AstryxSegmentedControlEvents

- (void)onNativeChange:(int32_t)index
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxSegmentedControlEventEmitter>(_eventEmitter)
      ->onNativeChange(AstryxSegmentedControlEventEmitter::OnNativeChange{.index = (int)index});
}

- (void)onIntrinsicSize:(double)width height:(double)height
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxSegmentedControlEventEmitter>(_eventEmitter)
      ->onIntrinsicSize(AstryxSegmentedControlEventEmitter::OnIntrinsicSize{.width = (Float)width, .height = (Float)height});
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  // The first props arrive before the emitter; report the size once it can be sent.
  _host.eventSink = self;
  [_host resendIntrinsicSize];
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [_host prepareForReuse];
}

@end

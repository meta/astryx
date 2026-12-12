// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSafeAreaProviderView: a plain container that reports its own safe area (design note §6) — UIKit's
// `safeAreaInsets` for this view (the part of its frame the status bar, the Dynamic Island or notch, the home indicator
// and any bars of an enclosing controller cover) and its frame in its window. It reports once it has a size and then on
// every change bigger than a pixel, from `safeAreaInsetsDidChange` (rotation, bars, a sheet's detent) and layout (its
// frame moved), to two places:
// - JavaScript: `onInsetsChange` (SafeAreaProvider's context);
// - native: AstryxSafeAreaProviderDidChangeNotification, which the AstryxSafeAreaViews under it read to update their
//   shadow nodes synchronously.
// It is not root-kind and carries no shadow-node state: its numbers never change its own layout (the safe-area view's
// shadow node is where they lay out). Never recycled: a reused provider would start from another subtree's numbers.
#import "AstryxSafeAreaProviderView.h"
#import "AstryxSafeArea.h"

#import <React/RCTUtils.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

NSNotificationName const AstryxSafeAreaProviderDidChangeNotification = @"AstryxSafeAreaProviderDidChangeNotification";

/** Whether two inset sets differ by more than `threshold` on any edge. */
static BOOL AstryxInsetsDiffer(UIEdgeInsets a, UIEdgeInsets b, CGFloat threshold)
{
  return fabs(a.top - b.top) > threshold || fabs(a.left - b.left) > threshold || fabs(a.bottom - b.bottom) > threshold ||
      fabs(a.right - b.right) > threshold;
}

static BOOL AstryxRectsDiffer(CGRect a, CGRect b, CGFloat threshold)
{
  return fabs(a.origin.x - b.origin.x) > threshold || fabs(a.origin.y - b.origin.y) > threshold ||
      fabs(a.size.width - b.size.width) > threshold || fabs(a.size.height - b.size.height) > threshold;
}

@interface AstryxSafeAreaProviderView () <RCTAstryxSafeAreaProviderViewProtocol>
@end

@implementation AstryxSafeAreaProviderView {
  BOOL _hasReported;
  UIEdgeInsets _reportedInsets;
  CGRect _reportedFrame;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxSafeAreaProviderComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxSafeAreaProviderProps>();
    _props = defaultProps;
  }
  return self;
}

- (UIEdgeInsets)currentInsets
{
  return _hasReported ? _reportedInsets : self.safeAreaInsets;
}

- (void)safeAreaInsetsDidChange
{
  [super safeAreaInsetsDidChange];
  [self reportIfChanged];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self reportIfChanged];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self reportIfChanged];
}

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  BOOL first = _eventEmitter == nullptr;
  [super updateEventEmitter:eventEmitter];
  // The first emitter may arrive after the first measurement: send what JavaScript has not seen yet.
  if (first && _hasReported) [self emitInsets:_reportedInsets frame:_reportedFrame];
}

- (void)reportIfChanged
{
  // Off-window (a covered screen, a closed sheet) UIKit reports zero insets: keep the last real numbers.
  if (self.window == nil) return;
  // Before React Native gives the view its size there is nothing true to say.
  if (CGSizeEqualToSize(self.bounds.size, CGSizeZero)) return;
  // Keep the module's live window metrics current (the next provider to mount starts from them).
  AstryxSafeAreaRecordWindow(self.window);
  UIEdgeInsets insets = self.safeAreaInsets;
  CGRect frame = [self convertRect:self.bounds toView:nil];
  // One pixel of this view's own display (the trait, not the main screen's: a window can sit on another display).
  CGFloat threshold = 1.0 / MAX(1, self.traitCollection.displayScale);
  if (_hasReported && !AstryxInsetsDiffer(insets, _reportedInsets, threshold) && !AstryxRectsDiffer(frame, _reportedFrame, threshold)) return;
  BOOL insetsChanged = !_hasReported || AstryxInsetsDiffer(insets, _reportedInsets, threshold);
  _hasReported = YES;
  _reportedInsets = insets;
  _reportedFrame = frame;
  if (insetsChanged) [NSNotificationCenter.defaultCenter postNotificationName:AstryxSafeAreaProviderDidChangeNotification object:self];
  [self emitInsets:insets frame:frame];
}

- (void)emitInsets:(UIEdgeInsets)insets frame:(CGRect)frame
{
  if (_eventEmitter == nullptr) return;
  AstryxSafeAreaProviderEventEmitter::OnInsetsChange event{};
  event.insets.top = insets.top;
  event.insets.right = insets.right;
  event.insets.bottom = insets.bottom;
  event.insets.left = insets.left;
  event.frame.x = frame.origin.x;
  event.frame.y = frame.origin.y;
  event.frame.width = frame.size.width;
  event.frame.height = frame.size.height;
  std::static_pointer_cast<const AstryxSafeAreaProviderEventEmitter>(_eventEmitter)->onInsetsChange(event);
}

@end

// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSystemMenu: the Fabric component of the system menu host of an Astryx menu (DropdownMenu, MoreMenu, ContextMenu,
// the iOS Selector). The UIKit work lives in AstryxSystemMenuSurfaceView (no React Native types: the menu button, the
// lazily built UIMenu, the context-menu interaction, the custom preview card, presentMenu / dismissMenu), which fills
// this view; its React children mount into the surface's menu button. This view supplies what React Native knows: the
// custom-preview root (the direct child View whose nativeID is AstryxSystemMenuPreviewNativeID,
// src/menu/NativeSystemMenu.tsx), the Component Inspector's touch shield (AstryxTouchShieldView) and the cancel of React
// Native's touch in the surface; it runs the commands on the surface and turns its events into the component's.
#import "AstryxSystemMenu.h"
#import "AstryxSystemMenuSurfaceView.h"
#import "AstryxTouchShieldView.h"

#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

/** The nativeID of the View JS lays the custom preview out in (revision 2; src/menu/NativeSystemMenu.tsx). */
static NSString *const AstryxSystemMenuPreviewNativeID = @"astryxSystemMenuPreview";

@interface AstryxSystemMenu () <RCTAstryxSystemMenuViewProtocol, AstryxSystemMenuEvents>
@end

@implementation AstryxSystemMenu {
  AstryxSystemMenuSurfaceView *_surface;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxSystemMenuComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  // Children are mounted inside the surface's button; a recycled view would carry a stale menu and button state.
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxSystemMenuProps>();
    _props = defaultProps;
    _surface = [[AstryxSystemMenuSurfaceView alloc] initWithFrame:self.bounds];
    _surface.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _surface.eventSink = self;
    _surface.previewRootMatcher = ^BOOL(UIView *view) {
      return [view isKindOfClass:RCTViewComponentView.class] && [((RCTViewComponentView *)view).nativeId isEqualToString:AstryxSystemMenuPreviewNativeID];
    };
    _surface.shieldCheck = ^BOOL(UIView *view) {
      return AstryxTouchShieldCovers(view);
    };
    __weak AstryxSystemMenu *weakSelf = self;
    _surface.cancelEngineTouches = ^{
      [weakSelf cancelReactTouches];
    };
    [self addSubview:_surface];
  }
  return self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  _surface.frame = self.bounds;
}

// Not recycled today (shouldBeRecycled is NO); keeps a preview root from staying in a UIKit preview controller.
- (void)prepareForRecycle
{
  [_surface prepareForReuse];
  [super prepareForRecycle];
}

#pragma mark - Children live in the surface's button

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface.childHost insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index
{
  [_surface childWillUnmount:childComponentView];
  [childComponentView removeFromSuperview];
}

#pragma mark - Props

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxSystemMenuProps>(props);
  AstryxSystemMenuSurfaceView *surface = _surface;
  surface.menu = [NSString stringWithUTF8String:next.menu.c_str()] ?: @"";
  surface.trigger = next.trigger == AstryxSystemMenuTrigger::Tap ? AstryxSystemMenuSeamTriggerTap : AstryxSystemMenuSeamTriggerLongPress;
  surface.menuDisabled = next.menuDisabled;
  surface.hasPreview = next.hasPreview;
  switch (next.colorScheme) {
    case AstryxSystemMenuColorScheme::Light:
      surface.colorScheme = AstryxSystemMenuSeamColorSchemeLight;
      break;
    case AstryxSystemMenuColorScheme::Dark:
      surface.colorScheme = AstryxSystemMenuSeamColorSchemeDark;
      break;
    default:
      surface.colorScheme = AstryxSystemMenuSeamColorSchemeSystem;
      break;
  }
  [surface didUpdateProps];
  [super updateProps:props oldProps:oldProps];
}

#pragma mark - Commands

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxSystemMenuHandleCommand(self, commandName, args);
}

- (void)presentMenu
{
  [_surface presentMenu];
}

- (void)dismissMenu
{
  [_surface dismissMenu];
}

#pragma mark - React Native's touch

/**
 * Cancels React Native's touch in this view's surface (the release under an opened context menu presses nothing): its
 * touch handler's recognizer is turned off and on, which cancels the touches it tracks.
 */
- (void)cancelReactTouches
{
  Class handler = NSClassFromString(@"RCTSurfaceTouchHandler");
  if (handler == Nil) return;
  for (UIView *view = self; view != nil; view = view.superview) {
    for (UIGestureRecognizer *recognizer in view.gestureRecognizers) {
      if ([recognizer isKindOfClass:handler] && recognizer.enabled) {
        recognizer.enabled = NO;
        recognizer.enabled = YES;
        return;
      }
    }
  }
}

#pragma mark - Events (AstryxSystemMenuEvents)

- (void)onMenuSelect:(NSString *)idValue
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxSystemMenuEventEmitter>(_eventEmitter)->onMenuSelect({.id = std::string(idValue.UTF8String)});
}

- (void)onMenuOpenChange:(BOOL)isOpen
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxSystemMenuEventEmitter>(_eventEmitter)->onMenuOpenChange({.isOpen = (bool)isOpen});
}

- (void)onMenuUnavailable:(NSString *)reason
{
  if (!_eventEmitter) return;
  std::static_pointer_cast<const AstryxSystemMenuEventEmitter>(_eventEmitter)->onMenuUnavailable({.reason = std::string(reason.UTF8String)});
}

@end

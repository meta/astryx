// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxVideoView (stage 2): renders an AstryxAudio player (opened with `video`) in an AVPlayerLayer
// and offers picture in picture for it. Lab code: not a support claim. Spec:
// src/specs/AstryxVideoViewNativeComponent.ts.
//
// - The view owns no player: `playerId` names one in the audio module's registry (AstryxAudioRegistry.h); the view
//   re-reads it whenever a player opens or closes, so a second view (the library's fullscreen) shows the same player
//   and the first goes black until it is shown again (one AVPlayerLayer draws a player's picture at a time on iOS 17+).
// - Picture in picture: AVPictureInPictureController over this view's layer when `allowsPictureInPicture` and the
//   device supports it; `startsPictureInPictureAutomatically` sets canStartPictureInPictureAutomaticallyFromInline
//   (iOS 14.2+). While it shows the player the audio module does not pause it when the app leaves. Needs the playback
//   audio session (the module's) and the host's UIBackgroundModes `audio` (the "Audio, AirPlay, and Picture in Picture"
//   mode).
// - `controls: system`: an AVPlayerViewController (the system's controls and its own picture-in-picture button) in
//   place of the bare layer, joined to the nearest view controller.
// - Events: onPictureInPictureChange {supported, active, possible}; onVideoSize once the picture's natural size is known.
// - Background: AVFoundation pauses a player whose picture is on screen when the app leaves, so outside picture in
//   picture the view lets go of the player on entering the background (a player opened with `background` keeps playing
//   its sound) and takes it back on returning. `isFullscreen` / onFullscreenRequest are Android's: AVPlayerViewController
//   presents its own fullscreen.
#import "AstryxVideoView.h"
#import <AstryxPlatform/AstryxCapabilityGate.h>
#import <AstryxPlatform/AstryxPlatformRegistry.h>

#import "AstryxAudioRegistry.h"
#import "AstryxVideoViewHost.h"

#import <AVFoundation/AVFoundation.h>
#import <AVKit/AVKit.h>
#import <os/log.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

/** The Preview project namespace this view belongs to (the Preview package's resolver in core's registry), or nil. */
static NSString *_Nullable AstryxProjectNamespaceOfView(UIView *view)
{
  AstryxNamespaceForView resolve = AstryxPlatformRegistry.shared.namespaceForView;
  return resolve != nil ? resolve(view) : nil;
}


using namespace facebook::react;

static void *const kAstryxVideoKVO = (void *)&kAstryxVideoKVO;

static os_log_t AstryxVideoLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "video");
  });
  return log;
}

/** React Native's events behind the seam's AstryxVideoViewEvents (the view's default event sink). */
@interface AstryxVideoViewFabricEvents : NSObject <AstryxVideoViewEvents>
@property (nonatomic) std::shared_ptr<const AstryxVideoViewEventEmitter> emitter;
@end

@implementation AstryxVideoViewFabricEvents
- (void)onPictureInPictureChange:(BOOL)supported active:(BOOL)active possible:(BOOL)possible
{
  if (_emitter) _emitter->onPictureInPictureChange({.supported = (bool)supported, .active = (bool)active, .possible = (bool)possible});
}
- (void)onFullscreenRequest:(BOOL)isFullscreen
{
  if (_emitter) _emitter->onFullscreenRequest({.isFullscreen = (bool)isFullscreen});
}
- (void)onVideoSize:(double)width height:(double)height
{
  if (_emitter) _emitter->onVideoSize({.width = width, .height = height});
}
@end

@interface AstryxVideoView () <RCTAstryxVideoViewViewProtocol, AstryxVideoViewHost, AVPictureInPictureControllerDelegate, AVPlayerViewControllerDelegate>
@end

@implementation AstryxVideoView {
  AstryxVideoViewFabricEvents *_fabricEvents;
  AVPlayerLayer *_playerLayer;
  BOOL _reportedBlocked;
  AVPictureInPictureController *_pip;
  // The seam's props as set (AstryxVideoViewHost); didUpdateProps applies them.
  NSString *_playerId;
  AstryxVideoViewSeamResizeMode _resizeMode;
  AstryxVideoViewSeamControls _controls;
  BOOL _allowsPictureInPicture;
  BOOL _startsAutomatically;
  BOOL _linear;
  BOOL _isFullscreen;
  // In the background outside picture in picture: no surface holds the player (see the header).
  BOOL _backgrounded;
  BOOL _pipActive;
  CGSize _sentSize;
  // `controls: system`: the system player view controller (its controls and picture-in-picture button) instead of the
  // bare layer.
  AVPlayerViewController *_systemPlayer;
  // The player whose item's presentationSize is observed (the bare layer's or the system player's).
  AVPlayer *_sizedPlayer;
}

@synthesize playerId = _playerId;
@synthesize resizeMode = _resizeMode;
@synthesize controls = _controls;
@synthesize allowsPictureInPicture = _allowsPictureInPicture;
@synthesize startsPictureInPictureAutomatically = _startsAutomatically;
@synthesize requiresLinearPlayback = _linear;
@synthesize isFullscreen = _isFullscreen;
@synthesize eventSink = _eventSink;

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxVideoViewComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxVideoViewProps>();
    _props = defaultProps;
    _playerId = @"";
    _allowsPictureInPicture = YES;
    _fabricEvents = [AstryxVideoViewFabricEvents new];
    _eventSink = _fabricEvents;
    _playerLayer = [AVPlayerLayer new];
    _playerLayer.videoGravity = AVLayerVideoGravityResizeAspect;
    [self.layer addSublayer:_playerLayer];
    [_playerLayer addObserver:self forKeyPath:@"videoRect" options:NSKeyValueObservingOptionNew context:kAstryxVideoKVO];
    self.clipsToBounds = YES;
    self.backgroundColor = UIColor.blackColor;
    [NSNotificationCenter.defaultCenter addObserver:self
                                           selector:@selector(playersDidChange:)
                                               name:AstryxAudioPlayersDidChangeNotification
                                             object:nil];
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(appDidEnterBackground:) name:UIApplicationDidEnterBackgroundNotification object:nil];
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(appWillEnterForeground:) name:UIApplicationWillEnterForegroundNotification object:nil];
  }
  return self;
}

- (void)dealloc
{
  [self observeSizeOf:nil];
  [self detachSystemPlayer];
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [_playerLayer removeObserver:self forKeyPath:@"videoRect" context:kAstryxVideoKVO];
  [self tearDownPictureInPicture];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  _playerLayer.frame = self.bounds;
  [CATransaction commit];
  _systemPlayer.view.frame = self.bounds;
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self parentSystemPlayer];
  // Once mounted, report what may have been computed before the event emitter existed: the size of a player that has
  // already loaded (the fullscreen view) and whether picture in picture is supported at all (the first attach runs from
  // updateProps; without a picture-in-picture controller nothing re-reports it, so a device without it kept showing
  // the library's picture-in-picture button).
  if (self.window != nil) {
    [self emitVideoSize];
    [self emitPictureInPicture];
  }
}

/** The system player's controller joins the nearest view controller (UIKit's containment), once in a window. */
- (void)parentSystemPlayer
{
  if (_systemPlayer == nil || _systemPlayer.parentViewController != nil || self.window == nil) return;
  UIResponder *responder = self.nextResponder;
  while (responder != nil && ![responder isKindOfClass:[UIViewController class]]) responder = responder.nextResponder;
  UIViewController *parent = (UIViewController *)responder;
  if (parent == nil) return;
  [parent addChildViewController:_systemPlayer];
  [_systemPlayer didMoveToParentViewController:parent];
}

#pragma mark - Props and commands

- (void)updateEventEmitter:(const EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  _fabricEvents.emitter = std::static_pointer_cast<const AstryxVideoViewEventEmitter>(eventEmitter);
}

/** React Native's props through the seam: every prop is written to AstryxVideoViewHost, then applied once. */
- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxVideoViewProps>(props);
  id<AstryxVideoViewHost> host = self;
  host.playerId = [NSString stringWithUTF8String:next.playerId.c_str()] ?: @"";
  host.resizeMode = next.resizeMode == AstryxVideoViewResizeMode::Cover ? AstryxVideoViewSeamResizeModeCover : AstryxVideoViewSeamResizeModeContain;
  host.controls = next.controls == AstryxVideoViewControls::System ? AstryxVideoViewSeamControlsSystem : AstryxVideoViewSeamControlsNone;
  host.allowsPictureInPicture = next.allowsPictureInPicture;
  host.startsPictureInPictureAutomatically = next.startsPictureInPictureAutomatically;
  host.requiresLinearPlayback = next.requiresLinearPlayback;
  host.isFullscreen = next.isFullscreen;
  [super updateProps:props oldProps:oldProps];
  [self didUpdateProps];
}

- (void)didUpdateProps
{
  if (_playerId == nil) _playerId = @"";
  _playerLayer.videoGravity = _resizeMode == AstryxVideoViewSeamResizeModeCover ? AVLayerVideoGravityResizeAspectFill : AVLayerVideoGravityResizeAspect;
  [self attach];
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxVideoViewHandleCommand(self, commandName, args);
}

- (void)startPictureInPicture
{
  if (_pip != nil && _pip.isPictureInPicturePossible) [_pip startPictureInPicture];
}

- (void)stopPictureInPicture
{
  if (_pip.isPictureInPictureActive) [_pip stopPictureInPicture];
}

#pragma mark - Player

- (void)playersDidChange:(NSNotification *)notification
{
  if ([notification.object isEqual:_playerId]) [self attach];
}

- (void)appDidEnterBackground:(NSNotification *)notification
{
  if (_pipActive || _pip.isPictureInPictureActive) return;
  _backgrounded = YES;
  _playerLayer.player = nil;
  _systemPlayer.player = nil;
}

- (void)appWillEnterForeground:(NSNotification *)notification
{
  if (!_backgrounded) return;
  _backgrounded = NO;
  [self attach];
}

- (void)attach
{
  if (_backgrounded) return;
  // Only a player this view's own runtime opened (the registry keys players by runtime namespace): a Preview project's
  // view naming the app's player id attaches nothing, and the app's view never shows a project's player.
  NSString *projectNamespace = AstryxProjectNamespaceOfView(self);
  AVPlayer *player = AstryxAudioPlayerForIdInNamespace(_playerId, projectNamespace ?: @"app");
  // W2b: under the app's `media: 'block'` a Preview project's video view shows nothing (reported once per view).
  if (projectNamespace != nil && !AstryxCapabilityAllowedWithoutAsking(@"media", projectNamespace)) {
    if (!_reportedBlocked) _reportedBlocked = AstryxCapabilityBlocked(@"media", projectNamespace);
    player = nil;
  }
  [self observeSizeOf:player];
  if (_controls == AstryxVideoViewSeamControlsSystem) {
    [self attachSystemPlayer:player];
    return;
  }
  [self detachSystemPlayer];
  if (_playerLayer.player != player) {
    _playerLayer.player = player;
    _sentSize = CGSizeZero;
  }
  BOOL wantsPip = player != nil && _allowsPictureInPicture && [AVPictureInPictureController isPictureInPictureSupported];
  if (!wantsPip) {
    [self tearDownPictureInPicture];
  } else if (_pip == nil) {
    _pip = [[AVPictureInPictureController alloc] initWithPlayerLayer:_playerLayer];
    _pip.delegate = self;
    [_pip addObserver:self forKeyPath:@"pictureInPicturePossible" options:NSKeyValueObservingOptionNew context:kAstryxVideoKVO];
  }
  if (_pip != nil) {
    if (@available(iOS 14.2, *)) {
      _pip.canStartPictureInPictureAutomaticallyFromInline = _startsAutomatically;
    }
  }
  [self emitPictureInPicture];
}

- (void)attachSystemPlayer:(nullable AVPlayer *)player
{
  // One picture at a time: the bare layer lets go of the player and its picture-in-picture controller goes.
  _playerLayer.player = nil;
  [self tearDownPictureInPicture];
  if (_systemPlayer == nil) {
    _systemPlayer = [AVPlayerViewController new];
    _systemPlayer.delegate = self;
    _systemPlayer.view.backgroundColor = UIColor.blackColor;
    _systemPlayer.view.frame = self.bounds;
    [self addSubview:_systemPlayer.view];
    [self parentSystemPlayer];
  }
  if (_systemPlayer.player != player) {
    _systemPlayer.player = player;
    _sentSize = CGSizeZero;
  }
  _systemPlayer.videoGravity = _playerLayer.videoGravity;
  _systemPlayer.allowsPictureInPicturePlayback = _allowsPictureInPicture;
  _systemPlayer.requiresLinearPlayback = _linear;
  if (@available(iOS 14.2, *)) {
    _systemPlayer.canStartPictureInPictureAutomaticallyFromInline = _startsAutomatically;
  }
  [self emitPictureInPicture];
}

- (void)detachSystemPlayer
{
  if (_systemPlayer == nil) return;
  _systemPlayer.player = nil;
  [_systemPlayer willMoveToParentViewController:nil];
  [_systemPlayer.view removeFromSuperview];
  [_systemPlayer removeFromParentViewController];
  _systemPlayer = nil;
}

- (void)playerViewControllerWillStartPictureInPicture:(AVPlayerViewController *)playerViewController
{
  _pipActive = YES;
}

- (void)playerViewControllerDidStartPictureInPicture:(AVPlayerViewController *)playerViewController
{
  _pipActive = YES;
  AstryxAudioSetPictureInPicture(_playerId, YES);
  [self emitPictureInPicture];
}

- (void)playerViewControllerDidStopPictureInPicture:(AVPlayerViewController *)playerViewController
{
  _pipActive = NO;
  AstryxAudioSetPictureInPicture(_playerId, NO);
  [self emitPictureInPicture];
}

- (void)playerViewController:(AVPlayerViewController *)playerViewController
    restoreUserInterfaceForPictureInPictureStopWithCompletionHandler:(void (^)(BOOL))completionHandler
{
  completionHandler(YES);
}

- (void)tearDownPictureInPicture
{
  if (_pip == nil) return;
  [_pip removeObserver:self forKeyPath:@"pictureInPicturePossible" context:kAstryxVideoKVO];
  _pip.delegate = nil;
  if (_pipActive) AstryxAudioSetPictureInPicture(_playerId, NO);
  _pip = nil;
  _pipActive = NO;
}

- (void)observeValueForKeyPath:(NSString *)keyPath ofObject:(id)object change:(NSDictionary *)change context:(void *)context
{
  if (context != kAstryxVideoKVO) {
    [super observeValueForKeyPath:keyPath ofObject:object change:change context:context];
    return;
  }
  dispatch_async(dispatch_get_main_queue(), ^{
    if ([keyPath isEqualToString:@"videoRect"] || [keyPath isEqualToString:@"currentItem.presentationSize"]) {
      [self emitVideoSize];
    } else {
      [self emitPictureInPicture];
    }
  });
}

#pragma mark - Picture in picture

- (void)pictureInPictureControllerWillStartPictureInPicture:(AVPictureInPictureController *)controller
{
  _pipActive = YES;
}

- (void)pictureInPictureControllerDidStartPictureInPicture:(AVPictureInPictureController *)controller
{
  _pipActive = YES;
  AstryxAudioSetPictureInPicture(_playerId, YES);
  [self emitPictureInPicture];
}

- (void)pictureInPictureControllerDidStopPictureInPicture:(AVPictureInPictureController *)controller
{
  _pipActive = NO;
  AstryxAudioSetPictureInPicture(_playerId, NO);
  [self emitPictureInPicture];
}

- (void)pictureInPictureController:(AVPictureInPictureController *)controller failedToStartPictureInPictureWithError:(NSError *)error
{
  _pipActive = NO;
  [self emitPictureInPicture];
}

- (void)pictureInPictureController:(AVPictureInPictureController *)controller
    restoreUserInterfaceForPictureInPictureStopWithCompletionHandler:(void (^)(BOOL))completionHandler
{
  // The view is still in the app's tree: the picture returns to it.
  completionHandler(YES);
}

#pragma mark - Events

- (void)emitPictureInPicture
{
  os_log_debug(AstryxVideoLog(), "pip %{public}@: supported %d, controller %d, possible %d, active %d", _playerId, [AVPictureInPictureController isPictureInPictureSupported], _pip != nil, _pip.isPictureInPicturePossible, _pipActive);
  // The system controls carry their own picture-in-picture button; the view's command then does nothing (possible: NO).
  [_eventSink onPictureInPictureChange:_allowsPictureInPicture && [AVPictureInPictureController isPictureInPictureSupported]
                                active:_pipActive
                              possible:_pip != nil && _pip.isPictureInPicturePossible];
}

/**
 * Observes `player`'s current item's presentationSize (the natural size once the item has loaded), whichever surface
 * shows it: the bare layer's videoRect alone never changes under `controls: system`, where the layer has no player.
 */
- (void)observeSizeOf:(nullable AVPlayer *)player
{
  if (_sizedPlayer == player) return;
  if (_sizedPlayer != nil) [_sizedPlayer removeObserver:self forKeyPath:@"currentItem.presentationSize" context:kAstryxVideoKVO];
  _sizedPlayer = player;
  _sentSize = CGSizeZero;
  if (player != nil) {
    [player addObserver:self forKeyPath:@"currentItem.presentationSize" options:NSKeyValueObservingOptionInitial | NSKeyValueObservingOptionNew context:kAstryxVideoKVO];
  }
}

- (void)emitVideoSize
{
  CGSize size = _sizedPlayer.currentItem.presentationSize;
  // React Native's sink holds events until the view is mounted (didMoveToWindow re-sends); another engine's delivers now.
  BOOL delivers = _eventSink != nil && (_eventSink != _fabricEvents || _fabricEvents.emitter != nullptr);
  if (!delivers || size.width <= 0 || size.height <= 0 || CGSizeEqualToSize(size, _sentSize)) return;
  _sentSize = size;
  [_eventSink onVideoSize:size.width height:size.height];
}

@end

// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCameraView: a live camera preview, photo capture and code detection in a Fabric view (AVFoundation, Objective-C++, no Swift
// and no extra pod). Lab code, not a support claim: the code compiles for the simulator, which has no camera, so
// everything below the "unavailable" report is unmeasured until it runs on a device.
//
// - Session: one AVCaptureSession (preset Photo) on a private serial queue, one AVCaptureDeviceInput and one
//   AVCapturePhotoOutput; the preview is an AVCaptureVideoPreviewLayer (aspect fill) as the view's first sublayer.
//   React children, if any, draw above it.
// - Devices: `back` prefers the virtual triple camera, then the dual-wide (both include the ultra-wide), then the
//   dual, then the wide-angle camera; `front` is the front wide-angle camera. A change of `facing` swaps the input.
// - Zoom: `zoom` is the display zoom people see on the zoom buttons (1 = the main wide lens). On a virtual device that
//   includes the ultra-wide, device factor 1 is the ultra-wide, so display 1 is the first switch-over factor
//   (`virtualDeviceSwitchOverVideoZoomFactors`, 2 on current iPhones) and display 0.5 is device factor 1. `ready`
//   reports the display range (`minZoom`, `maxZoom`, the latter capped at 15× display as the system Camera does).
// - Flash: AVCapturePhotoSettings' `flashMode` per photo (when the output supports the mode). Torch: the device torch.
// - Focus: `focus(x, y)` converts the point through the preview layer (`captureDevicePointOfInterestForPoint:`) and sets
//   the focus and exposure points of interest with one-shot auto focus and auto exposure; subject-area monitoring
//   returns both to continuous when the scene changes.
// - Gestures (feature `gestures`): with `isPinchToZoomEnabled` a UIPinchGestureRecognizer on the view sets the display
//   zoom on the main thread from the zoom it began at (scale × start, clamped to the ready range), and `onZoomChange`
//   reports the settled zoom when the pinch ends; with `isTapToFocusEnabled` a tap focuses there as `focus` does and
//   `onTapToFocus` reports the point. Both recognize alongside React Native's touch handling (they cancel no touches)
//   and take only touches on the preview itself, never on React children drawn above it. The `zoom` prop is applied
//   only when it changes, so a re-render never undoes a pinch.
//   a11y-alternative: the `zoom` prop and the `focus` command do the same without a gesture (an app's zoom buttons, an
//   adjustable viewfinder whose increment/decrement steps the zoom and whose activate focuses).
// - Permission: when the view enters a window it looks for a camera first (no device: `unavailable`, and no prompt);
//   then `AVCaptureDevice authorizationStatusForMediaType:` — not determined asks once (the app's
//   NSCameraUsageDescription), denied or restricted reports `denied`.
//   In a Preview project the policy's `camera` consent comes first (W2b; README § Preview boundary): refused or blocked
//   reports `denied` with the view dark, and the host fires `onPreviewCapabilityDenied`.
// - Photo: `takePhoto(requestId)` captures a JPEG (HEVC is not asked for, so any viewer opens it), oriented for the
//   interface orientation (iOS 17's rotation coordinator, else the portrait video orientation), front photos mirrored as
//   the preview shows them (as Android saves them), written to
//   NSTemporaryDirectory() as astryx-camera-<uuid>.jpg; `onPhoto` reports the file URL and the displayed size (the
//   EXIF orientation applied). The files are temporary: the system may purge them, and nothing goes to the photo
//   library.
// - Codes: an AVCaptureMetadataOutput on the same session (added with the photo output, so turning detection on or
//   off never reconfigures the session). `codeTypes` sets its metadata object types (those the output offers);
//   `scanRegion` (view points) becomes its `rectOfInterest` through the preview layer. Detected objects are
//   transformed into the preview layer's coordinates (`transformedMetadataObjectForMetadataObject:`) and sent as
//   `onCodesScanned` at most every 100 ms; 300 ms after the last detection an empty list says the codes left.
// - Life cycle: the session runs while the view is in a window and `isActive` is true; leaving the window stops it.
//   Views are not recycled (a recycled view would carry a running session into another mount).
// - Seam: the view adopts AstryxCameraViewHost (platform/seam/README.md). React Native's glue writes only the changed
//   props through it, then calls didUpdateProps, where they apply as one step; events go to `eventSink` (React Native's
//   sink forwards them to the Fabric event emitter); React Native's command dispatch reaches the host's commands.
// - Video (feature `video`): `mode` `video` adds an AVCaptureMovieFileOutput to the same session (preset High; back to
//   Photo, without it, in `photo`), with the microphone's AVCaptureDeviceInput unless `isMuted` — added only when the
//   app declares NSMicrophoneUsageDescription, the microphone is authorized (the view never asks) and the view is the
//   app's own (a Preview project's runtime never records sound). `startRecording(requestId, maxDurationMs,
//   maxFileSizeBytes)` records to NSTemporaryDirectory() as astryx-camera-<uuid>.mov (H.264/HEVC as the output picks,
//   rotated like photos, front mirrored), limits from the arguments (0 = none); `onRecording` reports `started`, then
//   `finished` (the file, its duration, displayed size, whether it has sound, and what stopped it: `stop`, or the limit
//   AVFoundation reports as a successful finish) or `failed` (`not-ready`, `not-video-mode`, `already-recording`,
//   `microphone-required` when sound is wanted but cannot be recorded, `record-failed`). `stopRecording()` ends it.
//   `startRecordingWithOptions(requestId, maxDurationMs, maxFileSizeBytes, isMuted)` (feature `record-options`) takes the
//   mute choice with the command instead of the prop: sound wanted and the microphone usable but not yet in the session
//   (or the movie output still being added), the take waits for the session and starts then; muted with the microphone
//   in the session, its connection is off for that take. `stopRecording()` while a take waits drops it (it never starts)
//   and answers its request `failed` / `record-failed` at once. AstryxCameraRecordStartStep / StopStep hold these rules
//   (hosted XCTests drive them without a camera).
//   A mode or mute change while recording applies when the recording ends.
// Not built: Live Photos, depth/portrait effects, RAW, HDR control, pausing a recording, session interruption
// reporting (a phone call, another app taking the camera) and multi-camera.
#import "AstryxCameraView.h"
#import <AstryxPlatform/AstryxLogRedaction.h>

#import <AstryxPlatform/AstryxCapabilityGate.h>
#import <AstryxPlatform/AstryxPlatformRegistry.h>

#import <AVFoundation/AVFoundation.h>
#import <ImageIO/ImageIO.h>
#import <React/RCTConversions.h>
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

/** The system Camera's top display zoom on recent iPhones; the device may stop earlier. */
static const CGFloat AstryxCameraMaxDisplayZoom = 15.0;
/** Code events: at most one per interval; an empty list once no code has been seen for the lost delay. */
static const CFTimeInterval AstryxCameraCodeInterval = 0.1;
static const NSTimeInterval AstryxCameraCodeLostDelay = 0.3;

/** The Astryx code type names and their AVFoundation metadata object types. */
static NSDictionary<NSString *, AVMetadataObjectType> *AstryxCameraCodeTypes(void)
{
  static NSDictionary<NSString *, AVMetadataObjectType> *types;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSMutableDictionary *map = [@{
      @"qr" : AVMetadataObjectTypeQRCode,
      @"ean13" : AVMetadataObjectTypeEAN13Code,
      @"ean8" : AVMetadataObjectTypeEAN8Code,
      @"upce" : AVMetadataObjectTypeUPCECode,
      @"code128" : AVMetadataObjectTypeCode128Code,
      @"code39" : AVMetadataObjectTypeCode39Code,
      @"code93" : AVMetadataObjectTypeCode93Code,
      @"itf14" : AVMetadataObjectTypeITF14Code,
      @"pdf417" : AVMetadataObjectTypePDF417Code,
      @"aztec" : AVMetadataObjectTypeAztecCode,
      @"datamatrix" : AVMetadataObjectTypeDataMatrixCode,
    } mutableCopy];
    if (@available(iOS 15.4, *)) map[@"codabar"] = AVMetadataObjectTypeCodabarCode;
    types = [map copy];
  });
  return types;
}

typedef void (^AstryxCameraPhotoBlock)(NSString *_Nullable uri, CGFloat width, CGFloat height, NSString *_Nullable error);

#pragma mark - One capture's delegate

@interface AstryxCameraPhotoDelegate : NSObject <AVCapturePhotoCaptureDelegate>
@property (nonatomic, copy) AstryxCameraPhotoBlock completion;
@end

@implementation AstryxCameraPhotoDelegate

- (void)captureOutput:(AVCapturePhotoOutput *)output
    didFinishProcessingPhoto:(AVCapturePhoto *)photo
                       error:(nullable NSError *)error
{
  AstryxCameraPhotoBlock completion = self.completion;
  self.completion = nil;
  if (completion == nil) return;
  if (error != nil) {
    completion(nil, 0, 0, AstryxResultText(error.localizedDescription ?: @"capture failed"));
    return;
  }
  NSData *data = [photo fileDataRepresentation];
  if (data == nil) {
    completion(nil, 0, 0, @"no photo data");
    return;
  }
  NSString *name = [NSString stringWithFormat:@"astryx-camera-%@.jpg", [NSUUID UUID].UUIDString];
  NSURL *url = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:name]];
  NSError *writeError = nil;
  if (![data writeToURL:url options:NSDataWritingAtomic error:&writeError]) {
    completion(nil, 0, 0, AstryxResultText(writeError.localizedDescription ?: @"could not write the photo"));
    return;
  }
  CGFloat width = 0;
  CGFloat height = 0;
  CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)data, NULL);
  if (source != NULL) {
    NSDictionary *properties = (__bridge_transfer NSDictionary *)CGImageSourceCopyPropertiesAtIndex(source, 0, NULL);
    width = [properties[(NSString *)kCGImagePropertyPixelWidth] doubleValue];
    height = [properties[(NSString *)kCGImagePropertyPixelHeight] doubleValue];
    NSInteger orientation = [properties[(NSString *)kCGImagePropertyOrientation] integerValue];
    // EXIF orientations 5–8 are rotated a quarter turn: the displayed picture swaps width and height.
    if (orientation >= 5 && orientation <= 8) {
      CGFloat swap = width;
      width = height;
      height = swap;
    }
    CFRelease(source);
  }
  if (width <= 0 || height <= 0) {
    CMVideoDimensions dimensions = photo.resolvedSettings.photoDimensions;
    width = dimensions.width;
    height = dimensions.height;
  }
  completion(url.absoluteString, width, height, nil);
}

@end

#pragma mark - One recording's delegate

typedef void (^AstryxCameraRecordingStarted)(void);
typedef void (^AstryxCameraRecordingFinished)(NSURL *_Nullable url, NSString *stoppedBy, NSString *_Nullable error);

@interface AstryxCameraRecordingDelegate : NSObject <AVCaptureFileOutputRecordingDelegate>
@property (nonatomic) int32_t requestId;
@property (nonatomic) BOOL hasAudio;
@property (nonatomic, copy) AstryxCameraRecordingStarted started;
@property (nonatomic, copy) AstryxCameraRecordingFinished finished;
@end

@implementation AstryxCameraRecordingDelegate

- (void)captureOutput:(AVCaptureFileOutput *)output didStartRecordingToOutputFileAtURL:(NSURL *)fileURL fromConnections:(NSArray<AVCaptureConnection *> *)connections
{
  AstryxCameraRecordingStarted started = self.started;
  self.started = nil;
  if (started != nil) started();
}

- (void)captureOutput:(AVCaptureFileOutput *)output
    didFinishRecordingToOutputFileAtURL:(NSURL *)outputFileURL
                        fromConnections:(NSArray<AVCaptureConnection *> *)connections
                                  error:(nullable NSError *)error
{
  AstryxCameraRecordingFinished finished = self.finished;
  self.finished = nil;
  if (finished == nil) return;
  if (error == nil) {
    finished(outputFileURL, @"stop", nil);
    return;
  }
  // A limit reached is an error that still finished the file.
  BOOL succeeded = [error.userInfo[AVErrorRecordingSuccessfullyFinishedKey] boolValue];
  if (succeeded) {
    NSString *by = error.code == AVErrorMaximumDurationReached ? @"max-duration" : error.code == AVErrorMaximumFileSizeReached ? @"max-file-size" : @"stop";
    finished(outputFileURL, by, nil);
    return;
  }
  [NSFileManager.defaultManager removeItemAtURL:outputFileURL error:nil];
  finished(nil, @"", AstryxResultText(error.localizedDescription ?: @"recording failed"));
}

@end

/** A movie's duration (ms), displayed size (its track's transform applied) and whether it has sound. */
static void AstryxCameraMovieFacts(NSURL *url, double *durationMs, double *width, double *height, BOOL *hasAudio)
{
  AVURLAsset *asset = [AVURLAsset URLAssetWithURL:url options:nil];
  *durationMs = CMTIME_IS_NUMERIC(asset.duration) ? CMTimeGetSeconds(asset.duration) * 1000 : 0;
  AVAssetTrack *video = [asset tracksWithMediaType:AVMediaTypeVideo].firstObject;
  CGSize size = video != nil ? CGSizeApplyAffineTransform(video.naturalSize, video.preferredTransform) : CGSizeZero;
  *width = fabs(size.width);
  *height = fabs(size.height);
  *hasAudio = [asset tracksWithMediaType:AVMediaTypeAudio].count > 0;
}

#pragma mark - React Native glue

/** React Native's AstryxCameraViewEvents: each event goes to the Fabric event emitter while one is attached, else it is dropped. */
@interface AstryxCameraViewFabricEvents : NSObject <AstryxCameraViewEvents>
- (void)attach:(const facebook::react::EventEmitter::Shared &)eventEmitter;
@end

@implementation AstryxCameraViewFabricEvents {
  std::shared_ptr<const AstryxCameraViewEventEmitter> _emitter;
}

- (void)attach:(const facebook::react::EventEmitter::Shared &)eventEmitter
{
  _emitter = std::static_pointer_cast<const AstryxCameraViewEventEmitter>(eventEmitter);
}

static std::string AstryxCameraString(NSString *_Nullable text)
{
  return std::string(text.UTF8String ?: "");
}

- (void)onCameraState:(NSString *)state message:(NSString *)message minZoom:(double)minZoom maxZoom:(double)maxZoom hasFlash:(BOOL)hasFlash hasTorch:(BOOL)hasTorch hasUltraWide:(BOOL)hasUltraWide
{
  if (!_emitter) return;
  _emitter->onCameraState({.state = AstryxCameraString(state),
                           .message = AstryxCameraString(message),
                           .minZoom = minZoom,
                           .maxZoom = maxZoom,
                           .hasFlash = (bool)hasFlash,
                           .hasTorch = (bool)hasTorch,
                           .hasUltraWide = (bool)hasUltraWide});
}

- (void)onPhoto:(int32_t)requestId uri:(NSString *)uri width:(double)width height:(double)height error:(NSString *)error
{
  if (!_emitter) return;
  _emitter->onPhoto({.requestId = (int)requestId, .uri = AstryxCameraString(uri), .width = width, .height = height, .error = AstryxCameraString(error)});
}

- (void)onCodesScanned:(NSArray<AstryxCameraViewSeamCameraCodesEventCodesItem *> *)codes
{
  if (!_emitter) return;
  AstryxCameraViewEventEmitter::OnCodesScanned event{};
  for (AstryxCameraViewSeamCameraCodesEventCodesItem *code in codes) {
    AstryxCameraViewEventEmitter::OnCodesScannedCodes entry{.value = AstryxCameraString(code.value), .type = AstryxCameraString(code.type), .corners = {}};
    for (AstryxCameraViewSeamCameraCodesEventCodesItemCornersItem *corner in code.corners) {
      entry.corners.push_back({.x = corner.x, .y = corner.y});
    }
    event.codes.push_back(entry);
  }
  _emitter->onCodesScanned(event);
}

- (void)onZoomChange:(double)zoom
{
  if (_emitter) _emitter->onZoomChange({.zoom = zoom});
}

- (void)onTapToFocus:(double)x y:(double)y
{
  if (_emitter) _emitter->onTapToFocus({.x = x, .y = y});
}

- (void)onRecording:(int32_t)requestId state:(NSString *)state uri:(NSString *)uri durationMs:(double)durationMs width:(double)width height:(double)height hasAudio:(BOOL)hasAudio stoppedBy:(NSString *)stoppedBy reason:(NSString *)reason error:(NSString *)error
{
  if (!_emitter) return;
  _emitter->onRecording({.requestId = (int)requestId,
                         .state = AstryxCameraString(state),
                         .uri = AstryxCameraString(uri),
                         .durationMs = durationMs,
                         .width = width,
                         .height = height,
                         .hasAudio = (bool)hasAudio,
                         .stoppedBy = AstryxCameraString(stoppedBy),
                         .reason = AstryxCameraString(reason),
                         .error = AstryxCameraString(error)});
}

@end

/** React Native's command dispatch (its NSInteger and float arguments) onto the host's commands. */
@interface AstryxCameraViewFabricCommands : NSObject <RCTAstryxCameraViewViewProtocol>
@property (nonatomic, weak) id<AstryxCameraViewHost> host;
@end

@implementation AstryxCameraViewFabricCommands
- (void)takePhoto:(NSInteger)requestId { [_host takePhoto:(int32_t)requestId]; }
- (void)focus:(float)x y:(float)y { [_host focus:x y:y]; }
- (void)startRecording:(NSInteger)requestId maxDurationMs:(double)maxDurationMs maxFileSizeBytes:(double)maxFileSizeBytes { [_host startRecording:(int32_t)requestId maxDurationMs:maxDurationMs maxFileSizeBytes:maxFileSizeBytes]; }
- (void)startRecordingWithOptions:(NSInteger)requestId maxDurationMs:(double)maxDurationMs maxFileSizeBytes:(double)maxFileSizeBytes isMuted:(BOOL)isMuted { [_host startRecordingWithOptions:(int32_t)requestId maxDurationMs:maxDurationMs maxFileSizeBytes:maxFileSizeBytes isMuted:isMuted]; }
- (void)stopRecording { [_host stopRecording]; }
@end

/** The display zoom a pinch of `scale` that began at `startZoom` sets, within the camera's range. */
static double AstryxCameraPinchZoom(double scale, double startZoom, double minZoom, double maxZoom)
{
  double low = minZoom > 0 ? minZoom : 1;
  double high = MAX(low, maxZoom);
  double next = (startZoom > 0 ? startZoom : 1) * (scale > 0 ? scale : 1);
  return MAX(low, MIN(next, high));
}

#pragma mark - Recording steps

AstryxCameraRecordStep AstryxCameraRecordStartStep(AstryxCameraRecordState s, BOOL isMuted)
{
  if (!s.ready) return AstryxCameraRecordStepFailNotReady;
  if (s.recording || s.waitingTake) return AstryxCameraRecordStepFailAlreadyRecording;
  if (!s.videoMode) return AstryxCameraRecordStepFailNotVideoMode;
  BOOL microphoneMissing = !isMuted && !s.hasMicrophoneInput;
  if (microphoneMissing && !s.microphoneUsable) return AstryxCameraRecordStepFailMicrophoneRequired;
  if (!s.applyingVideoMode && s.hasMovieOutput && !microphoneMissing) return AstryxCameraRecordStepBegin;
  if (!s.applyingVideoMode && !s.hasMovieOutput && !microphoneMissing) return AstryxCameraRecordStepFailNotVideoMode;
  return AstryxCameraRecordStepWait;
}

AstryxCameraRecordStep AstryxCameraRecordStopStep(AstryxCameraRecordState s)
{
  // A waiting take never started its movie: stopping drops it and answers its request, so it cannot start later.
  if (s.waitingTake) return AstryxCameraRecordStepCancelWaiting;
  if (s.recording && s.hasMovieOutput) return AstryxCameraRecordStepStopOutput;
  return AstryxCameraRecordStepNothing;
}

#pragma mark - The view

@interface AstryxCameraView () <AVCaptureMetadataOutputObjectsDelegate, UIGestureRecognizerDelegate>
@end

@implementation AstryxCameraView {
  AVCaptureSession *_session;
  AVCaptureVideoPreviewLayer *_previewLayer;
  AVCapturePhotoOutput *_photoOutput;
  AVCaptureMetadataOutput *_metadataOutput;
  dispatch_queue_t _metadataQueue;
  AVCaptureDeviceInput *_input;
  dispatch_queue_t _sessionQueue;
  id _rotationCoordinator; // AVCaptureDeviceRotationCoordinator on iOS 17+
  NSMutableDictionary<NSNumber *, AstryxCameraPhotoDelegate *> *_captures;
  NSString *_facing;
  CGFloat _zoom;
  AVCaptureFlashMode _flashMode;
  // Video: the movie output and microphone input while in `video` mode; the applied mode and mute; the recording.
  AVCaptureMovieFileOutput *_movieOutput;
  AVCaptureDeviceInput *_audioInput;
  BOOL _videoMode;
  BOOL _muted;
  BOOL _applyingVideoMode;
  // A startRecordingWithOptions waiting for the session (the movie output or the microphone being added).
  BOOL _hasPendingStart;
  int32_t _pendingRequestId;
  double _pendingMaxDurationMs;
  double _pendingMaxFileSizeBytes;
  BOOL _pendingMuted;
  AstryxCameraRecordingDelegate *_recording;
  BOOL _torch;
  BOOL _isActive;
  BOOL _isReady;
  BOOL _isStarting;
  // Display zoom 1 in device factors (the first switch-over factor on a virtual device with the ultra-wide).
  CGFloat _wideFactor;
  NSArray<NSString *> *_codeTypes;
  CGRect _scanRegion;
  CFTimeInterval _lastCodesAt;
  NSUInteger _codesGeneration;
  BOOL _hasCodes;
  // The ready camera's display zoom range; the zoom a pinch began at.
  CGFloat _minDisplayZoom;
  CGFloat _maxDisplayZoom;
  CGFloat _pinchStartZoom;
  UIPinchGestureRecognizer *_pinch;
  UITapGestureRecognizer *_tap;
  // The props as set (the contract's types); didUpdateProps applies them. `_zoomSet`: `zoom` was set since the last apply.
  AstryxCameraViewSeamFacing _pFacing;
  double _pZoom;
  BOOL _zoomSet;
  AstryxCameraViewSeamFlash _pFlash;
  BOOL _pTorch;
  BOOL _pIsActive;
  NSArray<NSString *> *_pCodeTypes;
  AstryxCameraViewSeamCameraScanRegion *_pScanRegion;
  BOOL _pIsPinchToZoomEnabled;
  BOOL _pIsTapToFocusEnabled;
  AstryxCameraViewSeamMode _pMode;
  BOOL _pIsMuted;
  AstryxCameraViewFabricEvents *_fabricEvents;
  AstryxCameraViewFabricCommands *_fabricCommands;
}

@synthesize facing = _pFacing;
@synthesize flash = _pFlash;
@synthesize torch = _pTorch;
@synthesize isActive = _pIsActive;
@synthesize codeTypes = _pCodeTypes;
@synthesize scanRegion = _pScanRegion;
@synthesize isPinchToZoomEnabled = _pIsPinchToZoomEnabled;
@synthesize isTapToFocusEnabled = _pIsTapToFocusEnabled;
@synthesize mode = _pMode;
@synthesize isMuted = _pIsMuted;
@synthesize eventSink = _eventSink;

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxCameraViewComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxCameraViewProps>();
    _props = defaultProps;
    _facing = @"back";
    _zoom = 1;
    _flashMode = AVCaptureFlashModeAuto;
    _isActive = YES;
    _wideFactor = 1;
    _captures = [NSMutableDictionary new];
    _sessionQueue = dispatch_queue_create("org.astryx.platform.camera", DISPATCH_QUEUE_SERIAL);
    _metadataQueue = dispatch_queue_create("org.astryx.platform.camera.codes", DISPATCH_QUEUE_SERIAL);
    _codeTypes = @[];
    _scanRegion = CGRectZero;
    _minDisplayZoom = 1;
    _maxDisplayZoom = 1;
    // The contract's defaults.
    _pFacing = AstryxCameraViewSeamFacingBack;
    _pZoom = 1;
    _pFlash = AstryxCameraViewSeamFlashAuto;
    _pIsActive = YES;
    _pCodeTypes = @[];
    _pMode = AstryxCameraViewSeamModePhoto;
    _fabricEvents = [AstryxCameraViewFabricEvents new];
    _eventSink = _fabricEvents;
    _fabricCommands = [AstryxCameraViewFabricCommands new];
    _fabricCommands.host = self;
    _pinch = [[UIPinchGestureRecognizer alloc] initWithTarget:self action:@selector(handlePinch:)];
    _tap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(handleTap:)];
    for (UIGestureRecognizer *recognizer in @[ _pinch, _tap ]) {
      recognizer.delegate = self;
      recognizer.cancelsTouchesInView = NO;
      recognizer.delaysTouchesEnded = NO;
      recognizer.enabled = NO;
      [self addGestureRecognizer:recognizer];
    }
    _session = [AVCaptureSession new];
    _previewLayer = [AVCaptureVideoPreviewLayer layerWithSession:_session];
    _previewLayer.videoGravity = AVLayerVideoGravityResizeAspectFill;
    [self.layer insertSublayer:_previewLayer atIndex:0];
    self.clipsToBounds = YES;
    self.backgroundColor = UIColor.blackColor;
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(subjectAreaDidChange:)
                                                 name:AVCaptureDeviceSubjectAreaDidChangeNotification
                                               object:nil];
  }
  return self;
}

- (void)dealloc
{
  [[NSNotificationCenter defaultCenter] removeObserver:self];
  AVCaptureSession *session = _session;
  dispatch_async(_sessionQueue, ^{
    if (session.isRunning) [session stopRunning];
  });
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [CATransaction begin];
  [CATransaction setDisableActions:YES];
  _previewLayer.frame = self.bounds;
  [CATransaction commit];
  [self applyPreviewRotation];
  [self applyScanRegion];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window != nil) {
    [self startIfNeeded];
  } else {
    [self stopSession];
  }
}

#pragma mark - Props and commands

- (void)updateEventEmitter:(const facebook::react::EventEmitter::Shared &)eventEmitter
{
  [super updateEventEmitter:eventEmitter];
  [_fabricEvents attach:eventEmitter];
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxCameraViewProps>(props);
  [self writeChangedProps:next];
  [self didUpdateProps];
  [super updateProps:props oldProps:oldProps];
}

/** React Native's props → the host: only those that differ from what the host holds. */
- (void)writeChangedProps:(const AstryxCameraViewProps &)next
{
  id<AstryxCameraViewHost> host = self;
  AstryxCameraViewSeamFacing facing = next.facing == AstryxCameraViewFacing::Front ? AstryxCameraViewSeamFacingFront : AstryxCameraViewSeamFacingBack;
  if (facing != _pFacing) host.facing = facing;
  if (next.zoom != _pZoom) host.zoom = next.zoom;
  AstryxCameraViewSeamFlash flash = next.flash == AstryxCameraViewFlash::On ? AstryxCameraViewSeamFlashOn : next.flash == AstryxCameraViewFlash::Off ? AstryxCameraViewSeamFlashOff : AstryxCameraViewSeamFlashAuto;
  if (flash != _pFlash) host.flash = flash;
  if ((BOOL)next.torch != _pTorch) host.torch = next.torch;
  if ((BOOL)next.isActive != _pIsActive) host.isActive = next.isActive;
  NSMutableArray<NSString *> *codeTypes = [NSMutableArray new];
  for (const auto &type : next.codeTypes) {
    [codeTypes addObject:[NSString stringWithUTF8String:type.c_str()]];
  }
  if (![codeTypes isEqualToArray:_pCodeTypes]) host.codeTypes = codeTypes;
  AstryxCameraViewSeamCameraScanRegion *region = _pScanRegion;
  if (region == nil || region.x != next.scanRegion.x || region.y != next.scanRegion.y || region.width != next.scanRegion.width || region.height != next.scanRegion.height) {
    host.scanRegion = [[AstryxCameraViewSeamCameraScanRegion alloc] initWithX:next.scanRegion.x y:next.scanRegion.y width:next.scanRegion.width height:next.scanRegion.height];
  }
  if ((BOOL)next.isPinchToZoomEnabled != _pIsPinchToZoomEnabled) host.isPinchToZoomEnabled = next.isPinchToZoomEnabled;
  if ((BOOL)next.isTapToFocusEnabled != _pIsTapToFocusEnabled) host.isTapToFocusEnabled = next.isTapToFocusEnabled;
  AstryxCameraViewSeamMode mode = next.mode == AstryxCameraViewMode::Video ? AstryxCameraViewSeamModeVideo : AstryxCameraViewSeamModePhoto;
  if (mode != _pMode) host.mode = mode;
  if ((BOOL)next.isMuted != _pIsMuted) host.isMuted = next.isMuted;
}

- (double)zoom
{
  return _pZoom;
}

- (void)setZoom:(double)zoom
{
  _pZoom = zoom;
  _zoomSet = YES;
}

/** Applies the props set since the last call as one step (the engine calls it once after a batch of changed props). */
- (void)didUpdateProps
{
  NSString *facing = _pFacing == AstryxCameraViewSeamFacingFront ? @"front" : @"back";
  BOOL facingChanged = ![facing isEqualToString:_facing];
  _facing = facing;
  BOOL zoomChanged = _zoomSet;
  _zoomSet = NO;
  if (zoomChanged) _zoom = _pZoom > 0 ? _pZoom : 1;
  switch (_pFlash) {
    case AstryxCameraViewSeamFlashOn: _flashMode = AVCaptureFlashModeOn; break;
    case AstryxCameraViewSeamFlashOff: _flashMode = AVCaptureFlashModeOff; break;
    default: _flashMode = AVCaptureFlashModeAuto; break;
  }
  BOOL activeChanged = _pIsActive != _isActive;
  _isActive = _pIsActive;
  NSArray<NSString *> *codeTypes = _pCodeTypes ?: @[];
  BOOL codesChanged = ![codeTypes isEqualToArray:_codeTypes];
  _codeTypes = [codeTypes copy];
  AstryxCameraViewSeamCameraScanRegion *seamRegion = _pScanRegion;
  CGRect region = seamRegion != nil ? CGRectMake(seamRegion.x, seamRegion.y, seamRegion.width, seamRegion.height) : CGRectZero;
  BOOL regionChanged = !CGRectEqualToRect(region, _scanRegion);
  _scanRegion = region;
  _pinch.enabled = _pIsPinchToZoomEnabled;
  _tap.enabled = _pIsTapToFocusEnabled;
  BOOL videoMode = _pMode == AstryxCameraViewSeamModeVideo;
  BOOL videoChanged = videoMode != _videoMode || _pIsMuted != _muted;
  _videoMode = videoMode;
  _muted = _pIsMuted;

  if (facingChanged && _isReady) {
    [self switchInput];
  } else if (zoomChanged && _isReady) {
    [self applyZoom];
  }
  if (_pTorch != _torch) {
    _torch = _pTorch;
    if (_isReady) [self applyTorch];
  }
  if (activeChanged) {
    if (_isActive) [self startIfNeeded];
    else [self stopSession];
  }
  if (codesChanged && _isReady) [self applyCodeTypes];
  if (regionChanged && _isReady) [self applyScanRegion];
  if (videoChanged && _isReady) [self applyVideoMode];
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxCameraViewHandleCommand(_fabricCommands, commandName, args);
}

#pragma mark - Video

/** Whether the microphone may be recorded here: declared, authorized (never asked for), and the app's own view. */
- (BOOL)microphoneUsable
{
  id purpose = NSBundle.mainBundle.infoDictionary[@"NSMicrophoneUsageDescription"];
  BOOL declared = [purpose isKindOfClass:NSString.class] && [purpose length] > 0;
  return declared && AstryxProjectNamespaceOfView(self) == nil && [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio] == AVAuthorizationStatusAuthorized;
}

/**
 * Whether the session should carry the microphone: video mode, sound wanted (the `isMuted` prop off, or a waiting
 * startRecordingWithOptions that asked for sound) and the microphone usable here.
 */
- (BOOL)sessionWantsAudio
{
  BOOL wanted = !_muted || (_hasPendingStart && !_pendingMuted);
  return _videoMode && wanted && [self microphoneUsable];
}

/**
 * Brings the session to the applied mode: `video` adds the movie output (preset High) and, unless muted, the
 * microphone; `photo` removes both (preset Photo). Waits while a recording runs (applied when it ends).
 */
- (void)applyVideoMode
{
  if (!_isReady || _recording != nil || _applyingVideoMode) return;
  BOOL video = _videoMode;
  BOOL wantsAudio = [self sessionWantsAudio];
  AVCaptureMovieFileOutput *movie = video ? (_movieOutput ?: [AVCaptureMovieFileOutput new]) : nil;
  AVCaptureDevice *microphone = wantsAudio ? [AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeAudio] : nil;
  AVCaptureMovieFileOutput *oldMovie = _movieOutput;
  AVCaptureDeviceInput *oldAudio = _audioInput;
  AVCaptureSession *session = _session;
  _applyingVideoMode = YES;
  __weak AstryxCameraView *weakSelf = self;
  dispatch_async(_sessionQueue, ^{
    AVCaptureDeviceInput *audio = (oldAudio != nil && wantsAudio) ? oldAudio : (microphone != nil ? [AVCaptureDeviceInput deviceInputWithDevice:microphone error:nil] : nil);
    [session beginConfiguration];
    if (oldMovie != nil && oldMovie != movie) [session removeOutput:oldMovie];
    if (oldAudio != nil && oldAudio != audio) [session removeInput:oldAudio];
    NSString *preset = video ? AVCaptureSessionPresetHigh : AVCaptureSessionPresetPhoto;
    if ([session canSetSessionPreset:preset]) session.sessionPreset = preset;
    AVCaptureMovieFileOutput *addedMovie = movie;
    if (movie != nil && movie != oldMovie) {
      if ([session canAddOutput:movie]) [session addOutput:movie];
      else addedMovie = nil;
    }
    AVCaptureDeviceInput *addedAudio = audio;
    if (audio != nil && audio != oldAudio) {
      if ([session canAddInput:audio]) [session addInput:audio];
      else addedAudio = nil;
    }
    [session commitConfiguration];
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxCameraView *strongSelf = weakSelf;
      if (strongSelf == nil) return;
      strongSelf->_movieOutput = addedMovie;
      strongSelf->_audioInput = addedAudio;
      strongSelf->_applyingVideoMode = NO;
      // A change that came in meanwhile.
      BOOL stillVideo = strongSelf->_videoMode == video;
      BOOL stillAudio = [strongSelf sessionWantsAudio] == (addedAudio != nil);
      if (!stillVideo || !stillAudio) [strongSelf applyVideoMode];
      else if (strongSelf->_hasPendingStart) [strongSelf startPendingRecording];
    });
  });
}

- (void)failRecording:(int32_t)requestId reason:(NSString *)reason error:(NSString *)error
{
  [self.eventSink onRecording:requestId state:@"failed" uri:@"" durationMs:0 width:0 height:0 hasAudio:NO stoppedBy:@"" reason:reason error:error];
}

- (void)startRecording:(int32_t)requestId maxDurationMs:(double)maxDurationMs maxFileSizeBytes:(double)maxFileSizeBytes
{
  if (!_isReady) return [self failRecording:requestId reason:@"not-ready" error:@"camera not ready"];
  if (_recording != nil || _hasPendingStart) return [self failRecording:requestId reason:@"already-recording" error:@"a recording is already running"];
  if (!_videoMode || _movieOutput == nil || _applyingVideoMode) return [self failRecording:requestId reason:@"not-video-mode" error:@"the camera is not in video mode"];
  if (!_muted && _audioInput == nil) {
    if ([self microphoneUsable]) {
      // Granted since the mode applied: add the microphone first.
      [self applyVideoMode];
      return [self failRecording:requestId reason:@"not-ready" error:@"the microphone is being added; try again"];
    }
    return [self failRecording:requestId reason:@"microphone-required" error:@"sound needs the microphone permission (or isMuted)"];
  }
  [self beginRecording:requestId maxDurationMs:maxDurationMs maxFileSizeBytes:maxFileSizeBytes withAudio:_audioInput != nil];
}

/**
 * Feature `record-options`: a recording with the mute choice given here, not the `isMuted` prop (a view command can run
 * before its commit's prop mount, so a take asked for right after the microphone grant must not read a stale prop).
 * Sound wanted: the microphone must be usable (else `microphone-required`); when the session lacks it, or the movie
 * output is still being added, the recording waits for the session and starts then. Muted with the microphone in the
 * session: its connection is off for this recording.
 */
- (AstryxCameraRecordState)recordState
{
  AstryxCameraRecordState state = {};
  state.ready = _isReady;
  state.recording = _recording != nil;
  state.waitingTake = _hasPendingStart;
  state.videoMode = _videoMode;
  state.applyingVideoMode = _applyingVideoMode;
  state.hasMovieOutput = _movieOutput != nil;
  state.hasMicrophoneInput = _audioInput != nil;
  state.microphoneUsable = [self microphoneUsable];
  return state;
}

- (void)startRecordingWithOptions:(int32_t)requestId maxDurationMs:(double)maxDurationMs maxFileSizeBytes:(double)maxFileSizeBytes isMuted:(BOOL)isMuted
{
  switch (AstryxCameraRecordStartStep([self recordState], isMuted)) {
    case AstryxCameraRecordStepFailNotReady:
      return [self failRecording:requestId reason:@"not-ready" error:@"camera not ready"];
    case AstryxCameraRecordStepFailAlreadyRecording:
      return [self failRecording:requestId reason:@"already-recording" error:@"a recording is already running"];
    case AstryxCameraRecordStepFailNotVideoMode:
      return [self failRecording:requestId reason:@"not-video-mode" error:@"the camera is not in video mode"];
    case AstryxCameraRecordStepFailMicrophoneRequired:
      return [self failRecording:requestId reason:@"microphone-required" error:@"sound needs the microphone permission (or isMuted)"];
    case AstryxCameraRecordStepBegin:
      return [self beginRecording:requestId maxDurationMs:maxDurationMs maxFileSizeBytes:maxFileSizeBytes withAudio:!isMuted && _audioInput != nil];
    default:
      break;
  }
  // Wait for the session: the running apply (a mode or mute change) or one that adds the microphone.
  _hasPendingStart = YES;
  _pendingRequestId = requestId;
  _pendingMaxDurationMs = maxDurationMs;
  _pendingMaxFileSizeBytes = maxFileSizeBytes;
  _pendingMuted = isMuted;
  if (!_applyingVideoMode) [self applyVideoMode];
}

/** The session applied: the waiting startRecordingWithOptions starts, or fails with what it still lacks. */
- (void)startPendingRecording
{
  if (!_hasPendingStart) return;
  _hasPendingStart = NO;
  int32_t requestId = _pendingRequestId;
  BOOL muted = _pendingMuted;
  if (!_isReady) return [self failRecording:requestId reason:@"not-ready" error:@"camera not ready"];
  if (!_videoMode || _movieOutput == nil) return [self failRecording:requestId reason:@"not-video-mode" error:@"the camera is not in video mode"];
  if (!muted && _audioInput == nil) return [self failRecording:requestId reason:@"microphone-required" error:@"sound needs the microphone permission (or isMuted)"];
  [self beginRecording:requestId maxDurationMs:_pendingMaxDurationMs maxFileSizeBytes:_pendingMaxFileSizeBytes withAudio:!muted];
}

/** Starts the movie output; [withAudio] false with the microphone in the session turns its connection off for this take. */
- (void)beginRecording:(int32_t)requestId maxDurationMs:(double)maxDurationMs maxFileSizeBytes:(double)maxFileSizeBytes withAudio:(BOOL)withAudioWanted
{
  AVCaptureMovieFileOutput *output = _movieOutput;
  output.maxRecordedDuration = maxDurationMs > 0 ? CMTimeMakeWithSeconds(maxDurationMs / 1000.0, 600) : kCMTimeInvalid;
  output.maxRecordedFileSize = maxFileSizeBytes > 0 ? (int64_t)maxFileSizeBytes : 0;
  AVCaptureConnection *connection = [output connectionWithMediaType:AVMediaTypeVideo];
  [self applyCaptureRotation:connection];
  [self applyCaptureMirroring:connection];
  NSString *name = [NSString stringWithFormat:@"astryx-camera-%@.mov", [NSUUID UUID].UUIDString];
  NSURL *url = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:name]];
  AstryxCameraRecordingDelegate *delegate = [AstryxCameraRecordingDelegate new];
  delegate.requestId = requestId;
  delegate.hasAudio = _audioInput != nil && withAudioWanted;
  AVCaptureConnection *audioConnection = _audioInput != nil ? [output connectionWithMediaType:AVMediaTypeAudio] : nil;
  BOOL audioOn = delegate.hasAudio;
  __weak AstryxCameraView *weakSelf = self;
  __weak AstryxCameraRecordingDelegate *weakDelegate = delegate;
  BOOL withAudio = delegate.hasAudio;
  delegate.started = ^{
    dispatch_async(dispatch_get_main_queue(), ^{
      [weakSelf.eventSink onRecording:requestId state:@"started" uri:@"" durationMs:0 width:0 height:0 hasAudio:withAudio stoppedBy:@"" reason:@"" error:@""];
    });
  };
  delegate.finished = ^(NSURL *file, NSString *stoppedBy, NSString *error) {
    double durationMs = 0, width = 0, height = 0;
    BOOL hasAudio = NO;
    if (file != nil) AstryxCameraMovieFacts(file, &durationMs, &width, &height, &hasAudio);
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxCameraView *strongSelf = weakSelf;
      if (strongSelf == nil) return;
      if (strongSelf->_recording == weakDelegate) strongSelf->_recording = nil;
      audioConnection.enabled = YES;
      if (file == nil) {
        [strongSelf failRecording:requestId reason:@"record-failed" error:error ?: @"recording failed"];
      } else {
        [strongSelf.eventSink onRecording:requestId state:@"finished" uri:file.absoluteString durationMs:durationMs width:width height:height hasAudio:hasAudio stoppedBy:stoppedBy reason:@"" error:@""];
      }
      // A mode or mute change made while recording.
      [strongSelf applyVideoMode];
    });
  };
  _recording = delegate;
  dispatch_async(_sessionQueue, ^{
    audioConnection.enabled = audioOn;
    [output startRecordingToOutputFileURL:url recordingDelegate:delegate];
  });
}

- (void)stopRecording
{
  AVCaptureMovieFileOutput *output = _movieOutput;
  switch (AstryxCameraRecordStopStep([self recordState])) {
    case AstryxCameraRecordStepCancelWaiting: {
      // The take never started: drop it (the apply's completion then finds nothing waiting) and answer its request now.
      _hasPendingStart = NO;
      [self failRecording:_pendingRequestId reason:@"record-failed" error:@"stopped before the recording started"];
      return;
    }
    case AstryxCameraRecordStepStopOutput:
      break;
    default:
      return;
  }
  dispatch_async(_sessionQueue, ^{
    if (output.isRecording) [output stopRecording];
  });
}

#pragma mark - Gestures

// Only touches on the preview itself: React children drawn above it (a shutter, a zoom pill) keep theirs.
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldReceiveTouch:(UITouch *)touch
{
  return touch.view == self;
}

// Alongside React Native's own touch handling and any other recognizer.
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  return YES;
}

- (void)handlePinch:(UIPinchGestureRecognizer *)pinch
{
  switch (pinch.state) {
    case UIGestureRecognizerStateBegan:
      _pinchStartZoom = _zoom;
      break;
    case UIGestureRecognizerStateChanged:
      _zoom = AstryxCameraPinchZoom(pinch.scale, _pinchStartZoom, _minDisplayZoom, _maxDisplayZoom);
      if (_isReady) [self applyZoom];
      break;
    case UIGestureRecognizerStateEnded:
    case UIGestureRecognizerStateCancelled:
      [self.eventSink onZoomChange:_zoom];
      break;
    default:
      break;
  }
}

- (void)handleTap:(UITapGestureRecognizer *)tap
{
  if (tap.state != UIGestureRecognizerStateEnded) return;
  CGPoint point = [tap locationInView:self];
  [self focus:point.x y:point.y];
  [self.eventSink onTapToFocus:point.x y:point.y];
}

#pragma mark - Commands

- (void)takePhoto:(int32_t)requestId
{
  if (!_isReady || _photoOutput == nil) {
    [self emitPhoto:requestId uri:nil width:0 height:0 error:@"camera not ready"];
    return;
  }
  AVCapturePhotoSettings *settings = nil;
  if ([_photoOutput.availablePhotoCodecTypes containsObject:AVVideoCodecTypeJPEG]) {
    settings = [AVCapturePhotoSettings photoSettingsWithFormat:@{AVVideoCodecKey : AVVideoCodecTypeJPEG}];
  } else {
    settings = [AVCapturePhotoSettings photoSettings];
  }
  if ([_photoOutput.supportedFlashModes containsObject:@(_flashMode)]) {
    settings.flashMode = _flashMode;
  }
  AVCaptureConnection *connection = [_photoOutput connectionWithMediaType:AVMediaTypeVideo];
  [self applyCaptureRotation:connection];
  [self applyCaptureMirroring:connection];

  AstryxCameraPhotoDelegate *delegate = [AstryxCameraPhotoDelegate new];
  NSNumber *key = @(requestId);
  __weak AstryxCameraView *weakSelf = self;
  delegate.completion = ^(NSString *uri, CGFloat width, CGFloat height, NSString *error) {
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxCameraView *strongSelf = weakSelf;
      if (strongSelf == nil) return;
      [strongSelf->_captures removeObjectForKey:key];
      [strongSelf emitPhoto:requestId uri:uri width:width height:height error:error];
    });
  };
  _captures[key] = delegate;
  AVCapturePhotoOutput *output = _photoOutput;
  dispatch_async(_sessionQueue, ^{
    [output capturePhotoWithSettings:settings delegate:delegate];
  });
}

- (void)focus:(double)x y:(double)y
{
  if (!_isReady) return;
  CGPoint point = [_previewLayer captureDevicePointOfInterestForPoint:CGPointMake(x, y)];
  AVCaptureDevice *device = _input.device;
  dispatch_async(_sessionQueue, ^{
    NSError *error = nil;
    if (device == nil || ![device lockForConfiguration:&error]) return;
    if (device.isFocusPointOfInterestSupported && [device isFocusModeSupported:AVCaptureFocusModeAutoFocus]) {
      device.focusPointOfInterest = point;
      device.focusMode = AVCaptureFocusModeAutoFocus;
    }
    if (device.isExposurePointOfInterestSupported && [device isExposureModeSupported:AVCaptureExposureModeAutoExpose]) {
      device.exposurePointOfInterest = point;
      device.exposureMode = AVCaptureExposureModeAutoExpose;
    }
    device.subjectAreaChangeMonitoringEnabled = YES;
    [device unlockForConfiguration];
  });
}

// After a tap to focus, a changed scene returns focus and exposure to continuous at the centre (as the system Camera).
- (void)subjectAreaDidChange:(NSNotification *)notification
{
  AVCaptureDevice *device = _input.device;
  if (device == nil || notification.object != device) return;
  dispatch_async(_sessionQueue, ^{
    NSError *error = nil;
    if (![device lockForConfiguration:&error]) return;
    CGPoint centre = CGPointMake(0.5, 0.5);
    if (device.isFocusPointOfInterestSupported) device.focusPointOfInterest = centre;
    if ([device isFocusModeSupported:AVCaptureFocusModeContinuousAutoFocus]) device.focusMode = AVCaptureFocusModeContinuousAutoFocus;
    if (device.isExposurePointOfInterestSupported) device.exposurePointOfInterest = centre;
    if ([device isExposureModeSupported:AVCaptureExposureModeContinuousAutoExposure]) device.exposureMode = AVCaptureExposureModeContinuousAutoExposure;
    device.subjectAreaChangeMonitoringEnabled = NO;
    [device unlockForConfiguration];
  });
}

#pragma mark - Devices

- (nullable AVCaptureDevice *)deviceForFacing:(NSString *)facing
{
  AVCaptureDevicePosition position = [facing isEqualToString:@"front"] ? AVCaptureDevicePositionFront : AVCaptureDevicePositionBack;
  NSArray<AVCaptureDeviceType> *types = position == AVCaptureDevicePositionBack
      ? @[ AVCaptureDeviceTypeBuiltInTripleCamera, AVCaptureDeviceTypeBuiltInDualWideCamera, AVCaptureDeviceTypeBuiltInDualCamera, AVCaptureDeviceTypeBuiltInWideAngleCamera ]
      : @[ AVCaptureDeviceTypeBuiltInWideAngleCamera ];
  AVCaptureDeviceDiscoverySession *discovery = [AVCaptureDeviceDiscoverySession discoverySessionWithDeviceTypes:types
                                                                                                      mediaType:AVMediaTypeVideo
                                                                                                       position:position];
  // The discovery session lists devices in no promised order: take the first type in our preference that exists.
  for (AVCaptureDeviceType type in types) {
    for (AVCaptureDevice *device in discovery.devices) {
      if ([device.deviceType isEqualToString:type]) return device;
    }
  }
  return nil;
}

static BOOL AstryxCameraHasUltraWide(AVCaptureDevice *device)
{
  if (!device.isVirtualDevice) return [device.deviceType isEqualToString:AVCaptureDeviceTypeBuiltInUltraWideCamera];
  for (AVCaptureDevice *constituent in device.constituentDevices) {
    if ([constituent.deviceType isEqualToString:AVCaptureDeviceTypeBuiltInUltraWideCamera]) return YES;
  }
  return NO;
}

static CGFloat AstryxCameraWideFactor(AVCaptureDevice *device)
{
  if (!AstryxCameraHasUltraWide(device) || !device.isVirtualDevice) return 1;
  NSNumber *first = device.virtualDeviceSwitchOverVideoZoomFactors.firstObject;
  return first != nil && first.doubleValue > 1 ? first.doubleValue : 1;
}

#pragma mark - Session

- (void)startIfNeeded
{
  if (!_isActive || self.window == nil) return;
  if (_isReady) {
    dispatch_async(_sessionQueue, ^{
      if (!self->_session.isRunning) [self->_session startRunning];
    });
    return;
  }
  if (_isStarting) return;
  // W2b: in a Preview project the camera is a consent capability — the policy's sheet names the project before anything
  // else (the person decides whether this project may use the camera, whatever this device has), then the system's own
  // camera prompt; a refusal (or the app's block) reports `denied` and the view stays dark. Decided when the session
  // would start, never at mount. The app's own views keep the order they had (no camera: `unavailable`, nothing asked).
  NSString *ns = AstryxProjectNamespaceOfView(self);
  BOOL askPolicy = ns != nil && !AstryxCapabilityAllowedWithoutAsking(AstryxCapabilityCamera, ns);
  if (!askPolicy && [self deviceForFacing:_facing] == nil && [self deviceForFacing:@"back"] == nil && [self deviceForFacing:@"front"] == nil) {
    [self emitState:@"unavailable" message:@"no camera on this device"];
    return;
  }
  _isStarting = YES;
  [self emitState:@"starting" message:@""];
  if (askPolicy) {
    __weak AstryxCameraView *weakSelf = self;
    AstryxCapabilityRequest(AstryxCapabilityCamera, ns, ^(BOOL allowed) {
      AstryxCameraView *strongSelf = weakSelf;
      if (strongSelf == nil) return;
      if (!allowed) {
        strongSelf->_isStarting = NO;
        [strongSelf emitState:@"denied" message:@"the camera was not allowed for this Preview project"];
        return;
      }
      [strongSelf startAuthorizedSession];
    });
    return;
  }
  [self startAuthorizedSession];
}

/** A camera to show, the system's camera authorization, then the session (after the Preview policy, for a project). */
- (void)startAuthorizedSession
{
  if (!_isActive || self.window == nil) {
    _isStarting = NO;
    return;
  }
  if ([self deviceForFacing:_facing] == nil && [self deviceForFacing:@"back"] == nil && [self deviceForFacing:@"front"] == nil) {
    _isStarting = NO;
    [self emitState:@"unavailable" message:@"no camera on this device"];
    return;
  }
  AVAuthorizationStatus status = [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo];
  switch (status) {
    case AVAuthorizationStatusAuthorized:
      [self configureSession];
      break;
    case AVAuthorizationStatusNotDetermined: {
      __weak AstryxCameraView *weakSelf = self;
      [AVCaptureDevice requestAccessForMediaType:AVMediaTypeVideo
                               completionHandler:^(BOOL granted) {
                                 dispatch_async(dispatch_get_main_queue(), ^{
                                   AstryxCameraView *strongSelf = weakSelf;
                                   if (strongSelf == nil) return;
                                   if (granted) {
                                     [strongSelf configureSession];
                                   } else {
                                     strongSelf->_isStarting = NO;
                                     [strongSelf emitState:@"denied" message:@"camera access was not allowed"];
                                   }
                                 });
                               }];
      break;
    }
    default:
      _isStarting = NO;
      [self emitState:@"denied" message:@"camera access is off in Settings"];
      break;
  }
}

- (void)configureSession
{
  NSString *facing = _facing;
  AVCaptureDevice *device = [self deviceForFacing:facing] ?: [self deviceForFacing:@"back"] ?: [self deviceForFacing:@"front"];
  __weak AstryxCameraView *weakSelf = self;
  dispatch_async(_sessionQueue, ^{
    AstryxCameraView *strongSelf = weakSelf;
    if (strongSelf == nil) return;
    NSError *error = nil;
    AVCaptureDeviceInput *input = device != nil ? [AVCaptureDeviceInput deviceInputWithDevice:device error:&error] : nil;
    AVCapturePhotoOutput *output = [AVCapturePhotoOutput new];
    AVCaptureMetadataOutput *metadata = [AVCaptureMetadataOutput new];
    AVCaptureSession *session = strongSelf->_session;
    [session beginConfiguration];
    if ([session canSetSessionPreset:AVCaptureSessionPresetPhoto]) session.sessionPreset = AVCaptureSessionPresetPhoto;
    BOOL ok = input != nil && [session canAddInput:input] && [session canAddOutput:output];
    if (ok) {
      [session addInput:input];
      [session addOutput:output];
      output.maxPhotoQualityPrioritization = AVCapturePhotoQualityPrioritizationBalanced;
      // Codes are optional: a session that cannot take the metadata output still previews and takes photos.
      if ([session canAddOutput:metadata]) {
        [session addOutput:metadata];
        [metadata setMetadataObjectsDelegate:strongSelf queue:strongSelf->_metadataQueue];
      } else {
        metadata = nil;
      }
    }
    [session commitConfiguration];
    if (!ok) {
      dispatch_async(dispatch_get_main_queue(), ^{
        strongSelf->_isStarting = NO;
        [strongSelf emitState:@"error" message:AstryxResultText(error.localizedDescription ?: @"the camera could not start")];
      });
      return;
    }
    [session startRunning];
    dispatch_async(dispatch_get_main_queue(), ^{
      strongSelf->_input = input;
      strongSelf->_photoOutput = output;
      strongSelf->_metadataOutput = metadata;
      strongSelf->_isStarting = NO;
      strongSelf->_isReady = YES;
      [strongSelf deviceDidChange];
      if (strongSelf->_videoMode) [strongSelf applyVideoMode];
      if (!strongSelf->_isActive || strongSelf.window == nil) [strongSelf stopSession];
    });
  });
}

- (void)switchInput
{
  AVCaptureDevice *device = [self deviceForFacing:_facing];
  if (device == nil || device == _input.device) return;
  AVCaptureDeviceInput *old = _input;
  __weak AstryxCameraView *weakSelf = self;
  dispatch_async(_sessionQueue, ^{
    AstryxCameraView *strongSelf = weakSelf;
    if (strongSelf == nil) return;
    NSError *error = nil;
    AVCaptureDeviceInput *input = [AVCaptureDeviceInput deviceInputWithDevice:device error:&error];
    AVCaptureSession *session = strongSelf->_session;
    [session beginConfiguration];
    [session removeInput:old];
    BOOL ok = input != nil && [session canAddInput:input];
    [session addInput:ok ? input : old];
    [session commitConfiguration];
    dispatch_async(dispatch_get_main_queue(), ^{
      if (!ok) {
        [strongSelf emitState:@"error" message:AstryxResultText(error.localizedDescription ?: @"could not switch cameras")];
        return;
      }
      strongSelf->_input = input;
      [strongSelf deviceDidChange];
    });
  });
}

/** A new input device: its zoom scale, rotation coordinator, torch and zoom, then `ready` with its capabilities. */
- (void)deviceDidChange
{
  AVCaptureDevice *device = _input.device;
  _wideFactor = AstryxCameraWideFactor(device);
  if (@available(iOS 17.0, *)) {
    _rotationCoordinator = [[AVCaptureDeviceRotationCoordinator alloc] initWithDevice:device previewLayer:_previewLayer];
  }
  [self applyPreviewRotation];
  [self applyZoom];
  [self applyTorch];
  [self applyCodeTypes];
  [self applyScanRegion];
  CGFloat minDisplay = device.minAvailableVideoZoomFactor / _wideFactor;
  CGFloat maxDisplay = MIN(device.maxAvailableVideoZoomFactor / _wideFactor, AstryxCameraMaxDisplayZoom);
  _minDisplayZoom = minDisplay;
  _maxDisplayZoom = MAX(minDisplay, maxDisplay);
  [self emitReadyWithMin:minDisplay max:maxDisplay hasFlash:device.hasFlash hasTorch:device.hasTorch hasUltraWide:AstryxCameraHasUltraWide(device)];
}

- (void)applyZoom
{
  AVCaptureDevice *device = _input.device;
  if (device == nil) return;
  CGFloat factor = _zoom * _wideFactor;
  factor = MAX(device.minAvailableVideoZoomFactor, MIN(factor, MIN(device.maxAvailableVideoZoomFactor, AstryxCameraMaxDisplayZoom * _wideFactor)));
  dispatch_async(_sessionQueue, ^{
    NSError *error = nil;
    if (![device lockForConfiguration:&error]) return;
    device.videoZoomFactor = factor;
    [device unlockForConfiguration];
  });
}

- (void)applyTorch
{
  AVCaptureDevice *device = _input.device;
  if (device == nil || !device.hasTorch) return;
  AVCaptureTorchMode mode = _torch ? AVCaptureTorchModeOn : AVCaptureTorchModeOff;
  if (![device isTorchModeSupported:mode]) return;
  dispatch_async(_sessionQueue, ^{
    NSError *error = nil;
    if (![device lockForConfiguration:&error]) return;
    device.torchMode = mode;
    [device unlockForConfiguration];
  });
}

#pragma mark - Codes

/** The metadata types for `codeTypes` that the output offers (it offers none until it is in a session with an input). */
- (void)applyCodeTypes
{
  AVCaptureMetadataOutput *output = _metadataOutput;
  if (output == nil) return;
  NSArray<NSString *> *names = _codeTypes;
  dispatch_async(_sessionQueue, ^{
    NSDictionary<NSString *, AVMetadataObjectType> *map = AstryxCameraCodeTypes();
    NSArray<AVMetadataObjectType> *available = output.availableMetadataObjectTypes;
    NSMutableArray<AVMetadataObjectType> *types = [NSMutableArray new];
    for (NSString *name in names) {
      AVMetadataObjectType type = map[name];
      if (type != nil && [available containsObject:type] && ![types containsObject:type]) [types addObject:type];
    }
    output.metadataObjectTypes = types;
  });
  if (names.count == 0 && _hasCodes) [self emitCodes:@[]];
}

/** `scanRegion` in view points → the output's rect of interest (normalized, in the sensor's orientation). */
- (void)applyScanRegion
{
  AVCaptureMetadataOutput *output = _metadataOutput;
  if (output == nil || !_isReady) return;
  CGRect region = CGRectIntersection(_scanRegion, self.bounds);
  CGRect interest = CGRectMake(0, 0, 1, 1);
  if (!CGRectIsNull(region) && region.size.width > 0 && region.size.height > 0 && !CGRectIsEmpty(_scanRegion)) {
    interest = [_previewLayer metadataOutputRectOfInterestForRect:region];
  }
  dispatch_async(_sessionQueue, ^{
    output.rectOfInterest = interest;
  });
}

- (void)captureOutput:(AVCaptureOutput *)output
    didOutputMetadataObjects:(NSArray<__kindof AVMetadataObject *> *)metadataObjects
              fromConnection:(AVCaptureConnection *)connection
{
  if (metadataObjects.count == 0) return;
  dispatch_async(dispatch_get_main_queue(), ^{
    [self didSeeCodes:metadataObjects];
  });
}

/** Main queue: transform to view coordinates, throttle, and arm the "codes left" report. */
- (void)didSeeCodes:(NSArray<__kindof AVMetadataObject *> *)objects
{
  if (_codeTypes.count == 0) return;
  NSUInteger generation = ++_codesGeneration;
  __weak AstryxCameraView *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(AstryxCameraCodeLostDelay * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    AstryxCameraView *strongSelf = weakSelf;
    if (strongSelf == nil || strongSelf->_codesGeneration != generation || !strongSelf->_hasCodes) return;
    [strongSelf emitCodes:@[]];
  });
  CFTimeInterval now = CACurrentMediaTime();
  if (now - _lastCodesAt < AstryxCameraCodeInterval) return;
  _lastCodesAt = now;

  NSDictionary<NSString *, AVMetadataObjectType> *map = AstryxCameraCodeTypes();
  NSMutableArray<NSDictionary *> *codes = [NSMutableArray new];
  for (AVMetadataObject *object in objects) {
    AVMetadataObject *transformed = [_previewLayer transformedMetadataObjectForMetadataObject:object];
    if (![transformed isKindOfClass:[AVMetadataMachineReadableCodeObject class]]) continue;
    AVMetadataMachineReadableCodeObject *code = (AVMetadataMachineReadableCodeObject *)transformed;
    NSString *value = code.stringValue;
    NSString *name = [map allKeysForObject:code.type].firstObject;
    if (value.length == 0 || name == nil) continue;
    NSMutableArray<NSValue *> *corners = [NSMutableArray new];
    for (NSDictionary *point in code.corners) {
      CGPoint corner = CGPointZero;
      if (CGPointMakeWithDictionaryRepresentation((__bridge CFDictionaryRef)point, &corner)) [corners addObject:[NSValue valueWithCGPoint:corner]];
    }
    if (corners.count == 0) {
      CGRect box = code.bounds;
      for (NSValue *corner in @[ [NSValue valueWithCGPoint:CGPointMake(CGRectGetMinX(box), CGRectGetMinY(box))],
                                 [NSValue valueWithCGPoint:CGPointMake(CGRectGetMaxX(box), CGRectGetMinY(box))],
                                 [NSValue valueWithCGPoint:CGPointMake(CGRectGetMaxX(box), CGRectGetMaxY(box))],
                                 [NSValue valueWithCGPoint:CGPointMake(CGRectGetMinX(box), CGRectGetMaxY(box))] ]) {
        [corners addObject:corner];
      }
    }
    [codes addObject:@{@"value" : value, @"type" : name, @"corners" : corners}];
  }
  if (codes.count > 0) [self emitCodes:codes];
}

- (void)stopSession
{
  AVCaptureSession *session = _session;
  dispatch_async(_sessionQueue, ^{
    if (session.isRunning) [session stopRunning];
  });
}

#pragma mark - Rotation

- (void)applyPreviewRotation
{
  AVCaptureConnection *connection = _previewLayer.connection;
  if (connection == nil) return;
  if (@available(iOS 17.0, *)) {
    AVCaptureDeviceRotationCoordinator *coordinator = _rotationCoordinator;
    CGFloat angle = coordinator != nil ? coordinator.videoRotationAngleForHorizonLevelPreview : 90;
    if ([connection isVideoRotationAngleSupported:angle]) connection.videoRotationAngle = angle;
  } else if (connection.isVideoOrientationSupported) {
    connection.videoOrientation = AVCaptureVideoOrientationPortrait;
  }
}

/** Front captures are saved as the preview shows them: mirrored (the back camera never is). */
- (void)applyCaptureMirroring:(nullable AVCaptureConnection *)connection
{
  if (connection == nil || !connection.isVideoMirroringSupported) return;
  connection.automaticallyAdjustsVideoMirroring = NO;
  connection.videoMirrored = _input.device.position == AVCaptureDevicePositionFront;
}

- (void)applyCaptureRotation:(nullable AVCaptureConnection *)connection
{
  if (connection == nil) return;
  if (@available(iOS 17.0, *)) {
    AVCaptureDeviceRotationCoordinator *coordinator = _rotationCoordinator;
    CGFloat angle = coordinator != nil ? coordinator.videoRotationAngleForHorizonLevelCapture : 90;
    if ([connection isVideoRotationAngleSupported:angle]) connection.videoRotationAngle = angle;
  } else if (connection.isVideoOrientationSupported) {
    connection.videoOrientation = AVCaptureVideoOrientationPortrait;
  }
}

#pragma mark - Events

- (void)emitState:(NSString *)state message:(NSString *)message
{
  [self.eventSink onCameraState:state message:message minZoom:1 maxZoom:1 hasFlash:NO hasTorch:NO hasUltraWide:NO];
}

- (void)emitReadyWithMin:(CGFloat)minZoom max:(CGFloat)maxZoom hasFlash:(BOOL)hasFlash hasTorch:(BOOL)hasTorch hasUltraWide:(BOOL)hasUltraWide
{
  [self.eventSink onCameraState:@"ready" message:@"" minZoom:minZoom maxZoom:MAX(minZoom, maxZoom) hasFlash:hasFlash hasTorch:hasTorch hasUltraWide:hasUltraWide];
}

- (void)emitCodes:(NSArray<NSDictionary *> *)codes
{
  _hasCodes = codes.count > 0;
  NSMutableArray<AstryxCameraViewSeamCameraCodesEventCodesItem *> *items = [NSMutableArray arrayWithCapacity:codes.count];
  for (NSDictionary *code in codes) {
    NSMutableArray<AstryxCameraViewSeamCameraCodesEventCodesItemCornersItem *> *corners = [NSMutableArray new];
    for (NSValue *corner in code[@"corners"]) {
      CGPoint point = corner.CGPointValue;
      [corners addObject:[[AstryxCameraViewSeamCameraCodesEventCodesItemCornersItem alloc] initWithX:point.x y:point.y]];
    }
    [items addObject:[[AstryxCameraViewSeamCameraCodesEventCodesItem alloc] initWithValue:code[@"value"] ?: @"" type:code[@"type"] ?: @"" corners:corners]];
  }
  [self.eventSink onCodesScanned:items];
}

- (void)emitPhoto:(int32_t)requestId uri:(nullable NSString *)uri width:(CGFloat)width height:(CGFloat)height error:(nullable NSString *)error
{
  [self.eventSink onPhoto:requestId uri:uri ?: @"" width:width height:height error:error ?: @""];
}

@end

#if ASTRYX_TEST_SEAMS
@implementation AstryxCameraView (Testing)

+ (double)zoomForPinchScale:(double)scale startZoom:(double)startZoom minZoom:(double)minZoom maxZoom:(double)maxZoom
{
  return AstryxCameraPinchZoom(scale, startZoom, minZoom, maxZoom);
}

- (UIPinchGestureRecognizer *)pinchRecognizerForTesting
{
  return _pinch;
}

- (UITapGestureRecognizer *)tapRecognizerForTesting
{
  return _tap;
}

- (double)appliedZoomForTesting
{
  return _zoom;
}

- (void)setZoomRangeForTesting:(double)minZoom maxZoom:(double)maxZoom
{
  _minDisplayZoom = minZoom;
  _maxDisplayZoom = maxZoom;
}

@end
#endif

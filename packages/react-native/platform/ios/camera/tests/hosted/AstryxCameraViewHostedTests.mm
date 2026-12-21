// Copyright (c) Meta Platforms, Inc. and affiliates.

// Hosted XCTests of the camera view's seam and gestures (ios/camera/AstryxCameraView.mm), in the simulator's app host.
// The simulator has no camera, so these cover what runs without one: the pinch's zoom rule, the recognizers following
// their props, the `zoom` prop applied only when it changes (a pinch is never undone by a re-render), and the answers a
// camera that is not ready sends through the event sink, and the recording step rules (AstryxCameraRecordStartStep /
// StopStep: begin, wait for the microphone, a stop that drops a waiting take). Capture, focus and recording themselves
// need a device.
#import <XCTest/XCTest.h>

#import "../../AstryxCameraView.h"

/** Records every event the view sends. */
@interface AstryxCameraTestSink : NSObject <AstryxCameraViewEvents>
@property (nonatomic, strong) NSMutableArray<NSDictionary *> *events;
@end

@implementation AstryxCameraTestSink
- (instancetype)init
{
  if (self = [super init]) _events = [NSMutableArray new];
  return self;
}
- (void)onCameraState:(NSString *)state message:(NSString *)message minZoom:(double)minZoom maxZoom:(double)maxZoom hasFlash:(BOOL)hasFlash hasTorch:(BOOL)hasTorch hasUltraWide:(BOOL)hasUltraWide
{
  [_events addObject:@{@"event" : @"state", @"state" : state}];
}
- (void)onPhoto:(int32_t)requestId uri:(NSString *)uri width:(double)width height:(double)height error:(NSString *)error
{
  [_events addObject:@{@"event" : @"photo", @"requestId" : @(requestId), @"uri" : uri, @"error" : error}];
}
- (void)onCodesScanned:(NSArray<AstryxCameraViewSeamCameraCodesEventCodesItem *> *)codes
{
  [_events addObject:@{@"event" : @"codes", @"count" : @(codes.count)}];
}
- (void)onZoomChange:(double)zoom
{
  [_events addObject:@{@"event" : @"zoom", @"zoom" : @(zoom)}];
}
- (void)onTapToFocus:(double)x y:(double)y
{
  [_events addObject:@{@"event" : @"tap", @"x" : @(x), @"y" : @(y)}];
}
- (void)onRecording:(int32_t)requestId state:(NSString *)state uri:(NSString *)uri durationMs:(double)durationMs width:(double)width height:(double)height hasAudio:(BOOL)hasAudio stoppedBy:(NSString *)stoppedBy reason:(NSString *)reason error:(NSString *)error
{
  [_events addObject:@{@"event" : @"recording", @"requestId" : @(requestId), @"state" : state, @"reason" : reason, @"uri" : uri}];
}
@end

@interface AstryxCameraViewHostedTests : XCTestCase
@end

@implementation AstryxCameraViewHostedTests

- (void)testPinchZoomScalesFromItsStartWithinTheRange
{
  XCTAssertEqualWithAccuracy([AstryxCameraView zoomForPinchScale:2 startZoom:1 minZoom:0.5 maxZoom:10], 2, 1e-9);
  XCTAssertEqualWithAccuracy([AstryxCameraView zoomForPinchScale:1.5 startZoom:2 minZoom:0.5 maxZoom:10], 3, 1e-9);
  XCTAssertEqualWithAccuracy([AstryxCameraView zoomForPinchScale:0.25 startZoom:1 minZoom:0.5 maxZoom:10], 0.5, 1e-9, @"clamped at the ultra-wide");
  XCTAssertEqualWithAccuracy([AstryxCameraView zoomForPinchScale:40 startZoom:1 minZoom:0.5 maxZoom:10], 10, 1e-9, @"clamped at the top");
  XCTAssertEqualWithAccuracy([AstryxCameraView zoomForPinchScale:3 startZoom:1 minZoom:1 maxZoom:1], 1, 1e-9, @"a camera without zoom stays at 1");
  XCTAssertEqualWithAccuracy([AstryxCameraView zoomForPinchScale:0 startZoom:0 minZoom:0 maxZoom:0], 1, 1e-9, @"no range reported yet: 1");
}

- (void)testRecognizersFollowTheirProps
{
  AstryxCameraView *view = [[AstryxCameraView alloc] initWithFrame:CGRectMake(0, 0, 300, 400)];
  XCTAssertFalse(view.pinchRecognizerForTesting.enabled, @"off by default");
  XCTAssertFalse(view.tapRecognizerForTesting.enabled, @"off by default");
  XCTAssertFalse(view.pinchRecognizerForTesting.cancelsTouchesInView, @"never takes touches from React Native");
  view.isPinchToZoomEnabled = YES;
  [view didUpdateProps];
  XCTAssertTrue(view.pinchRecognizerForTesting.enabled);
  XCTAssertFalse(view.tapRecognizerForTesting.enabled);
  view.isTapToFocusEnabled = YES;
  view.isPinchToZoomEnabled = NO;
  [view didUpdateProps];
  XCTAssertFalse(view.pinchRecognizerForTesting.enabled);
  XCTAssertTrue(view.tapRecognizerForTesting.enabled);
}

- (void)testZoomAppliesOnlyWhenSet
{
  AstryxCameraView *view = [[AstryxCameraView alloc] initWithFrame:CGRectMake(0, 0, 300, 400)];
  XCTAssertEqualWithAccuracy(view.appliedZoomForTesting, 1, 1e-9);
  view.zoom = 2;
  [view didUpdateProps];
  XCTAssertEqualWithAccuracy(view.appliedZoomForTesting, 2, 1e-9);
  // Another prop changing (a re-render) leaves the applied zoom alone.
  view.torch = YES;
  [view didUpdateProps];
  XCTAssertEqualWithAccuracy(view.appliedZoomForTesting, 2, 1e-9);
  view.zoom = 0;
  [view didUpdateProps];
  XCTAssertEqualWithAccuracy(view.appliedZoomForTesting, 1, 1e-9, @"a zoom of 0 or less is 1");
}

- (void)testCommandsOnACameraThatIsNotReadyAnswerThroughTheSink
{
  AstryxCameraView *view = [[AstryxCameraView alloc] initWithFrame:CGRectMake(0, 0, 300, 400)];
  AstryxCameraTestSink *sink = [AstryxCameraTestSink new];
  view.eventSink = sink;
  [view takePhoto:7];
  [view focus:10 y:20];
  NSDictionary *photo = sink.events.firstObject;
  XCTAssertEqualObjects(photo[@"event"], @"photo");
  XCTAssertEqualObjects(photo[@"requestId"], @7);
  XCTAssertEqualObjects(photo[@"uri"], @"");
  XCTAssertEqualObjects(photo[@"error"], @"camera not ready");
  XCTAssertEqual(sink.events.count, 1u, @"focus on a camera that is not ready sends nothing");
}

- (void)testRecordingOnACameraThatIsNotReadyFailsThroughTheSink
{
  AstryxCameraView *view = [[AstryxCameraView alloc] initWithFrame:CGRectMake(0, 0, 300, 400)];
  AstryxCameraTestSink *sink = [AstryxCameraTestSink new];
  view.eventSink = sink;
  view.mode = AstryxCameraViewSeamModeVideo;
  [view didUpdateProps];
  [view startRecording:3 maxDurationMs:1000 maxFileSizeBytes:0];
  [view stopRecording];
  XCTAssertEqual(sink.events.count, 1u, @"one answer; stopping with nothing recording sends nothing");
  NSDictionary *answer = sink.events.firstObject;
  XCTAssertEqualObjects(answer[@"event"], @"recording");
  XCTAssertEqualObjects(answer[@"requestId"], @3);
  XCTAssertEqualObjects(answer[@"state"], @"failed");
  XCTAssertEqualObjects(answer[@"reason"], @"not-ready");
}

/**
 * A ready video-mode camera in an app that opted video's sound in, with the movie output in the session and no
 * microphone input yet (the first take after Allow).
 */
static AstryxCameraRecordState AstryxCameraTestReadyVideo(void)
{
  AstryxCameraRecordState state = {};
  state.ready = YES;
  state.videoMode = YES;
  state.hasMovieOutput = YES;
  state.microphoneUsable = YES;
  state.videoAudio = YES;
  return state;
}

- (void)testWithoutTheVideoAudioOptInEveryTakeBeginsMutedAndNeverNeedsTheMicrophone
{
  AstryxCameraRecordState state = AstryxCameraTestReadyVideo();
  state.videoAudio = NO;
  state.microphoneUsable = NO;
  XCTAssertEqual(AstryxCameraRecordStartStep(state, NO), AstryxCameraRecordStepBegin, @"sound asked, not opted in: a silent take, no microphone-required");
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepBegin);
  XCTAssertTrue(AstryxCameraTakeMuted(NO, NO));
  XCTAssertFalse(AstryxCameraTakeMuted(YES, NO));
  XCTAssertTrue(AstryxCameraTakeMuted(YES, YES));
  // The app's own Info.plist decides: the test host of these tests has no AstryxCameraVideoAudio.
  XCTAssertFalse(AstryxCameraVideoAudioOptedIn(NSBundle.mainBundle.infoDictionary));
}

- (void)testATakeWithSoundWaitsForTheMicrophoneAndAMutedTakeBeginsAtOnce
{
  AstryxCameraRecordState state = AstryxCameraTestReadyVideo();
  XCTAssertEqual(AstryxCameraRecordStartStep(state, NO), AstryxCameraRecordStepWait, @"sound wanted, microphone usable but not in the session");
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepBegin);
  state.hasMicrophoneInput = YES;
  XCTAssertEqual(AstryxCameraRecordStartStep(state, NO), AstryxCameraRecordStepBegin);
  state.applyingVideoMode = YES;
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepWait, @"an apply under way: wait for it");
  state = AstryxCameraTestReadyVideo();
  state.microphoneUsable = NO;
  XCTAssertEqual(AstryxCameraRecordStartStep(state, NO), AstryxCameraRecordStepFailMicrophoneRequired);
  state.hasMovieOutput = NO;
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepFailNotVideoMode);
  state = AstryxCameraTestReadyVideo();
  state.videoMode = NO;
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepFailNotVideoMode);
  state.ready = NO;
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepFailNotReady);
}

- (void)testAStopWhileATakeWaitsDropsItAndASecondStartIsRefusedOnlyWhileItWaits
{
  AstryxCameraRecordState state = AstryxCameraTestReadyVideo();
  state.waitingTake = YES;
  state.applyingVideoMode = YES;
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepFailAlreadyRecording);
  XCTAssertEqual(AstryxCameraRecordStopStep(state), AstryxCameraRecordStepCancelWaiting, @"the stop drops the waiting take");
  // Dropped: nothing waits any more, so a stop does nothing and a new take is taken again.
  state.waitingTake = NO;
  XCTAssertEqual(AstryxCameraRecordStopStep(state), AstryxCameraRecordStepNothing);
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepWait, @"still applying: a new take waits again");
}

- (void)testAStopEndsARunningRecordingAndDoesNothingWhenIdle
{
  AstryxCameraRecordState state = AstryxCameraTestReadyVideo();
  XCTAssertEqual(AstryxCameraRecordStopStep(state), AstryxCameraRecordStepNothing);
  state.recording = YES;
  XCTAssertEqual(AstryxCameraRecordStopStep(state), AstryxCameraRecordStepStopOutput);
  XCTAssertEqual(AstryxCameraRecordStartStep(state, YES), AstryxCameraRecordStepFailAlreadyRecording);
  state.hasMovieOutput = NO;
  XCTAssertEqual(AstryxCameraRecordStopStep(state), AstryxCameraRecordStepNothing);
}

@end

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudioRecorder on iOS: React Native's Turbo Native Module over
// AstryxAudioRecorderWork
// (AstryxAudioRecorderWork.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call
// to the seam's records, forwards it to the work and answers with the same payload; another engine links
// AstryxAudioRecorderWork without this file.

#import "AstryxAudioRecorderWork.h"
#import "AstryxAudioRecordingWriter.h"
#import <AstryxPlatform/AstryxFilesCache.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <AVFoundation/AVFoundation.h>
#import <React/RCTBridgeModule.h>
#import <UIKit/UIKit.h>
#import <os/log.h>

/**
 * React Native's Turbo Native Module: converts each call to the seam's records, forwards it to AstryxAudioRecorderWork
 * (on the work's queue, its method queue), and sends the work's events and results back as the payloads it always sent.
 */
@interface AstryxAudioRecorder : NativeAstryxAudioRecorderSpecBase <NativeAstryxAudioRecorderSpec, AstryxAudioRecorderModuleEvents>
@end

@implementation AstryxAudioRecorder {
  AstryxAudioRecorderWork *_work;
}

RCT_EXPORT_MODULE(AstryxAudioRecorder)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if (self = [super init]) {
    __weak AstryxAudioRecorder *weakSelf = self;
    _work = [[AstryxAudioRecorderWork alloc] initWithStorageNamespace:^NSString * {
      AstryxAudioRecorder *strongSelf = weakSelf;
      return strongSelf != nil ? AstryxStorageNamespaceForModule(strongSelf) : @"app";
    }];
    _work.eventSink = self;
  }
  return self;
}

- (dispatch_queue_t)methodQueue
{
  return _work.queue;
}

- (void)invalidate
{
  // React Native calls this on the module's method queue (the work's queue).
  [_work invalidate];
}

static AstryxSeamReject AstryxRecorderRejecter(RCTPromiseRejectBlock reject)
{
  return ^(NSString *code, NSString *message) {
    reject(code, message, nil);
  };
}

static NSDictionary *AstryxRecorderPayload(AstryxAudioRecorderSeamRecorderResult *result)
{
  return @{@"status" : result.status, @"reason" : result.reason, @"message" : result.message};
}

- (void)permission:(JS::NativeAstryxAudioRecorder::RecorderPermissionRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work permission:[[AstryxAudioRecorderSeamRecorderPermissionRequest alloc] initWithAsk:request.ask()]
      resolve:^(AstryxAudioRecorderSeamRecorderPermissionResult *result) {
        resolve(@{@"status" : result.status, @"state" : result.state, @"hasHardware" : @(result.hasHardware), @"reason" : result.reason, @"message" : result.message});
      }
       reject:AstryxRecorderRejecter(reject)];
}

- (void)start:(JS::NativeAstryxAudioRecorder::RecorderStartRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxAudioRecorderSeamRecorderStartRequest *typed = [[AstryxAudioRecorderSeamRecorderStartRequest alloc] initWithRecordingId:request.recordingId() ?: @""
                                                                                                                        format:request.format() ?: @""
                                                                                                                    sampleRate:request.sampleRate()
                                                                                                                      channels:request.channels()
                                                                                                                       bitRate:request.bitRate()
                                                                                                               levelIntervalMs:request.levelIntervalMs()];
  [_work start:typed
      resolve:^(AstryxAudioRecorderSeamRecorderStartResult *result) {
        resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message, @"uri" : result.uri, @"contentType" : result.contentType, @"input" : result.input});
      }
       reject:AstryxRecorderRejecter(reject)];
}

- (void)pause:(JS::NativeAstryxAudioRecorder::RecorderIdRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work pause:[[AstryxAudioRecorderSeamRecorderIdRequest alloc] initWithRecordingId:request.recordingId() ?: @""]
      resolve:^(AstryxAudioRecorderSeamRecorderResult *result) {
        resolve(AstryxRecorderPayload(result));
      }
       reject:AstryxRecorderRejecter(reject)];
}

- (void)resume:(JS::NativeAstryxAudioRecorder::RecorderIdRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work resume:[[AstryxAudioRecorderSeamRecorderIdRequest alloc] initWithRecordingId:request.recordingId() ?: @""]
      resolve:^(AstryxAudioRecorderSeamRecorderResult *result) {
        resolve(AstryxRecorderPayload(result));
      }
       reject:AstryxRecorderRejecter(reject)];
}

- (void)stop:(JS::NativeAstryxAudioRecorder::RecorderIdRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work stop:[[AstryxAudioRecorderSeamRecorderIdRequest alloc] initWithRecordingId:request.recordingId() ?: @""]
      resolve:^(AstryxAudioRecorderSeamRecorderStopResult *result) {
        resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message, @"uri" : result.uri, @"durationMs" : @(result.durationMs), @"contentType" : result.contentType, @"size" : @(result.size)});
      }
       reject:AstryxRecorderRejecter(reject)];
}

- (void)cancel:(JS::NativeAstryxAudioRecorder::RecorderIdRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work cancel:[[AstryxAudioRecorderSeamRecorderIdRequest alloc] initWithRecordingId:request.recordingId() ?: @""]
      resolve:^(AstryxAudioRecorderSeamRecorderResult *result) {
        resolve(AstryxRecorderPayload(result));
      }
       reject:AstryxRecorderRejecter(reject)];
}

#pragma mark - Events (AstryxAudioRecorderModuleEvents)

- (void)onLevel:(NSString *)recordingId level:(double)level peak:(double)peak db:(double)db durationMs:(double)durationMs
{
  [self emitOnLevel:@{@"recordingId" : recordingId, @"level" : @(level), @"peak" : @(peak), @"db" : @(db), @"durationMs" : @(durationMs)}];
}

- (void)onState:(NSString *)recordingId state:(NSString *)state reason:(NSString *)reason message:(NSString *)message durationMs:(double)durationMs input:(NSString *)input uri:(NSString *)uri contentType:(NSString *)contentType size:(double)size
{
  [self emitOnState:@{
    @"recordingId" : recordingId,
    @"state" : state,
    @"reason" : reason,
    @"message" : message,
    @"durationMs" : @(durationMs),
    @"input" : input,
    @"uri" : uri,
    @"contentType" : contentType,
    @"size" : @(size),
  }];
}

#pragma mark - TurboModule

- (facebook::react::ModuleConstants<JS::NativeAstryxAudioRecorder::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxAudioRecorder::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxAudioRecorder::Constants>({.version = [_work constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxAudioRecorderSpecJSI>(params);
}

@end

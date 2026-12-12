// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudio on iOS: React Native's Turbo Native Module over AstryxAudioWork
// (AstryxAudioWork.mm, the module's behaviour behind its engine-neutral seam protocol). It converts each call to the
// seam's records, forwards it to the work and answers with the same payload; another engine links AstryxAudioWork
// without this file.

#import "AstryxAudioLevels.h"
#import "AstryxAudioWork.h"
#import "AstryxAudioRegistry.h"
#import "AstryxMediaControls.h"
#import <AstryxPlatform/AstryxLogRedaction.h>
#import <AstryxPlatform/AstryxProjectNetworking.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <AVFoundation/AVFoundation.h>
#import <ImageIO/ImageIO.h>
#import <MediaPlayer/MediaPlayer.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <UIKit/UIKit.h>
#import <os/log.h>

/** A JavaScript queue as the seam's items. */
template <typename Items>
static NSArray<AstryxAudioSeamQueueItem *> *AstryxAudioQueueItems(const Items &items)
{
  NSMutableArray<AstryxAudioSeamQueueItem *> *out = [NSMutableArray arrayWithCapacity:items.size()];
  for (size_t i = 0; i < items.size(); i++) {
    auto item = items[i];
    [out addObject:[[AstryxAudioSeamQueueItem alloc] initWithUri:item.uri() ?: @"" title:item.title() ?: @"" artist:item.artist() ?: @"" album:item.album() ?: @"" artworkUri:item.artworkUri() ?: @""]];
  }
  return out;
}

/**
 * React Native's Turbo Native Module: converts each call to the seam's records, forwards it to AstryxAudioWork, and
 * turns the work's events and results back into the payloads the module always sent.
 */
/** Feature `drm`: JavaScript's license headers as the seam's records. */
template <typename Headers>
static NSArray<AstryxAudioSeamHeader *> *AstryxAudioHeaders(const Headers &headers)
{
  NSMutableArray<AstryxAudioSeamHeader *> *out = [NSMutableArray arrayWithCapacity:headers.size()];
  for (size_t i = 0; i < headers.size(); i++) [out addObject:[[AstryxAudioSeamHeader alloc] initWithName:headers[i].name() ?: @"" value:headers[i].value() ?: @""]];
  return out;
}

@interface AstryxAudio : NativeAstryxAudioSpecBase <NativeAstryxAudioSpec, AstryxAudioModuleEvents>
@end

@implementation AstryxAudio {
  AstryxAudioWork *_work;
}

RCT_EXPORT_MODULE(AstryxAudio)

@synthesize bundleManager = _bundleManager;

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

// AVPlayer, MPNowPlayingInfoCenter and the remote command center are used from the main queue.
- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (instancetype)init
{
  if (self = [super init]) {
    __weak AstryxAudio *weakSelf = self;
    _work = [[AstryxAudioWork alloc] initWithStorageNamespace:^NSString * {
      AstryxAudio *strongSelf = weakSelf;
      return strongSelf != nil ? AstryxStorageNamespaceForModule(strongSelf) : @"app";
    }];
    _work.eventSink = self;
  }
  return self;
}

- (void)invalidate
{
  [_work invalidate];
}

static AstryxSeamReject AstryxAudioRejecter(RCTPromiseRejectBlock reject)
{
  return ^(NSString *code, NSString *message) {
    reject(code, message, nil);
  };
}

- (NSNumber *)isBackgroundAvailable
{
  return @([_work isBackgroundAvailable]);
}

- (void)open:(JS::NativeAstryxAudio::AudioOpenRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  auto boxed = [](std::optional<bool> value) -> NSNumber * { return value.has_value() ? @(value.value()) : nil; };
  auto boxedNumber = [](std::optional<double> value) -> NSNumber * { return value.has_value() ? @(value.value()) : nil; };
  AstryxAudioSeamOpenRequest *typed = [[AstryxAudioSeamOpenRequest alloc] initWithPlayerId:request.playerId() ?: @""
                                                                                       uri:request.uri() ?: @""
                                                                                     title:request.title() ?: @""
                                                                                    artist:request.artist() ?: @""
                                                                                     album:request.album() ?: @""
                                                                                artworkUri:request.artworkUri() ?: @""
                                                                                background:request.background()
                                                                                nowPlaying:request.nowPlaying()
                                                                                      rate:request.rate()
                                                                              skipInterval:request.skipInterval()
                                                                                     video:boxed(request.video())
                                                                                    volume:boxedNumber(request.volume())
                                                                                   isMuted:boxed(request.isMuted())
                                                                                 isLooping:boxed(request.isLooping())
                                                                  resumesAfterInterruption:boxed(request.resumesAfterInterruption())
                                                                                     queue:request.queue().has_value() ? AstryxAudioQueueItems(request.queue().value()) : nil
                                                                                startIndex:boxedNumber(request.startIndex())
                                                                                repeatMode:request.repeatMode()
                                                                            remoteControls:request.remoteControls()
                                                                               contentType:request.contentType()
                                                                                maxBitrate:boxedNumber(request.maxBitrate())
                                                                                   drmType:request.drmType()
                                                                             drmLicenseUri:request.drmLicenseUri()
                                                                         drmCertificateUri:request.drmCertificateUri()
                                                                              drmContentId:request.drmContentId()
                                                                                drmHeaders:request.drmHeaders().has_value() ? AstryxAudioHeaders(request.drmHeaders().value()) : nil
                                                                                     cache:boxed(request.cache())
                                                                             forwardBuffer:boxedNumber(request.forwardBuffer())];
  [_work open:typed
      resolve:^(AstryxAudioSeamResult *result) {
        resolve(@{@"ok" : @(result.ok), @"reason" : result.reason, @"message" : result.message});
      }
       reject:AstryxAudioRejecter(reject)];
}

- (void)play:(JS::NativeAstryxAudio::AudioPlayerRequest &)request
{
  [_work play:[[AstryxAudioSeamPlayerRequest alloc] initWithPlayerId:request.playerId() ?: @""]];
}

- (void)pause:(JS::NativeAstryxAudio::AudioPlayerRequest &)request
{
  [_work pause:[[AstryxAudioSeamPlayerRequest alloc] initWithPlayerId:request.playerId() ?: @""]];
}

- (void)seek:(JS::NativeAstryxAudio::AudioSeekRequest &)request
{
  [_work seek:[[AstryxAudioSeamSeekRequest alloc] initWithPlayerId:request.playerId() ?: @"" position:request.position()]];
}

- (void)setRate:(JS::NativeAstryxAudio::AudioRateRequest &)request
{
  [_work setRate:[[AstryxAudioSeamRateRequest alloc] initWithPlayerId:request.playerId() ?: @"" rate:request.rate()]];
}

- (void)setVolume:(JS::NativeAstryxAudio::AudioVolumeRequest &)request
{
  [_work setVolume:[[AstryxAudioSeamVolumeRequest alloc] initWithPlayerId:request.playerId() ?: @"" volume:request.volume()]];
}

- (void)setMuted:(JS::NativeAstryxAudio::AudioMutedRequest &)request
{
  [_work setMuted:[[AstryxAudioSeamMutedRequest alloc] initWithPlayerId:request.playerId() ?: @"" isMuted:request.isMuted()]];
}

- (void)setLooping:(JS::NativeAstryxAudio::AudioLoopingRequest &)request
{
  [_work setLooping:[[AstryxAudioSeamLoopingRequest alloc] initWithPlayerId:request.playerId() ?: @"" isLooping:request.isLooping()]];
}

- (void)close:(JS::NativeAstryxAudio::AudioPlayerRequest &)request
{
  [_work close:[[AstryxAudioSeamPlayerRequest alloc] initWithPlayerId:request.playerId() ?: @""]];
}

- (void)levels:(JS::NativeAstryxAudio::AudioLevelsRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  NSNumber *bytes = request.bytes().has_value() ? @(request.bytes().value()) : nil;
  AstryxAudioSeamLevelsRequest *typed = [[AstryxAudioSeamLevelsRequest alloc] initWithRequestId:request.requestId() ?: @""
                                                                                            uri:request.uri() ?: @""
                                                                                     perSamples:request.perSamples()
                                                                                       progress:request.progress()
                                                                                          bytes:bytes
                                                                                    contentType:request.contentType()];
  [_work levels:typed
      resolve:^(AstryxAudioSeamLevelsResult *result) {
        resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message, @"levels" : result.levels, @"sampleRate" : @(result.sampleRate), @"count" : @(result.count)});
      }
       reject:AstryxAudioRejecter(reject)];
}

- (void)setAudioMode:(JS::NativeAstryxAudio::AudioModeRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxAudioSeamModeRequest *typed = [[AstryxAudioSeamModeRequest alloc] initWithInterruptionMode:request.interruptionMode() ?: @""
                                                                                 playsInSilentMode:request.playsInSilentMode()
                                                                                   allowsRecording:request.allowsRecording()
                                                                             routesThroughEarpiece:request.routesThroughEarpiece()];
  [_work setAudioMode:typed
              resolve:^(AstryxAudioSeamModeResult *result) {
                resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
              }
               reject:AstryxAudioRejecter(reject)];
}

- (void)getOutput:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work getOutput:^(AstryxAudioSeamOutputResult *output) {
    resolve(@{@"status" : output.status, @"reason" : output.reason, @"message" : output.message, @"kind" : output.kind, @"name" : output.name});
  }
            reject:AstryxAudioRejecter(reject)];
}

- (void)setQueue:(JS::NativeAstryxAudio::AudioQueueRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxAudioSeamQueueRequest *typed = [[AstryxAudioSeamQueueRequest alloc] initWithPlayerId:request.playerId() ?: @"" items:AstryxAudioQueueItems(request.items()) startIndex:request.startIndex() startPosition:request.startPosition()];
  [_work setQueue:typed
          resolve:^(AstryxAudioSeamQueueResult *result) {
            resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
          }
           reject:AstryxAudioRejecter(reject)];
}

- (void)skipTo:(JS::NativeAstryxAudio::AudioSkipRequest &)request
{
  [_work skipTo:[[AstryxAudioSeamSkipRequest alloc] initWithPlayerId:request.playerId() ?: @"" index:request.index()]];
}

- (void)next:(JS::NativeAstryxAudio::AudioPlayerRequest &)request
{
  [_work next:[[AstryxAudioSeamPlayerRequest alloc] initWithPlayerId:request.playerId() ?: @""]];
}

- (void)previous:(JS::NativeAstryxAudio::AudioPlayerRequest &)request
{
  [_work previous:[[AstryxAudioSeamPlayerRequest alloc] initWithPlayerId:request.playerId() ?: @""]];
}

- (void)selectTrack:(JS::NativeAstryxAudio::AudioTrackRequest &)request
{
  [_work selectTrack:[[AstryxAudioSeamTrackRequest alloc] initWithPlayerId:request.playerId() ?: @"" kind:request.kind() ?: @"" trackId:request.trackId() ?: @""]];
}

- (void)setMaxBitrate:(JS::NativeAstryxAudio::AudioBitrateRequest &)request
{
  [_work setMaxBitrate:[[AstryxAudioSeamBitrateRequest alloc] initWithPlayerId:request.playerId() ?: @"" bitrate:request.bitrate()]];
}

- (void)preload:(JS::NativeAstryxAudio::AudioPreloadRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work preload:[[AstryxAudioSeamPreloadRequest alloc] initWithUri:request.uri() ?: @""]
         resolve:^(AstryxAudioSeamCacheResult *result) {
           resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
         }
          reject:AstryxAudioRejecter(reject)];
}

- (void)cacheInfo:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work cacheInfo:^(AstryxAudioSeamCacheInfo *info) {
    resolve(@{@"status" : info.status, @"reason" : info.reason, @"message" : info.message, @"bytes" : @(info.bytes)});
  }
            reject:AstryxAudioRejecter(reject)];
}

- (void)clearCache:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work clearCache:^(AstryxAudioSeamCacheResult *result) {
    resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
  }
             reject:AstryxAudioRejecter(reject)];
}

- (void)setCacheLimit:(JS::NativeAstryxAudio::AudioCacheLimitRequest &)request
{
  [_work setCacheLimit:[[AstryxAudioSeamCacheLimitRequest alloc] initWithBytes:request.bytes()]];
}

- (void)setRepeatMode:(JS::NativeAstryxAudio::AudioRepeatRequest &)request
{
  [_work setRepeatMode:[[AstryxAudioSeamRepeatRequest alloc] initWithPlayerId:request.playerId() ?: @"" repeatMode:request.repeatMode() ?: @""]];
}

- (void)setNowPlaying:(JS::NativeAstryxAudio::AudioNowPlayingRequest &)request
{
  [_work setNowPlaying:[[AstryxAudioSeamNowPlayingRequest alloc] initWithPlayerId:request.playerId() ?: @"" title:request.title() ?: @"" artist:request.artist() ?: @"" album:request.album() ?: @"" artworkUri:request.artworkUri() ?: @""]];
}

- (void)cancelLevels:(JS::NativeAstryxAudio::AudioLevelsCancelRequest &)request
{
  [_work cancelLevels:[[AstryxAudioSeamLevelsCancelRequest alloc] initWithRequestId:request.requestId() ?: @""]];
}

- (void)appendLevelsBytes:(JS::NativeAstryxAudio::AudioLevelsBytesRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxAudioSeamLevelsBytesRequest *typed = [[AstryxAudioSeamLevelsBytesRequest alloc] initWithRequestId:request.requestId() ?: @"" base64:request.base64() ?: @""];
  [_work appendLevelsBytes:typed
                   resolve:^(AstryxAudioSeamLevelsBytesResult *result) {
                     resolve(@{@"status" : result.status, @"reason" : result.reason, @"message" : result.message});
                   }
                    reject:AstryxAudioRejecter(reject)];
}

#pragma mark - Events (AstryxAudioModuleEvents)

- (void)onState:(NSString *)playerId status:(NSString *)status position:(double)position duration:(double)duration buffered:(double)buffered rate:(double)rate reason:(NSString *)reason message:(NSString *)message volume:(NSNumber *)volume isMuted:(NSNumber *)isMuted isLooping:(NSNumber *)isLooping index:(NSNumber *)index queueLength:(NSNumber *)queueLength repeatMode:(NSString *)repeatMode
{
  NSMutableDictionary *event = [@{
    @"playerId" : playerId,
    @"status" : status,
    @"position" : @(position),
    @"duration" : @(duration),
    @"buffered" : @(buffered),
    @"rate" : @(rate),
    @"reason" : reason,
    @"message" : message,
  } mutableCopy];
  if (volume != nil) event[@"volume"] = volume;
  if (isMuted != nil) event[@"isMuted"] = isMuted;
  if (isLooping != nil) event[@"isLooping"] = isLooping;
  if (index != nil) event[@"index"] = index;
  if (queueLength != nil) event[@"queueLength"] = queueLength;
  if (repeatMode != nil) event[@"repeatMode"] = repeatMode;
  [self emitOnState:event];
}

- (void)onLevels:(NSString *)requestId levels:(NSArray<NSNumber *> *)levels fraction:(double)fraction
{
  [self emitOnLevels:@{@"requestId" : requestId, @"levels" : levels, @"fraction" : @(fraction)}];
}

- (void)onSession:(NSString *)type phase:(NSString *)phase shouldResume:(BOOL)shouldResume reason:(NSString *)reason outputKind:(NSString *)outputKind outputName:(NSString *)outputName
{
  [self emitOnSession:@{@"type" : type, @"phase" : phase, @"shouldResume" : @(shouldResume), @"reason" : reason, @"outputKind" : outputKind, @"outputName" : outputName}];
}

- (void)onTracks:(NSString *)playerId text:(NSArray<AstryxAudioSeamTrack *> *)text audio:(NSArray<AstryxAudioSeamTrack *> *)audio
{
  NSArray *(^rows)(NSArray<AstryxAudioSeamTrack *> *) = ^NSArray *(NSArray<AstryxAudioSeamTrack *> *tracks) {
    NSMutableArray *out = [NSMutableArray arrayWithCapacity:tracks.count];
    for (AstryxAudioSeamTrack *track in tracks) [out addObject:@{@"trackId" : track.trackId, @"label" : track.label, @"language" : track.language, @"selected" : @(track.selected)}];
    return out;
  };
  [self emitOnTracks:@{@"playerId" : playerId, @"text" : rows(text), @"audio" : rows(audio)}];
}

#pragma mark - TurboModule

- (facebook::react::ModuleConstants<JS::NativeAstryxAudio::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxAudio::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxAudio::Constants>({.version = [_work constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxAudioSpecJSI>(params);
}

@end

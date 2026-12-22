// Copyright (c) Meta Platforms, Inc. and affiliates.

// FairPlay Streaming for a player opened with `drm: {type: 'fairplay', …}` (AstryxAudio feature `drm`): an
// AVContentKeySession on the asset that, for each key request, fetches the app certificate (`certificateUri`, once),
// makes the SPC for the content id (`contentId`, else the key URI without its skd:// scheme), POSTs it to `licenseUri`
// with the app's headers and hands the answer (the CKC bytes) back to AVFoundation. Header values are never logged. A
// failure reaches `failed` once with the platform's message. FairPlay needs a device: the Simulator has no FairPlay.
#import <AVFoundation/AVFoundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxFairPlay : NSObject <AVContentKeySessionDelegate>

- (instancetype)initWithLicenseURL:(NSURL *)licenseURL
                    certificateURL:(NSURL *)certificateURL
                         contentId:(nullable NSString *)contentId
                           headers:(NSDictionary<NSString *, NSString *> *)headers
                            failed:(void (^)(NSString *message))failed;
- (instancetype)init NS_UNAVAILABLE;

/** Answers `asset`'s key requests (call before the asset loads). */
- (void)attachAsset:(AVURLAsset *)asset;

@end

NS_ASSUME_NONNULL_END

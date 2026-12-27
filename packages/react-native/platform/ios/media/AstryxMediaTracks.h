// Copyright (c) Meta Platforms, Inc. and affiliates.

// A player item's caption and audio-language tracks (AstryxAudio feature `tracks`): the legible and audible media
// selection groups, loaded once the asset can say, as {id, label, language, selected} rows, and the selection of one.
// A track's id is its option's index in the group's playable options; '' turns captions off. Until the app selects, the
// item follows the system's captions and language settings (AVPlayer's automatic media selection). No UIKit or React
// Native dependency (scripts/media-test-native-ios.sh compiles it alone).
#import <AVFoundation/AVFoundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxMediaTracks : NSObject

/** Starts loading `item`'s selection groups; `changed` runs on the main queue once they load and after each selection. */
- (instancetype)initWithItem:(AVPlayerItem *)item changed:(void (^)(void))changed;
- (instancetype)init NS_UNAVAILABLE;

/** {text: [...], audio: [...]}: each row {id, label, language, selected}; empty lists until the groups load. */
- (NSDictionary<NSString *, NSArray<NSDictionary *> *> *)payload;

/** Selects track `trackId` of `kind` (`text` | `audio`); '' turns captions off. NO for an unknown kind or id. */
- (BOOL)selectKind:(NSString *)kind trackId:(NSString *)trackId;

@end

/** One row for `option` (`selected` as given): the label is the option's display name in the current locale. */
FOUNDATION_EXPORT NSDictionary *AstryxMediaTrackRow(AVMediaSelectionOption *option, NSUInteger index, BOOL selected);

NS_ASSUME_NONNULL_END

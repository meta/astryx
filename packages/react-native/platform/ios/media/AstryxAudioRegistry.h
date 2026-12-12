// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudioRegistry: the one process-wide owner of what every runtime's AstryxAudio
// module shares. Main thread only.
//
// One AstryxAudio module exists per runtime (the app's, and one per project Astryx Preview runs), but the players'
// index for AstryxVideoView, the Now Playing card and the remote-command targets are one per process. The registry
// keeps them keyed by player and by the module (runtime) that owns the player:
//
// - Players by id, for AstryxVideoView (`playerForId:namespace:` — a view resolves only a player its own runtime's
//   module opened, so a Preview project's view naming the app's player id attaches nothing); `playerCount` over every
//   runtime decides when the shared AVAudioSession may be deactivated (only when no runtime has an open player).
// - Now Playing claims: a `nowPlaying` player that starts claims the card for its owner; the claim that started last is
//   current. Remote commands (installed once per process by the module, see AstryxAudio.mm) are dispatched to the current
//   claim's owner, never to a module instance directly, so a runtime's module going away removes no target. Releasing
//   the current claim (its player closes, or its runtime is invalidated) re-points the card to the claim that started
//   last among those left, whose owner is told to redraw it; with none left the caller clears the card.
// - A runtime's invalidation releases only that runtime's players and claims; the app runtime's state is never touched by
//   a project's teardown. Players and claims are keyed by owner as well as id, so a colliding or forged id from a
//   project neither replaces the app's player nor releases its claim.
// - Main thread only (asserted): the module's method queue, AstryxVideoView and the remote commands all run there.
#import <AVFoundation/AVFoundation.h>
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** Posted (main thread) when a player opens or closes; `object` is the player id. */
FOUNDATION_EXPORT NSNotificationName const AstryxAudioPlayersDidChangeNotification;

/**
 * The open player named `playerId`, whichever runtime opened it, or nil. For the process-wide questions only; a view
 * asks AstryxAudioPlayerForIdInNamespace with its own runtime's namespace.
 */
FOUNDATION_EXPORT AVPlayer *_Nullable AstryxAudioPlayerForId(NSString *playerId);
/**
 * The open player named `playerId` when the module that opened it serves the runtime namespace `ns` (`app`, or a
 * project's `preview-…`; AstryxStorageNamespace), else nil: the one lookup a view uses, so another runtime's player
 * under that id (the app's, from a Preview project) is never attached.
 */
FOUNDATION_EXPORT AVPlayer *_Nullable AstryxAudioPlayerForIdInNamespace(NSString *playerId, NSString *ns);

/** Picture in picture shows this player: leaving the app must not pause it. */
FOUNDATION_EXPORT void AstryxAudioSetPictureInPicture(NSString *playerId, BOOL active);

/** A remote command (lock screen, Control Center, headphones, CarPlay) as the registry dispatches it. */
typedef NS_ENUM(NSInteger, AstryxAudioRemoteCommand) {
  AstryxAudioRemoteCommandPlay = 0,
  AstryxAudioRemoteCommandPause,
  AstryxAudioRemoteCommandTogglePlayPause,
  /** `value`: the interval in seconds. */
  AstryxAudioRemoteCommandSkipForward,
  /** `value`: the interval in seconds. */
  AstryxAudioRemoteCommandSkipBackward,
  /** `value`: the position in seconds. */
  AstryxAudioRemoteCommandChangePosition,
  /** `value`: the rate. */
  AstryxAudioRemoteCommandChangeRate,
  /** The next item of the claim's queue. */
  AstryxAudioRemoteCommandNextTrack,
  /** The previous item (or the current one's start when more than 3 s in). */
  AstryxAudioRemoteCommandPreviousTrack,
};

/** A runtime's audio module, as the owner of its Now Playing claims. */
@protocol AstryxAudioNowPlayingOwner <NSObject>
/** Applies a remote command to one of its players; NO when it has no such player any more. */
- (BOOL)astryxRemoteCommand:(AstryxAudioRemoteCommand)command value:(double)value player:(NSString *)playerId;
/** Its `playerId` became the current Now Playing player because another claim was released: redraw the card. */
- (void)astryxNowPlayingResumed:(NSString *)playerId;
@end

@interface AstryxAudioRegistry : NSObject

@property (class, nonatomic, readonly) AstryxAudioRegistry *shared;

#pragma mark Players (every runtime)

/**
 * Registers `owner`'s player under `playerId` for the runtime namespace `ns` (the module's, AstryxStorageNamespace:
 * `app` or a project's). NO when another live owner holds that id (ids are chosen by JavaScript; a project may not
 * shadow the app's player — the first registration stays).
 */
- (BOOL)addPlayer:(AVPlayer *)player forId:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner namespace:(nullable NSString *)ns;
/** As `addPlayer:forId:owner:namespace:` with no namespace recorded: the player answers no view (`playerForId:namespace:` is nil for every namespace). */
- (BOOL)addPlayer:(AVPlayer *)player forId:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner;
/** Forgets `owner`'s player under `playerId`; another owner's player under that id is left alone. */
- (void)removePlayerForId:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner;
/**
 * The open player named `playerId`, whichever runtime opened it. For the process-wide questions only (the audio session,
 * the Now Playing card); never for a view, which asks `playerForId:namespace:`.
 */
- (nullable AVPlayer *)playerForId:(NSString *)playerId;
/** The open player named `playerId` when it was registered for the runtime namespace `ns`, else nil (AstryxVideoView's lookup). */
- (nullable AVPlayer *)playerForId:(NSString *)playerId namespace:(NSString *)ns;
/** Open players across every runtime. */
@property (nonatomic, readonly) NSUInteger playerCount;
- (void)setPictureInPicture:(BOOL)active forPlayer:(NSString *)playerId;
- (BOOL)isPictureInPicture:(NSString *)playerId;

#pragma mark Now Playing

/** `playerId` (owned by `owner`) starts or restarts: it becomes the current claim. */
- (void)claimNowPlaying:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner;
/**
 * Forgets `owner`'s claim for `playerId` (another owner's claim under the same id is left alone). YES when it was the
 * current one; then `nowPlayingPlayerId` is the claim re-pointed to (its owner has been told to redraw), or nil when none
 * is left and the caller clears the card.
 */
- (BOOL)releaseNowPlaying:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner;
/** Forgets every claim of `owner` (its runtime is invalidated); the same answer as `releaseNowPlaying:`. */
- (BOOL)releaseNowPlayingOwner:(id<AstryxAudioNowPlayingOwner>)owner;
/** The current claim's player, or nil. */
@property (nonatomic, readonly, nullable) NSString *nowPlayingPlayerId;
/** Whether `playerId` of `owner` is the current claim (the one that draws the card). */
- (BOOL)isNowPlaying:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner;
/** Sends `command` to the current claim's owner; NO when there is none (no such content). */
- (BOOL)dispatchRemoteCommand:(AstryxAudioRemoteCommand)command value:(double)value;

@end

NS_ASSUME_NONNULL_END

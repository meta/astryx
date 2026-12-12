// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxAudioRegistry.h. Main thread only (the module's method queue and AstryxVideoView are the main queue).
#import "AstryxAudioRegistry.h"

NSNotificationName const AstryxAudioPlayersDidChangeNotification = @"AstryxAudioPlayersDidChangeNotification";

AVPlayer *_Nullable AstryxAudioPlayerForId(NSString *playerId)
{
  return [AstryxAudioRegistry.shared playerForId:playerId];
}

AVPlayer *_Nullable AstryxAudioPlayerForIdInNamespace(NSString *playerId, NSString *ns)
{
  return [AstryxAudioRegistry.shared playerForId:playerId namespace:ns];
}

void AstryxAudioSetPictureInPicture(NSString *playerId, BOOL active)
{
  [AstryxAudioRegistry.shared setPictureInPicture:active forPlayer:playerId];
}

/** One Now Playing claim: a player and (weakly) the runtime's module that owns it. */
@interface AstryxAudioNowPlayingClaim : NSObject
@property (nonatomic, copy) NSString *playerId;
@property (nonatomic, weak, nullable) id<AstryxAudioNowPlayingOwner> owner;
@end

@implementation AstryxAudioNowPlayingClaim
@end

/** One open player, (weakly) the runtime's module that opened it, and that runtime's namespace (nil: none recorded). */
@interface AstryxAudioPlayerRecord : NSObject
@property (nonatomic, strong) AVPlayer *player;
@property (nonatomic, weak, nullable) id<AstryxAudioNowPlayingOwner> owner;
@property (nonatomic, copy, nullable) NSString *ns;
@end

@implementation AstryxAudioPlayerRecord
@end

#define AstryxAudioAssertMainThread() NSAssert(NSThread.isMainThread, @"AstryxAudioRegistry is main-thread only")

@implementation AstryxAudioRegistry {
  NSMutableDictionary<NSString *, AstryxAudioPlayerRecord *> *_players;
  NSMutableSet<NSString *> *_pictureInPicture;
  /** Claims in the order they started; the last is current. */
  NSMutableArray<AstryxAudioNowPlayingClaim *> *_claims;
}

+ (AstryxAudioRegistry *)shared
{
  static AstryxAudioRegistry *registry;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    registry = [AstryxAudioRegistry new];
  });
  return registry;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _players = [NSMutableDictionary new];
    _pictureInPicture = [NSMutableSet new];
    _claims = [NSMutableArray new];
  }
  return self;
}

#pragma mark - Players

- (BOOL)addPlayer:(AVPlayer *)player forId:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner
{
  return [self addPlayer:player forId:playerId owner:owner namespace:nil];
}

- (BOOL)addPlayer:(AVPlayer *)player forId:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner namespace:(nullable NSString *)ns
{
  AstryxAudioAssertMainThread();
  if (playerId.length == 0 || player == nil || owner == nil) return NO;
  AstryxAudioPlayerRecord *existing = _players[playerId];
  if (existing != nil && existing.owner != nil && existing.owner != owner) {
    NSLog(@"AstryxAudioRegistry: player id %@ is held by another runtime; not replaced", playerId);
    return NO;
  }
  AstryxAudioPlayerRecord *record = [AstryxAudioPlayerRecord new];
  record.player = player;
  record.owner = owner;
  record.ns = ns.length > 0 ? ns : nil;
  _players[playerId] = record;
  [NSNotificationCenter.defaultCenter postNotificationName:AstryxAudioPlayersDidChangeNotification object:playerId];
  return YES;
}

- (void)removePlayerForId:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner
{
  AstryxAudioAssertMainThread();
  if (playerId.length == 0) return;
  AstryxAudioPlayerRecord *existing = _players[playerId];
  if (existing == nil || (existing.owner != nil && existing.owner != owner)) return;
  [_players removeObjectForKey:playerId];
  [_pictureInPicture removeObject:playerId];
  [NSNotificationCenter.defaultCenter postNotificationName:AstryxAudioPlayersDidChangeNotification object:playerId];
}

- (nullable AVPlayer *)playerForId:(NSString *)playerId
{
  return playerId.length > 0 ? _players[playerId].player : nil;
}

- (nullable AVPlayer *)playerForId:(NSString *)playerId namespace:(NSString *)ns
{
  if (playerId.length == 0 || ns.length == 0) return nil;
  AstryxAudioPlayerRecord *record = _players[playerId];
  // A record with no namespace (registered through the namespace-less form) answers no view: fail closed.
  return record.ns != nil && [record.ns isEqualToString:ns] ? record.player : nil;
}

- (NSUInteger)playerCount
{
  return _players.count;
}

- (void)setPictureInPicture:(BOOL)active forPlayer:(NSString *)playerId
{
  if (playerId.length == 0) return;
  if (active) {
    [_pictureInPicture addObject:playerId];
  } else {
    [_pictureInPicture removeObject:playerId];
  }
}

- (BOOL)isPictureInPicture:(NSString *)playerId
{
  return playerId.length > 0 && [_pictureInPicture containsObject:playerId];
}

#pragma mark - Now Playing

/** Drops claims whose owner is gone (a module deallocated without invalidating), so a stale claim never draws. */
- (void)pruneClaims
{
  NSIndexSet *gone = [_claims indexesOfObjectsPassingTest:^BOOL(AstryxAudioNowPlayingClaim *claim, NSUInteger index, BOOL *stop) {
    return claim.owner == nil;
  }];
  [_claims removeObjectsAtIndexes:gone];
}

- (nullable AstryxAudioNowPlayingClaim *)currentClaim
{
  [self pruneClaims];
  return _claims.lastObject;
}

- (void)claimNowPlaying:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner
{
  AstryxAudioAssertMainThread();
  if (playerId.length == 0 || owner == nil) return;
  [self pruneClaims];
  NSUInteger existing = [_claims indexOfObjectPassingTest:^BOOL(AstryxAudioNowPlayingClaim *claim, NSUInteger index, BOOL *stop) {
    return [claim.playerId isEqualToString:playerId] && claim.owner == owner;
  }];
  AstryxAudioNowPlayingClaim *claim;
  if (existing != NSNotFound) {
    claim = _claims[existing];
    [_claims removeObjectAtIndex:existing];
  } else {
    claim = [AstryxAudioNowPlayingClaim new];
    claim.playerId = playerId;
    claim.owner = owner;
  }
  [_claims addObject:claim];
}

/** Removes the claims `test` selects; YES when the current one went, re-pointing to the new last claim. */
- (BOOL)releaseClaimsPassingTest:(BOOL (^)(AstryxAudioNowPlayingClaim *claim))test
{
  AstryxAudioAssertMainThread();
  AstryxAudioNowPlayingClaim *current = [self currentClaim];
  NSIndexSet *released = [_claims indexesOfObjectsPassingTest:^BOOL(AstryxAudioNowPlayingClaim *claim, NSUInteger index, BOOL *stop) {
    return test(claim);
  }];
  if (released.count == 0) return NO;
  [_claims removeObjectsAtIndexes:released];
  if (current == nil || ![released containsIndex:_claims.count + released.count - 1]) return NO;
  AstryxAudioNowPlayingClaim *next = _claims.lastObject;
  if (next != nil) [next.owner astryxNowPlayingResumed:next.playerId];
  return YES;
}

- (BOOL)releaseNowPlaying:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner
{
  if (playerId.length == 0 || owner == nil) return NO;
  return [self releaseClaimsPassingTest:^BOOL(AstryxAudioNowPlayingClaim *claim) {
    return claim.owner == owner && [claim.playerId isEqualToString:playerId];
  }];
}

- (BOOL)releaseNowPlayingOwner:(id<AstryxAudioNowPlayingOwner>)owner
{
  if (owner == nil) return NO;
  return [self releaseClaimsPassingTest:^BOOL(AstryxAudioNowPlayingClaim *claim) {
    return claim.owner == owner;
  }];
}

- (nullable NSString *)nowPlayingPlayerId
{
  return [self currentClaim].playerId;
}

- (BOOL)isNowPlaying:(NSString *)playerId owner:(id<AstryxAudioNowPlayingOwner>)owner
{
  AstryxAudioNowPlayingClaim *current = [self currentClaim];
  return current != nil && current.owner == owner && [current.playerId isEqualToString:playerId];
}

- (BOOL)dispatchRemoteCommand:(AstryxAudioRemoteCommand)command value:(double)value
{
  AstryxAudioNowPlayingClaim *current = [self currentClaim];
  id<AstryxAudioNowPlayingOwner> owner = current.owner;
  if (owner == nil) return NO;
  return [owner astryxRemoteCommand:command value:value player:current.playerId];
}

@end

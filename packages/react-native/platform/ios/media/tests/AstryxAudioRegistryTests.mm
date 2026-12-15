// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Behavioural test of AstryxAudioRegistry (ios/AstryxAudioRegistry.mm): the process-wide
// Now Playing and player ownership shared by every runtime's AstryxAudio module. It runs as a plain
// program on the Mac (scripts/test-native-ios.sh compiles it with the registry against Foundation and AVFoundation) —
// the registry has no UIKit, MediaPlayer or React Native dependency by design, so the ownership rules are testable
// without the app's XCTest target. Each scenario below is two runtimes (the app's module and a Preview project's).
#import "../AstryxAudioRegistry.h"

#import <AVFoundation/AVFoundation.h>
#import <Foundation/Foundation.h>

static int failures = 0;

#define EXPECT(condition, ...)                                                   \
  do {                                                                           \
    if (!(condition)) {                                                          \
      failures++;                                                                \
      NSLog(@"FAIL %s:%d: %@", __FILE__, __LINE__, [NSString stringWithFormat:__VA_ARGS__]); \
    }                                                                            \
  } while (0)

/** A runtime's module as the registry sees it: records every remote command and redraw it receives. */
@interface FakeRuntime : NSObject <AstryxAudioNowPlayingOwner>
@property (nonatomic, copy) NSString *name;
@property (nonatomic, strong) NSMutableArray<NSString *> *received;
@property (nonatomic, strong) NSMutableArray<NSString *> *resumed;
@property (nonatomic, strong) NSMutableSet<NSString *> *players;
@end

@implementation FakeRuntime
- (instancetype)initWithName:(NSString *)name
{
  if ((self = [super init])) {
    _name = [name copy];
    _received = [NSMutableArray new];
    _resumed = [NSMutableArray new];
    _players = [NSMutableSet new];
  }
  return self;
}
- (BOOL)astryxRemoteCommand:(AstryxAudioRemoteCommand)command value:(double)value player:(NSString *)playerId
{
  if (![_players containsObject:playerId]) return NO;
  [_received addObject:[NSString stringWithFormat:@"%@:%ld:%.0f", playerId, (long)command, value]];
  return YES;
}
- (void)astryxNowPlayingResumed:(NSString *)playerId
{
  [_resumed addObject:playerId];
}
/** What the module does on `open` + `play` of a `nowPlaying` player. */
- (void)openAndPlay:(NSString *)playerId in:(AstryxAudioRegistry *)registry
{
  [_players addObject:playerId];
  [registry addPlayer:[AVPlayer new] forId:playerId owner:self];
  [registry claimNowPlaying:playerId owner:self];
}
/** What the module's `teardown:` does. */
- (BOOL)close:(NSString *)playerId in:(AstryxAudioRegistry *)registry
{
  [_players removeObject:playerId];
  [registry removePlayerForId:playerId owner:self];
  return [registry releaseNowPlaying:playerId owner:self];
}
/** What the module's `invalidate` does: its own players, then its remaining claims. */
- (BOOL)invalidateIn:(AstryxAudioRegistry *)registry
{
  BOOL wasCurrent = NO;
  for (NSString *playerId in [_players copy]) {
    if ([self close:playerId in:registry]) wasCurrent = YES;
  }
  if ([registry releaseNowPlayingOwner:self]) wasCurrent = YES;
  return wasCurrent;
}
@end

static void testProjectTeardownKeepsTheAppsControls(void)
{
  AstryxAudioRegistry *registry = [AstryxAudioRegistry new];
  FakeRuntime *app = [[FakeRuntime alloc] initWithName:@"app"];
  FakeRuntime *project = [[FakeRuntime alloc] initWithName:@"project"];
  [app openAndPlay:@"audio-app-1" in:registry];
  [project openAndPlay:@"audio-prj-1" in:registry];
  EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-prj-1"], @"the player that started last draws the card: %@", registry.nowPlayingPlayerId);
  EXPECT(registry.playerCount == 2, @"two open players across runtimes: %lu", (unsigned long)registry.playerCount);

  // The project runtime is invalidated: the card goes back to the app's player, which is told to redraw it.
  BOOL wasCurrent = [project invalidateIn:registry];
  EXPECT(wasCurrent, @"the project's claim was the current one");
  EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-app-1"], @"re-pointed to the app's claim: %@", registry.nowPlayingPlayerId);
  EXPECT([app.resumed isEqualToArray:@[ @"audio-app-1" ]], @"the app's module redraws: %@", app.resumed);
  EXPECT(registry.playerCount == 1, @"the app's player stays open (the session is not deactivated): %lu", (unsigned long)registry.playerCount);
  EXPECT([registry isNowPlaying:@"audio-app-1" owner:app], @"the app's player draws the card");

  // A remote command (the targets are the process's) still reaches the app's runtime.
  EXPECT([registry dispatchRemoteCommand:AstryxAudioRemoteCommandPlay value:0], @"the play command is handled");
  EXPECT([registry dispatchRemoteCommand:AstryxAudioRemoteCommandSkipForward value:15], @"the skip command is handled");
  EXPECT([app.received isEqualToArray:(@[ @"audio-app-1:0:0", @"audio-app-1:3:15" ])], @"the app's module received them: %@", app.received);
  EXPECT(project.received.count == 0, @"the invalidated runtime receives nothing: %@", project.received);
}

static void testTheAppsTeardownNeverTouchesAProject(void)
{
  AstryxAudioRegistry *registry = [AstryxAudioRegistry new];
  FakeRuntime *app = [[FakeRuntime alloc] initWithName:@"app"];
  FakeRuntime *project = [[FakeRuntime alloc] initWithName:@"project"];
  [project openAndPlay:@"audio-prj-1" in:registry];
  [app openAndPlay:@"audio-app-1" in:registry];
  EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-app-1"], @"the app's player started last: %@", registry.nowPlayingPlayerId);
  // The app's player closes (the app's module stays): the project's player gets the card and its runtime redraws.
  EXPECT([app close:@"audio-app-1" in:registry], @"closing the current claim says so");
  EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-prj-1"], @"re-pointed to the project's claim: %@", registry.nowPlayingPlayerId);
  EXPECT([project.resumed isEqualToArray:@[ @"audio-prj-1" ]], @"the project's module redraws: %@", project.resumed);
  EXPECT([registry dispatchRemoteCommand:AstryxAudioRemoteCommandPause value:0], @"pause reaches the project");
  EXPECT([project.received isEqualToArray:@[ @"audio-prj-1:1:0" ]], @"%@", project.received);
}

static void testTheLastClaimClearsTheCardAndTheSession(void)
{
  AstryxAudioRegistry *registry = [AstryxAudioRegistry new];
  FakeRuntime *app = [[FakeRuntime alloc] initWithName:@"app"];
  [app openAndPlay:@"audio-app-1" in:registry];
  EXPECT([app close:@"audio-app-1" in:registry], @"the only claim was current");
  EXPECT(registry.nowPlayingPlayerId == nil, @"nothing left to re-point to (the module clears the card): %@", registry.nowPlayingPlayerId);
  EXPECT(registry.playerCount == 0, @"no open player in any runtime: the module may deactivate the session");
  EXPECT(![registry dispatchRemoteCommand:AstryxAudioRemoteCommandPlay value:0], @"no such content without a claim");
  EXPECT(app.resumed.count == 0, @"nothing to redraw: %@", app.resumed);
}

static void testRestartingAPlayerMovesItsClaimToTheFront(void)
{
  AstryxAudioRegistry *registry = [AstryxAudioRegistry new];
  FakeRuntime *app = [[FakeRuntime alloc] initWithName:@"app"];
  FakeRuntime *project = [[FakeRuntime alloc] initWithName:@"project"];
  [app openAndPlay:@"audio-app-1" in:registry];
  [project openAndPlay:@"audio-prj-1" in:registry];
  // The app's player plays again (a second `play`): it is current again, with one claim, not two.
  [registry claimNowPlaying:@"audio-app-1" owner:app];
  EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-app-1"], @"%@", registry.nowPlayingPlayerId);
  // Closing the project's (not current) player changes nothing and redraws nothing.
  EXPECT(![project close:@"audio-prj-1" in:registry], @"a non-current claim's release is not the current one");
  EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-app-1"], @"%@", registry.nowPlayingPlayerId);
  EXPECT(app.resumed.count == 0, @"no redraw for an unchanged owner: %@", app.resumed);
  // Closing the app's player now leaves nothing (the restart did not leave a second claim behind).
  EXPECT([app close:@"audio-app-1" in:registry], @"the current claim");
  EXPECT(registry.nowPlayingPlayerId == nil, @"%@", registry.nowPlayingPlayerId);
}

static void testADeallocatedOwnersClaimIsDropped(void)
{
  AstryxAudioRegistry *registry = [AstryxAudioRegistry new];
  FakeRuntime *app = [[FakeRuntime alloc] initWithName:@"app"];
  [app openAndPlay:@"audio-app-1" in:registry];
  @autoreleasepool {
    FakeRuntime *project = [[FakeRuntime alloc] initWithName:@"project"];
    [project openAndPlay:@"audio-prj-1" in:registry];
    EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-prj-1"], @"%@", registry.nowPlayingPlayerId);
    project = nil;
  }
  // The project's module went away without invalidating: its claim never draws or receives a command.
  EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-app-1"], @"the stale claim is pruned: %@", registry.nowPlayingPlayerId);
  EXPECT([registry dispatchRemoteCommand:AstryxAudioRemoteCommandTogglePlayPause value:0], @"dispatch reaches the live owner");
  EXPECT([app.received isEqualToArray:@[ @"audio-app-1:2:0" ]], @"%@", app.received);
}

static void testPlayersAndPictureInPictureAreSharedByRuntime(void)
{
  AstryxAudioRegistry *registry = [AstryxAudioRegistry new];
  FakeRuntime *project = [[FakeRuntime alloc] initWithName:@"project"];
  AVPlayer *player = [AVPlayer new];
  EXPECT([registry addPlayer:player forId:@"audio-prj-1" owner:project], @"a free id is registered");
  EXPECT([registry playerForId:@"audio-prj-1"] == player, @"a video view in any runtime finds the player by id");
  [registry setPictureInPicture:YES forPlayer:@"audio-prj-1"];
  EXPECT([registry isPictureInPicture:@"audio-prj-1"], @"picture in picture is recorded");
  [registry removePlayerForId:@"audio-prj-1" owner:project];
  EXPECT([registry playerForId:@"audio-prj-1"] == nil, @"closed");
  EXPECT(![registry isPictureInPicture:@"audio-prj-1"], @"closing forgets picture in picture");
  EXPECT(registry.playerCount == 0, @"%lu", (unsigned long)registry.playerCount);
}

static void testACollidingIdFromAnotherRuntimeNeverTouchesTheAppsPlayerOrClaim(void)
{
  AstryxAudioRegistry *registry = [AstryxAudioRegistry new];
  FakeRuntime *app = [[FakeRuntime alloc] initWithName:@"app"];
  FakeRuntime *project = [[FakeRuntime alloc] initWithName:@"project"];
  [app openAndPlay:@"audio-1" in:registry];
  AVPlayer *appsPlayer = [registry playerForId:@"audio-1"];
  // The project registers the same id: refused, the app's player stays in the index.
  EXPECT(![registry addPlayer:[AVPlayer new] forId:@"audio-1" owner:project], @"an id held by another runtime is refused");
  EXPECT([registry playerForId:@"audio-1"] == appsPlayer, @"the app's player is not replaced");
  // The project claims and then releases that id as its own: the app's claim is untouched.
  [registry claimNowPlaying:@"audio-1" owner:project];
  EXPECT([registry.nowPlayingPlayerId isEqualToString:@"audio-1"] && ![registry isNowPlaying:@"audio-1" owner:app], @"the project's own claim is current (it started last), not the app's");
  EXPECT([registry releaseNowPlaying:@"audio-1" owner:project], @"the project's own claim was current");
  EXPECT([registry isNowPlaying:@"audio-1" owner:app], @"the card is back with the app's claim: %@", registry.nowPlayingPlayerId);
  EXPECT([app.resumed isEqualToArray:@[ @"audio-1" ]], @"the app's module redraws: %@", app.resumed);
  EXPECT(![registry releaseNowPlaying:@"audio-1" owner:project], @"nothing of the project's left to release");
  // The project's teardown of that id removes nothing of the app's.
  [registry removePlayerForId:@"audio-1" owner:project];
  EXPECT([registry playerForId:@"audio-1"] == appsPlayer, @"the app's player stays after the project's teardown");
  EXPECT(registry.playerCount == 1, @"%lu", (unsigned long)registry.playerCount);
  EXPECT([registry dispatchRemoteCommand:AstryxAudioRemoteCommandPlay value:0], @"play reaches the app");
  EXPECT([app.received isEqualToArray:@[ @"audio-1:0:0" ]], @"%@", app.received);
  EXPECT(project.received.count == 0, @"%@", project.received);
}

/** Two hosts in one process: a video view resolves only a player its own runtime's module registered (by namespace). */
static void testAViewResolvesOnlyItsOwnRuntimesPlayer(void)
{
  AstryxAudioRegistry *registry = [AstryxAudioRegistry new];
  FakeRuntime *app = [[FakeRuntime alloc] initWithName:@"app"];
  FakeRuntime *project = [[FakeRuntime alloc] initWithName:@"project"];
  AVPlayer *appsPlayer = [AVPlayer new];
  EXPECT([registry addPlayer:appsPlayer forId:@"main" owner:app namespace:@"app"], @"the app opens `main`");
  // The app's view (its runtime is `app`) attaches it; a project's view naming the same id gets nothing.
  EXPECT([registry playerForId:@"main" namespace:@"app"] == appsPlayer, @"the app's view resolves its runtime's player");
  EXPECT([registry playerForId:@"main" namespace:@"preview-0123456789abcdef"] == nil, @"a project's view never sees the app's player");
  EXPECT([registry playerForId:@"main"] == appsPlayer, @"the process-wide question still finds it");
  // The app closes it and the project opens its own `main`: the roles swap by runtime, not by id.
  [registry removePlayerForId:@"main" owner:app];
  AVPlayer *projectsPlayer = [AVPlayer new];
  EXPECT([registry addPlayer:projectsPlayer forId:@"main" owner:project namespace:@"preview-0123456789abcdef"], @"the project opens `main`");
  EXPECT([registry playerForId:@"main" namespace:@"preview-0123456789abcdef"] == projectsPlayer, @"the project's view resolves its own");
  EXPECT([registry playerForId:@"main" namespace:@"app"] == nil, @"the app's view never shows a project's player");
  EXPECT([registry playerForId:@"main" namespace:@"preview-fedcba9876543210"] == nil, @"another project's view sees nothing either");
  // A player registered with no namespace (the namespace-less form) answers no view at all: fail closed.
  AVPlayer *anonymous = [AVPlayer new];
  EXPECT([registry addPlayer:anonymous forId:@"legacy" owner:app], @"registered without a namespace");
  EXPECT([registry playerForId:@"legacy" namespace:@"app"] == nil, @"no namespace recorded: no view resolves it");
  EXPECT([registry playerForId:@"legacy"] == anonymous, @"the process-wide question does");
  EXPECT([registry playerForId:@"main" namespace:@""] == nil, @"an empty namespace resolves nothing");
}

int main(void)
{
  @autoreleasepool {
    testProjectTeardownKeepsTheAppsControls();
    testTheAppsTeardownNeverTouchesAProject();
    testTheLastClaimClearsTheCardAndTheSession();
    testRestartingAPlayerMovesItsClaimToTheFront();
    testADeallocatedOwnersClaimIsDropped();
    testPlayersAndPictureInPictureAreSharedByRuntime();
    testACollidingIdFromAnotherRuntimeNeverTouchesTheAppsPlayerOrClaim();
    testAViewResolvesOnlyItsOwnRuntimesPlayer();
    if (failures == 0) {
      printf("AstryxAudioRegistryTests: PASS (8 scenarios)\n");
      return 0;
    }
    printf("AstryxAudioRegistryTests: FAIL (%d)\n", failures);
    return 1;
  }
}

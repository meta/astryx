// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAuthSessionService: AstryxAuthSession's work (web sign-in through
// ASWebAuthenticationSession or SFSafariViewController) behind its engine-neutral seam protocol, with no React Native
// dependency. React Native's Turbo Native Module (AstryxAuthSession.mm) holds one per runtime and forwards to it;
// another engine links AstryxAuthSessionService.mm and calls it directly.
#import <UIKit/UIKit.h>
#import "AstryxAuthSessionModule.h"

NS_ASSUME_NONNULL_BEGIN

/** Whether a sign-in sheet may be started in a scene in `state`: only foreground-active (ASWebAuthenticationSession's
 * `start` refuses while the app is still activating, under Control Center or behind a call banner). Pure (XCTest). */
FOUNDATION_EXPORT BOOL AstryxAuthMayPresentInState(UISceneActivationState state);

/**
 * Waits for a scene (nil: the application) to become foreground-active, main thread. Exactly one of the blocks runs, at
 * most once, and the wait then ends: `activated` on the scene's UISceneDidActivateNotification (the application's
 * UIApplicationDidBecomeActiveNotification for nil), `backgrounded` when it enters the background first, `disconnected`
 * when the scene goes away first. `stop` ends it with none of them run (the sign-in settled meanwhile). Never times out.
 */
@interface AstryxAuthActivationWait : NSObject
- (instancetype)initWithScene:(nullable UIScene *)scene activated:(dispatch_block_t)activated backgrounded:(dispatch_block_t)backgrounded disconnected:(dispatch_block_t)disconnected NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;
- (void)stop;
@end

/**
 * The controller a request's surface presents from (`rootTag` in the runtime's namespace `ns`), and who the sheets are
 * for (`owner`, the asking runtime's view-controller boundary; nil for the app).
 */
typedef UIViewController *_Nullable (^AstryxAuthSessionPresenterProvider)(NSNumber *_Nullable rootTag, NSString *_Nullable ns, UIViewController *_Nullable __autoreleasing *_Nullable owner);

/**
 * The module's work, behind the engine-neutral seam (AstryxAuthSessionModule). Main thread. One instance per runtime:
 * `namespaceProvider` answers that runtime's namespace (the callback goes only to the runtime that started the sign-in);
 * `presenterProvider` the controller a request's surface (its root tag) presents from, and who the sheets are for;
 * `keyWindowProvider` the foreground scene's key window, the sign-in sheet's anchor when its flight has none.
 */
@interface AstryxAuthSessionService : NSObject <AstryxAuthSessionModule>
- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
                        presenterProvider:(AstryxAuthSessionPresenterProvider)presenterProvider
                        keyWindowProvider:(UIWindow *_Nullable (^)(void))keyWindowProvider NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;

/** The runtime is going away: its own placeholder sheet and its own sign-in in flight end (settled `cancelled`). */
- (void)invalidate;

/**
 * Every URL the app is opened with, first: YES when it was the open Safari-view sign-in's callback (consumed: delivered,
 * or dropped as not this session's), NO for anything else. Main thread (hops there when called elsewhere).
 */
+ (BOOL)handleOpenURL:(NSURL *)url sourceApplication:(nullable NSString *)sourceApplication;
@end

NS_ASSUME_NONNULL_END

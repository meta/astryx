// Copyright (c) Meta Platforms, Inc. and affiliates.

// The open sign-in's claim on a URL the app is opened with. Public header of the core pod.
//
// The app's delegates make the call themselves, before anything else sees the URL: the scene delegate's
// `scene:openURLContexts:` hands on only `AstryxOpenURLUnclaimedContexts(contexts)`, and the app delegate's
// `application:openURL:options:` answers YES when `AstryxOpenURLClaimURL(url, sourceApplication)` does. The generated
// shell's classes do it (AstryxSceneDelegate, AstryxAppDelegate); a framework's adapter package writes both calls into
// the app's own SceneDelegate and AppDelegate when it generates them; a hand-made shell adds the same two lines. The claim itself is the
// registry's (AstryxPlatformRegistry.openURLClaimer, which the web pod sets): nothing registered means nothing claimed.
// Universal links and the cold-launch URLs (`connectionOptions`) need no call: a sign-in callback is never a universal
// link, and a cold launch has no sign-in open.
//
// Core changes no method of any class at run time: there is no interceptor to turn on.
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The registry's claim on `url` (NO without a claimer). Main thread; never logs the URL. */
FOUNDATION_EXPORT BOOL AstryxOpenURLClaimURL(NSURL *url, NSString *_Nullable sourceApplication);

/** `contexts` without the ones the claim swallows (each context's URL and `options.sourceApplication`). Main thread. */
FOUNDATION_EXPORT NSSet<UIOpenURLContext *> *AstryxOpenURLUnclaimedContexts(NSSet<UIOpenURLContext *> *contexts);

/**
 * Deprecated, read for one minor: the Info.plist key that used to turn on a load-time interceptor. It turns nothing on;
 * an app that still sets it to YES logs one fault at launch naming the two calls to make instead. Removed in 0.8.0.
 */
FOUNDATION_EXPORT NSString *const AstryxAuthClaimsOpenURLKey
    __attribute__((deprecated("the interceptor is gone: call AstryxOpenURLUnclaimedContexts from scene:openURLContexts: and AstryxOpenURLClaimURL from application:openURL:options:. Removed in 0.8.0.")));

/** Removed with the interceptor: an app's delegates call the claim themselves (see the file comment). */
FOUNDATION_EXPORT void AstryxOpenURLClaimInstallOnAppDelegateClass(Class cls)
    __attribute__((unavailable("removed: call AstryxOpenURLClaimURL first in the app delegate's application:openURL:options:")));
FOUNDATION_EXPORT void AstryxOpenURLClaimInstallOnSceneDelegateClass(Class cls)
    __attribute__((unavailable("removed: hand on AstryxOpenURLUnclaimedContexts(contexts) in the scene delegate's scene:openURLContexts:")));

NS_ASSUME_NONNULL_END

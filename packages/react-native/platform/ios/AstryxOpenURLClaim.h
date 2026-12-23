// Copyright (c) Meta Platforms, Inc. and affiliates.

// The registered claim on a URL the app is opened with. Public header of the core pod.
//
// The app's delegates make the call themselves, before anything else sees the URL: the scene delegate's
// `scene:openURLContexts:` hands on only `AstryxOpenURLUnclaimedContexts(contexts)`, and the app delegate's
// `application:openURL:options:` answers YES when `AstryxOpenURLClaimURL(url, sourceApplication)` does. The generated
// shell's classes do it (AstryxSceneDelegate, AstryxAppDelegate); a framework's adapter package writes both calls into
// the app's own SceneDelegate and AppDelegate when it generates them; a hand-made shell adds the same two lines. The claim itself is the
// registry's (AstryxPlatformRegistry.openURLClaimer, which the claiming capability sets): nothing registered means nothing claimed.
// Universal links and the cold-launch URLs (`connectionOptions`) need no call: a claimed URL answers a flow the running
// app started, so it is never a universal link or a cold-launch URL.
//
// Core changes no method of any class at run time: there is no interceptor to turn on.
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The registry's claim on `url` (NO without a claimer). Main thread; never logs the URL. */
FOUNDATION_EXPORT BOOL AstryxOpenURLClaimURL(NSURL *url, NSString *_Nullable sourceApplication);

/** `contexts` without the ones the claim swallows (each context's URL and `options.sourceApplication`). Main thread. */
FOUNDATION_EXPORT NSSet<UIOpenURLContext *> *AstryxOpenURLUnclaimedContexts(NSSet<UIOpenURLContext *> *contexts);


NS_ASSUME_NONNULL_END

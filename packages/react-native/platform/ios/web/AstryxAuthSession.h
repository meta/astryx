// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The web sign-in TurboModule (ASWebAuthenticationSession). See AstryxAuthSession.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxAuthSession : NSObject

/**
 * The app's scene (or app) delegate calls this first with every URL the app is opened with: YES when it was the open
 * Safari-view sign-in's callback (consumed: delivered, or dropped as not this session's), NO for anything else (pass it
 * on to RCTLinkingManager). Main thread. Swift without importing this pod:
 * `(NSClassFromString("AstryxAuthSession") as AnyObject?)?.perform(Selector(("astryx_handleOpenURL:sourceApplication:")), with: url, with: source)`.
 */
+ (BOOL)handleOpenURL:(NSURL *)url sourceApplication:(nullable NSString *)sourceApplication;
+ (nullable NSNumber *)astryx_handleOpenURL:(NSURL *)url sourceApplication:(nullable NSString *)sourceApplication;

@end

NS_ASSUME_NONNULL_END

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. React Native's answers to AstryxEngineHooks.h, installed at load: before any module
// call, and before the launch seeds that run on the main queue's first turn (AstryxCoreRegistrations.mm). They are
// React Native's own main-queue runner (it keeps the JavaScript thread serviced while the main queue runs the block)
// and its key-window lookup. Also the session configuration React Native's HTTP handler (RCTHTTPRequestHandler) makes
// its session from: React Native's own defaults with the app runtime's HTTP cache
// (AstryxAppReactNetworkingSessionConfiguration), through the provider React Native offers for it —
// NSURLCache.sharedURLCache stays the app's. An app that sets its own provider later replaces this one
// (AstryxProjectNetworking.h: AstryxAppHTTPCache).
#import "AstryxEngineHooks.h"
#import "AstryxProjectNetworking.h"

#import <React/RCTHTTPRequestHandler.h>
#import <React/RCTUtils.h>

@interface AstryxReactEngineHooks : NSObject
@end

@implementation AstryxReactEngineHooks

+ (void)load
{
  AstryxSetMainQueueSyncRunner(^(dispatch_block_t block) {
    RCTUnsafeExecuteOnMainQueueSync(block);
  });
  AstryxSetKeyWindowProvider(^UIWindow * {
    return RCTKeyWindow();
  });
  RCTSetCustomNSURLSessionConfigurationProvider(^NSURLSessionConfiguration * {
    return AstryxAppReactNetworkingSessionConfiguration();
  });
}

@end

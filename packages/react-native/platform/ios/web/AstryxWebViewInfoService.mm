// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebViewInfo: a constant-only TurboModule whose `version` is AstryxWebView's behaviour revision, so JavaScript
// knows which web view props this binary honours (src/web/features.ts), plus `channelIsolation`: WKUserScript installs
// `window.astryx` per frame and WKScriptMessageHandler names the frame, so the channel always tells frames apart here
// (Android claims it only with document-start scripts and WebMessageListener), and `pageProfile` (revision 9): whether
// the app's shared-store web views keep their data apart from its network cookie jar (iOS 17+).
#import "AstryxWebViewInfo.h"

#import <AstryxPlatform/AstryxProjectNetworking.h>

const double AstryxWebViewVersion = 1;

@implementation AstryxWebViewInfoService

- (AstryxWebViewInfoSeamConstants *)constants
{
  // `pageProfile` (revision 9): whether the app's page store is apart from its network cookie jar here (iOS 17+; before
  // 17 the pages fall back to the default store with no page storage — docs/architecture/web-storage-policy.md §2.6).
  return [[AstryxWebViewInfoSeamConstants alloc] initWithVersion:AstryxWebViewVersion channelIsolation:@YES pageProfile:@(AstryxPageDataStoreSupported())];
}

@end

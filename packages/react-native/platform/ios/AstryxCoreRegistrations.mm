// Copyright (c) Meta Platforms, Inc. and affiliates.

// What core itself registers with AstryxPlatformRegistry at load: the client certificate provider over its identity
// store (AstryxClientIdentityStore.mm), which the web view and project networking read (W2b's consent wraps it there).
// And what core seeds at launch: the process-wide records two modules' constants answer from — the safe area's window
// metrics and the accessibility settings — read on the main queue's first turn, before any JavaScript has run, so the
// first read from a JavaScript thread never waits for the main thread (never inside +load itself: UIKit is up by the
// first turn, and the records belong to the platform, not to a module instance — H10). And, on that same turn, the
// platform's own MetricKit subscriber when the app opted in (Info.plist AstryxDailyMetrics = YES; AstryxDailyMetrics.mm:
// added beside any the app adds, never replacing one), so it is in place before MetricKit delivers the payloads waiting
// at launch.
#import "AstryxPlatformRegistry.h"
#import "AstryxAccessibilitySettings.h"
#import "AstryxClientIdentityStore.h"
#import "AstryxDailyMetrics.h"
#import "AstryxSafeArea.h"

@interface AstryxCoreCertificateProvider : NSObject <AstryxClientCertificateProvider>
@end

@implementation AstryxCoreCertificateProvider

+ (void)load
{
  if (AstryxPlatformRegistry.shared.clientCertificateProvider == nil) {
    AstryxPlatformRegistry.shared.clientCertificateProvider = [AstryxCoreCertificateProvider new];
  }
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxAccessibilitySettingsSeedRecord();
    AstryxSafeAreaSeedRecord();
    AstryxDailyMetricsStartSubscriber();
  });
}

- (nullable NSURLCredential *)credentialForHost:(NSString *)host namespace:(NSString *)ns
{
  return AstryxIdentityCredentialForHost(ns, host);
}

@end

// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxAppRuntimeIdentity: the app's own runtime (namespace `app`) presenting a client identity (the Android twin is
// android/…/identity/AstryxAppRuntimeIdentity.kt, the bool resource astryx_app_runtime_identity). Off unless the app's Info.plist declares
// `AstryxAppRuntimeClientIdentity` = YES (Bool); nothing in JavaScript can turn it on.
//
// - Binding: AstryxClientIdentity.bindToHosts refuses `app` with `unsupported` unless enabled
//   (AstryxClientIdentityServesNamespace); the host rules are the same as a project's (AstryxIdentityHostMatches decides
//   at the handshake).
// - Presenting: React Native builds the app runtime's RCTNetworking from its default handlers plus the modules codegen
//   lists for RCTURLRequestHandler (this package's codegenConfig names AstryxAppRuntimeHTTPRequestHandler). The handler
//   reads its runtime's namespace from the runtime's bundle URL (AstryxStorageNamespaceForBundleURL, the same rule every
//   module uses: since W2 a runtime the project host did not register is `app`) and serves http(s) only for `app` with the key set. It sends
//   through AstryxProjectHTTPRequestHandler for `app`: the shared cookie jar, URL cache and credential store, as
//   RCTHTTPRequestHandler uses them, plus the client-certificate challenge (AstryxIdentityCredentialForHost).
// - Identity changes: AstryxProjectNetworkingIdentityChanged replaces the `app` handler's session too (enabled only), so
//   a connection pooled before a binding does not carry on without the certificate.
// - AstryxFiles downloads present the namespace's identity for a bound host, the app's when enabled (AstryxFiles.mm).
// - Not covered: the app runtime's WebSockets (React Native's socket provider hook carries no protocols for the app's
//   own module) present no identity.
#import "AstryxAppRuntimeIdentity.h"
#import "AstryxProjectNetworking.h"
#import "AstryxStorageNamespace.h"

#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import <React/RCTURLRequestHandler.h>
#import <ReactCommon/RCTTurboModule.h>

static NSString *const AstryxAppRuntimeClientIdentityKey = @"AstryxAppRuntimeClientIdentity";

BOOL AstryxAppRuntimeClientIdentityEnabled(void)
{
  static BOOL enabled;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    id value = [NSBundle.mainBundle objectForInfoDictionaryKey:AstryxAppRuntimeClientIdentityKey];
    // A Bool only (a plist <true/>): a string or number that merely reads as true does not count.
    enabled = [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID() && [value boolValue];
  });
  return enabled;
}

BOOL AstryxClientIdentityServesNamespace(NSString *ns)
{
  if (ns.length == 0) return NO;
  if ([ns isEqualToString:@"app"]) return AstryxAppRuntimeClientIdentityEnabled();
  return YES;
}

@interface AstryxAppRuntimeHTTPRequestHandler () <RCTURLRequestHandler, RCTTurboModule>
@end

@implementation AstryxAppRuntimeHTTPRequestHandler {
  /** The `app` handler, made on first use once the runtime is known to be `app` with the key set; nil otherwise. */
  AstryxProjectHTTPRequestHandler *_inner;
  /** 0 undecided, 1 serves (`app`, enabled), -1 never serves in this runtime. */
  int _serves;
}

@synthesize moduleRegistry = _moduleRegistry;
@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE()

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

/** Decided once per runtime from its bundle URL (never from a request or from JavaScript). */
- (BOOL)serves
{
  @synchronized(self) {
    if (_serves == 0) {
      NSString *ns = AstryxStorageNamespaceForModule(self);
      BOOL app = [ns isEqualToString:@"app"] && AstryxAppRuntimeClientIdentityEnabled();
      _serves = app ? 1 : -1;
      if (app) {
        _inner = [[AstryxProjectHTTPRequestHandler alloc] initWithNamespace:ns];
        [(id<RCTBridgeModule>)_inner setModuleRegistry:_moduleRegistry];
      }
    }
    return _serves == 1;
  }
}

- (BOOL)canHandleRequest:(NSURLRequest *)request
{
  NSString *scheme = request.URL.scheme.lowercaseString;
  if (![scheme isEqualToString:@"http"] && ![scheme isEqualToString:@"https"]) return NO;
  return [self serves];
}

/** Above RCTHTTPRequestHandler (0): RCTNetworking picks the highest-priority handler that takes the request. */
- (float)handlerPriority
{
  return 1;
}

- (id)sendRequest:(NSURLRequest *)request withDelegate:(id<RCTURLRequestDelegate>)delegate
{
  if (![self serves]) return nil;
  return [(id<RCTURLRequestHandler>)_inner sendRequest:request withDelegate:delegate];
}

- (void)cancelRequest:(id)requestToken
{
  if (_inner != nil) [(id<RCTURLRequestHandler>)_inner cancelRequest:requestToken];
}

- (void)invalidate
{
  id inner = _inner;
  if ([inner respondsToSelector:@selector(invalidate)]) [inner invalidate];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  // Native-only (RCTNetworking's handler list), as React Native's own RCTHTTPRequestHandler: no JavaScript surface.
  return nullptr;
}

@end

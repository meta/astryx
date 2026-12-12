// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The app's own runtime presenting a client identity (iOS), declared by the app in its
// Info.plist. See AstryxAppRuntimeIdentity.mm.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Whether the app declared `AstryxAppRuntimeClientIdentity` (Bool) YES in its Info.plist: the app's own runtime (storage
 * namespace `app`) may then bind its client identities to hosts and present them (AstryxAppRuntimeHTTPRequestHandler).
 * Absent, or anything but a true Bool: NO. Read once per process. Not reachable from JavaScript or a Preview project:
 * the key lives in the app's own package. The one entry point a later `AstryxRegisterAppRuntime()` folds in.
 */
FOUNDATION_EXPORT BOOL AstryxAppRuntimeClientIdentityEnabled(void);

/** Whether client identities may be bound and presented in `ns`: every project namespace, and `app` only when enabled. */
FOUNDATION_EXPORT BOOL AstryxClientIdentityServesNamespace(NSString *ns);

/**
 * React Native's HTTP request handler for the app's own runtime, registered with React Native's codegen
 * (`modulesConformingToProtocol.RCTURLRequestHandler`), so every runtime's RCTNetworking lists it. It takes a request
 * only when its runtime's namespace (AstryxStorageNamespaceForBundleURL over the runtime's bundle URL) is `app` and the
 * app declared the key; then it ranks above RCTHTTPRequestHandler and sends through AstryxProjectHTTPRequestHandler for
 * `app` (the app's shared cookie jar, as RCTHTTPRequestHandler uses; a client-certificate challenge answered with the
 * identity bound to that host). Everywhere else (a Preview project, the project host's own runtime, an app without the
 * key) it takes nothing and React Native's handlers work as usual.
 */
@interface AstryxAppRuntimeHTTPRequestHandler : NSObject
@end

NS_ASSUME_NONNULL_END

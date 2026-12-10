// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCapabilityGate: one call a module makes before it serves a capability to a runtime namespace (W2b, the Preview
// boundary). It reads AstryxPlatformRegistry.capabilityPolicy: no policy (an app without the Preview pod) or the app's
// own namespace allows; Allow allows; Deny refuses and reports `blocked`; Ask shows the policy's consent sheet (once per
// namespace + capability: the policy remembers the answer) and refuses with `consent-refused` when declined.
// The capability names are the JavaScript ones (the preview package's src/policy.ts `PreviewCapability`).
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** Capability names (the JS `PreviewCapability` strings). */
FOUNDATION_EXPORT NSString *const AstryxCapabilityCamera;
FOUNDATION_EXPORT NSString *const AstryxCapabilityClipboardRead;
FOUNDATION_EXPORT NSString *const AstryxCapabilityClipboardWrite;
FOUNDATION_EXPORT NSString *const AstryxCapabilityClientIdentity;
FOUNDATION_EXPORT NSString *const AstryxCapabilitySignIn;

/** The reason token a module answers for a refused call (the existing `not-allowed`). */
FOUNDATION_EXPORT NSString *const AstryxCapabilityNotAllowed;

/**
 * Decides `capability` for namespace `ns` and, when the policy asks, waits for the person. `done(allowed)` runs once, on
 * the main thread. A refusal has already been reported to the namespace's owner when `done(NO)` runs.
 */
FOUNDATION_EXPORT void AstryxCapabilityRequest(NSString *capability, NSString *ns, void (^done)(BOOL allowed));

/**
 * As AstryxCapabilityRequest, for one scope of the capability: the sheet shows `detail` and the answer covers `scope`
 * only (another scope asks again), e.g. client identity for one set of hosts.
 */
FOUNDATION_EXPORT void AstryxCapabilityRequestScoped(NSString *capability, NSString *ns, NSString *scope, NSString *detail, void (^done)(BOOL allowed));

/** Whether `capability` is allowed for `ns` without asking (no sheet; Ask and Deny answer NO; nothing is reported). */
FOUNDATION_EXPORT BOOL AstryxCapabilityAllowedWithoutAsking(NSString *capability, NSString *ns);

/**
 * Whether `capability` is refused for `ns` outright (the decision is Deny); a refusal is reported (`blocked`). For the
 * methods of a consent capability that never ask (they work on what the namespace already holds once allowed).
 */
FOUNDATION_EXPORT BOOL AstryxCapabilityBlocked(NSString *capability, NSString *ns);

/**
 * Whether `capability` may be used for `ns` without asking — Allow, or a consent already given (nothing is shown or
 * reported). For uses that cannot ask, such as a connection presenting a client certificate.
 */
FOUNDATION_EXPORT BOOL AstryxCapabilityGranted(NSString *capability, NSString *ns);

NS_ASSUME_NONNULL_END

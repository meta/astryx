// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPlatformRegistry: the one place the platform's capabilities meet without depending on each other (public header
// of the Core subspec, Objective-C only so Swift and every capability can import it). Core owns it; a capability
// (ios/web, ios/preview, …; its AstryxPlatform/<Capability> subspec) sets or adds its handler when it loads, and core or
// another capability reads it. A capability never imports another.
//
// - Namespace clearers (many): each pod's stores for one runtime namespace; `clearNamespace:` runs every one.
// - clientCertificateProvider (one): the client certificate a namespace presents to a host (mutual TLS), whether a
//   namespace presents any, and clearing a namespace's certificates. Every certificate lookup of the platform (project
//   networking, images, files, web views, WebSockets, storage clears) goes through it, by the functions below; nil: no
//   certificate anywhere (no namespace presents one, nothing to clear).
// - externalLinkHandler (one): opens a link a Preview project's page sends outside the app, behind the project's
//   Linking gate; the Preview pod sets it, the web view reads it (nil: links from a project runtime are dropped).
// - namespaceForView (one): the runtime namespace a component view belongs to (a Preview project's), found from its
//   surface; the Preview pod sets it (nil: every view is the app's).
// - openURLClaimer (one): a registered claimant's claim on a URL the app is opened with (YES: swallow it — delivered or
//   deliberately dropped); the capability that claims opened URLs sets it (nil: nothing claimed), the app's delegates
//   call it through AstryxOpenURLClaim.h.
// - previewHostsLive (one): whether any project host view is alive in the process (main thread); the Preview pod sets it
//   (nil: none, as in a standalone app). The web view presents the app's identity only when none is.
// - sealedAssetData (one): a sealed Preview project's own in-memory file for an `astryx-sealed://` asset URL (contract
//   e2); the Preview pod sets it, AstryxIconView reads it (nil: a sealed mask draws nothing).
// - component revisions (many): each pod's native components and their behaviour revisions (AstryxPlatformInfo).
// - capabilityPolicy (one): the Preview boundary's decision and consent per capability (W2b); nil allows everything
//   (the app runtime, an app without the Preview pod).
//
// Replacing a single handler (the properties below) with a different non-nil one logs a fault in Debug builds: last one
// wins, but two pods claiming one seam is a setup mistake to see.
//
// Threading: every property and method is safe from any thread (atomic); handlers run on the caller's thread unless
// their own contract says otherwise (consent completions run on the main thread).
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

typedef NS_ENUM(NSInteger, AstryxCapabilityDecision) {
  AstryxCapabilityDecisionAllow = 0,
  AstryxCapabilityDecisionAsk = 1,
  AstryxCapabilityDecisionDeny = 2,
};

/** The Preview boundary (W2b): a decision per capability and namespace, and the consent sheet naming the origin. */
@protocol AstryxCapabilityPolicy <NSObject>
- (AstryxCapabilityDecision)decideCapability:(NSString *)capability namespace:(NSString *)ns;
/** Shows the consent sheet; `completion` runs once, on the main thread. */
- (void)requestConsentForCapability:(NSString *)capability
                          namespace:(NSString *)ns
                             origin:(NSString *)origin
                        displayName:(NSString *)displayName
                         completion:(void (^)(BOOL granted))completion;
@optional
/**
 * A use the policy refused (W2b): `reason` is `blocked` (the decision is Deny) or `consent-refused` (the person said no,
 * now or earlier). The policy reports it to whoever owns `ns` (the project host's `onPreviewCapabilityDenied`). Any
 * thread. `origin` and `displayName` passed as '' to `requestConsent…` mean "the policy's own record for `ns`".
 */
- (void)capabilityDenied:(NSString *)capability namespace:(NSString *)ns reason:(NSString *)reason;
/**
 * Whether `capability` is usable for `ns` without asking: Allow, or a consent the person already gave. For uses that
 * cannot show a sheet (a TLS client-certificate challenge). A policy without it: Allow only.
 */
- (BOOL)hasGrantedCapability:(NSString *)capability namespace:(NSString *)ns;
/**
 * A consent for one scope of `capability` (e.g. a client certificate for one set of hosts): the sheet adds `detail`, and the
 * answer is remembered for `capability` + `scope` only. A policy without it asks as `requestConsentForCapability…`.
 */
- (void)requestConsentForCapability:(NSString *)capability
                          namespace:(NSString *)ns
                              scope:(NSString *)scope
                             detail:(NSString *)detail
                         completion:(void (^)(BOOL granted))completion;
@end

/** The client certificates of every runtime namespace: what each presents to a host for mutual TLS. */
@protocol AstryxClientCertificateProvider <NSObject>
/** The credential `ns` presents to `host`, or nil for none. */
- (nullable NSURLCredential *)credentialForHost:(NSString *)host namespace:(NSString *)ns;
/** The same for a CFStream / SocketRocket TLS setting: the SecIdentity first, then intermediates; nil without one. */
- (nullable NSArray *)streamCertificatesForHost:(NSString *)host namespace:(NSString *)ns;
/** Whether `ns` presents certificates at all (a namespace that does not is never asked `credentialForHost:`). */
- (BOOL)presentsInNamespace:(NSString *)ns;
/** Deletes every certificate of `ns`. */
- (void)removeCertificatesForNamespace:(NSString *)ns;
@end

/** Clears one runtime namespace's data in one pod's stores. */
typedef void (^AstryxNamespaceClearer)(NSString *ns);
/** Opens `url` outside the app for namespace `ns` behind the project's Linking gate; `done(nil, nil)` when it opened. */
typedef void (^AstryxExternalLinkHandler)(NSString *ns, NSURL *_Nullable url, void (^done)(NSString *_Nullable code, NSString *_Nullable message));
/** The runtime namespace `view` belongs to, or nil for the app's. */
typedef NSString *_Nullable (^AstryxNamespaceForView)(UIView *view);
/**
 * A registered claimant's claim on `url` (the app was opened with it; `sourceApplication` from the open options, nil when
 * the system gave none): YES when the URL belongs to the claimant and must not go on (delivered, or dropped as not its
 * own), NO to pass it on unchanged. Main thread.
 */
typedef BOOL (^AstryxOpenURLClaimer)(NSURL *url, NSString *_Nullable sourceApplication);
/** Whether any project host view is alive in this process (main thread). */
typedef BOOL (^AstryxPreviewHostsLiveCheck)(void);
/**
 * A sealed Preview project's own file for `url` (an `astryx-sealed://project/<path>` asset URL, contract e2), from that
 * project's in-memory files only, or nil. Never a fetch, never another project's or the app's files. A stateless
 * resolver: the slot holds no data, so a torn-down project resolves to nothing (there is nothing to clear here).
 */
typedef NSData *_Nullable (^AstryxSealedAssetData)(NSString *ns, NSURL *url);


@interface AstryxPlatformRegistry : NSObject

@property (class, nonatomic, readonly) AstryxPlatformRegistry *shared;

@property (atomic, strong, nullable) id<AstryxCapabilityPolicy> capabilityPolicy;
@property (atomic, strong, nullable) id<AstryxClientCertificateProvider> clientCertificateProvider;
@property (atomic, copy, nullable) AstryxExternalLinkHandler externalLinkHandler;
@property (atomic, copy, nullable) AstryxNamespaceForView namespaceForView;
/**
 * TEST PROBE, NOT API (ios/app/AstryxTestProbes.h, `-astryxForceProjectNamespace`): a project namespace every view the
 * resolver gives the app resolves to instead. Restrict-only: a view the resolver gives a project keeps it; without a
 * resolver, every view resolves to it. nil (the default) leaves `namespaceForView` as registered.
 */
@property (atomic, copy, nullable) NSString *forcedNamespaceForAppViews;
@property (atomic, copy, nullable) AstryxOpenURLClaimer openURLClaimer;
@property (atomic, copy, nullable) AstryxPreviewHostsLiveCheck previewHostsLive;
/** The Preview pod's sealed-asset lookup (AstryxIconView draws a sealed project's masks through it); nil without the pod. */
@property (atomic, copy, nullable) AstryxSealedAssetData sealedAssetData;

/**
 * Native components' behaviour revisions (W2, AstryxPlatformInfo): the pod that owns a component sets it when it loads
 * (`+load`), keyed by the codegen component name (`AstryxCameraView`, as AstryxPlatform.isRegistered reads); the last
 * registration of a name wins (a Debug build logs a changed one). AstryxPlatformInfo reports them beside core's own; a
 * component of a pod the app does not install is absent.
 */
- (void)setRevision:(NSInteger)revision forComponent:(NSString *)name;
@property (atomic, copy, readonly) NSDictionary<NSString *, NSNumber *> *componentRevisions;

/**
 * Named contract features (`<Contract>.<feature>`, `AstryxStackHost.pop-start`): behaviours a contract gained after its
 * revision-1 baseline (platform/contracts/features.json), which JavaScript asks for by name (AstryxPlatformInfo's
 * `contractFeatures` constant) — contract revisions stay at 1, so a name, never a number, says a binary has one. The pod
 * that implements a feature adds it when it loads (`+load`); core's are in AstryxPlatformInfo's own table.
 */
- (void)addFeature:(NSString *)feature forContract:(NSString *)contract;
@property (atomic, copy, readonly) NSArray<NSString *> *contractFeatures;

/**
 * A capability whose native code this binary links (its subspec is in the app's Podfile): the capability's `+load`
 * names itself and its Fabric component view classes. The names are `AstryxPlatformInfo`'s `capabilities` constant (the
 * JavaScript answers `not-linked` for the others); the view classes register with React Native's component view factory
 * when the app delegate's didFinishLaunching returns (or on the main queue's first turn, whichever is first) — before the
 * first scene connects, so before any surface mounts (the package's codegen `componentProvider` lists core's views only,
 * so an app without a capability's subspec never names its classes).
 */
- (void)linkCapability:(NSString *)name componentViewClasses:(NSArray<Class> *)classes;
// Platform extensions will link beside this with their own `linkExtension:` (public header, Core subspec).
/**
 * Registers the linked capabilities' views not registered yet (idempotent; main thread). Invariant: this runs before React
 * Native first resolves one of their names — React Native 0.88's `_registerComponentIfPossible` marks a name it cannot
 * resolve as absent for the process. didFinishLaunching returning precedes the first scene and any JavaScript, so an app
 * launch cannot reach that state; a host that resolves component names before then must call this first.
 */
- (void)registerPendingComponentViews;
@property (atomic, copy, readonly) NSArray<NSString *> *linkedCapabilities;

/** Adds a clearer; returns a token for `removeNamespaceClearer:`. */
- (id<NSObject>)addNamespaceClearer:(AstryxNamespaceClearer)clearer;
- (void)removeNamespaceClearer:(id<NSObject>)token;
/** Runs every clearer for `ns`, in registration order. */
- (void)clearNamespace:(NSString *)ns;

@end

/** The registered provider's credential for `ns` at `host`, or nil (no provider, or none bound there). Any thread. */
FOUNDATION_EXPORT NSURLCredential *_Nullable AstryxClientCertificateCredential(NSString *ns, NSString *host);
/** The registered provider's stream certificates for `ns` at `host`, or nil. */
FOUNDATION_EXPORT NSArray *_Nullable AstryxClientCertificateStreamCertificates(NSString *ns, NSString *host);
/** Whether `ns` presents certificates (NO without a provider). */
FOUNDATION_EXPORT BOOL AstryxClientCertificatesServeNamespace(NSString *ns);
/** Deletes every certificate of `ns` (nothing without a provider). */
FOUNDATION_EXPORT void AstryxClientCertificatesRemoveAll(NSString *ns);

/**
 * The redirect rule for every certificate sink (fetch/XHR/images through the request handler, AstryxFiles downloads): a
 * certificate is presented only to the host the app's code asked for — the ORIGINAL request's host — never to a host a
 * redirect led to (a URL the app did not choose could otherwise sign an authenticated request in to an internal host
 * through a redirect). Pure (unit-tested): the handshake host `host` must equal `original`'s host, case-insensitively
 * (ports: the handshake's `port` must equal the original URL's, default 443 for https).
 */
FOUNDATION_EXPORT BOOL AstryxClientCertificatePresentsAtHost(NSURL *_Nullable original, NSString *_Nullable host, NSInteger port);

NS_ASSUME_NONNULL_END

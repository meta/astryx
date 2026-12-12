// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxAuthSessionService: AstryxAuthSession's work behind its engine-neutral seam protocol (AstryxAuthSessionModule),
// with no React Native dependency; the Turbo Native Module (AstryxAuthSession.mm) holds one per runtime and forwards to
// it. Web sign-in on iOS through ASWebAuthenticationSession (src/specs/NativeAstryxAuthSession.ts has the contract). One
// session at a time; it presents over the calling surface's window (the engine's surface presenter) and
// settles once: success with the callback URL, cancelled when the person closes it, or unavailable/failed as data.
// `prefersEphemeral` maps to prefersEphemeralWebBrowserSession (no shared cookies with Safari). The callback scheme
// needs no Info.plist entry: the session watches for it itself.
//
// Routing (version 2, AstryxAuthRouting.mm): this service instance belongs to one runtime (the app's, or one Preview
// project's: AstryxStorageNamespaceForBundleURL of its bundle URL), and the session's completion handler hands the
// callback only to it. The sign-in URL's `state` is remembered (required in a Preview project) and checked against the
// callback's, and a `redirect_uri` or callback naming another runtime's namespace is refused.
//
// Version 4 (W2): the sign-in URL is https (plain http only to a loopback host); a Preview project's redirect_uri on one of
// the app's callback schemes must be its own (`redirect-not-owned` otherwise: the app's OAuth client is not the project's);
// a project's sign-in is ephemeral unless it asks otherwise; the app's runtime pre-empts a project's sign-in in flight.
//
// Version 3: one sign-in in flight across the host (sFlight, main thread). `presenter: 'safariView'` presents
// SFSafariViewController over the calling surface instead (Safari's process: the device's certificates are reachable,
// and it does not hang with several client certificates installed). Its callback is a URL the app is opened with: the
// app's scene delegate hands every incoming URL to +handleOpenURL:sourceApplication: first, which claims only the
// in-flight session's scheme with its expected host and path. The sign-in URL's state parameter is replaced by
// base64url(host nonce ‖ caller's state); a claimed callback must carry it back (else it is dropped and the session keeps
// waiting), and the caller gets the callback with its own state restored. A stateless session (a named host or path, no
// state) accepts through the Safari view only a URL Safari's view service opened, and in a Preview project only on a host
// the app lists (Info.plist AstryxAuthStatelessCallbackHosts).
//
// Version 5: a sign-in may declare its one stateless follow-up (`followUpCallbackHost`, e.g. `cert`, a host the app lists
// for stateless callbacks) with its destination (`followUpURL`, an https origin + path prefix by the strict URL rules,
// AstryxAuthRouting.mm). Its consent alert names both steps and that host (AstryxPreviewConsent.mm), and Allow (or a
// trusted origin) holds a single-use grant, armed when this sign-in succeeds, that lets the matching stateless sign-in
// to that destination from the same project and origin start without asking again — only while the placeholder below is
// up: when it leaves, for any reason, the grant goes with it. Between the two, a "Finishing sign-in" placeholder sheet takes the Safari
// view's place without animation, and the follow-up's Safari view replaces it the same way, so the person sees one
// sheet whose content changes. The placeholder goes away when another sign-in starts, on its Cancel, on cancel(), or
// after 20 seconds without the follow-up. It belongs to the namespace whose sign-in made it: a start or cancel() from
// another runtime in the same process (a host app beside a Preview project) leaves it up — a project's start
// answers `busy` — and only the app's runtime takes a project's down (as it pre-empts the project's sign-in, version 4).
#import <AstryxPlatform/AstryxSceneWindows.h>
#import "AstryxAuthSessionService.h"
#import <AstryxPlatform/AstryxAuthRouting.h>
#import <AstryxPlatform/AstryxPlatformRegistry.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatform/AstryxSurfacePresenter.h>
#import <AstryxPlatform/AstryxViewControllerBoundary.h>
#import <AstryxPlatform/AstryxLogRedaction.h>

#import <UIKit/UIKit.h>
#import <dlfcn.h>
#import <objc/runtime.h>
#import <os/log.h>

#pragma mark - AuthenticationServices and SafariServices, loaded at the first sign-in

// Neither framework is linked: AuthenticationServices alone added ~100 ms and 335 images to every launch of an app with
// the web capability (dyld, iOS 26.2 simulator), and a sign-in is rare. They are loaded (dlopen) when a sign-in is
// presented and reached by name; their headers are not imported (a framework header imported under Clang modules
// links the framework back in). These declarations are the members this module uses, as the iOS SDK declares them.
@protocol AstryxWebAuthenticationSession <NSObject>
- (instancetype)initWithURL:(NSURL *)URL
          callbackURLScheme:(nullable NSString *)callbackURLScheme
          completionHandler:(void (^)(NSURL *_Nullable callbackURL, NSError *_Nullable error))completionHandler;
@property (nonatomic, weak) id presentationContextProvider;
@property (nonatomic) BOOL prefersEphemeralWebBrowserSession;
- (BOOL)start;
- (void)cancel;
@end

@protocol AstryxSafariView <NSObject>
- (instancetype)initWithURL:(NSURL *)URL;
@property (nonatomic, weak, nullable) id delegate;
@property (nonatomic) NSInteger dismissButtonStyle;
@end

typedef UIViewController<AstryxSafariView> AstryxSafariViewController;

// ASWebAuthenticationSessionErrorCode (ASWebAuthenticationSession.h) and SFSafariViewControllerDismissButtonStyle.
static const NSInteger kAstryxWebAuthCanceledLogin = 1;
static const NSInteger kAstryxWebAuthPresentationContextInvalid = 3;
static const NSInteger kAstryxSafariDismissButtonStyleCancel = 2;

/** dlopen of a system framework by its install path, once per process; NULL when it cannot be loaded. */
static void *AstryxAuthLoadFramework(NSString *name)
{
  NSString *path = [NSString stringWithFormat:@"/System/Library/Frameworks/%@.framework/%@", name, name];
  return dlopen(path.fileSystemRepresentation, RTLD_NOW | RTLD_GLOBAL);
}

/**
 * Loads AuthenticationServices and SafariServices (main thread, once) and declares that the service conforms to their
 * presentation-context and Safari-view delegate protocols, so a framework that asks conformsToProtocol: gets the answer
 * it got when the protocols were adopted at compile time. NO when either framework is missing.
 */
static BOOL AstryxAuthFrameworksLoaded(void)
{
  static BOOL loaded = NO;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    void *authentication = AstryxAuthLoadFramework(@"AuthenticationServices");
    void *safari = AstryxAuthLoadFramework(@"SafariServices");
    loaded = authentication != NULL && safari != NULL && NSClassFromString(@"ASWebAuthenticationSession") != nil &&
        NSClassFromString(@"SFSafariViewController") != nil;
    Class module = AstryxAuthSessionService.class;
    for (NSString *name in @[ @"ASWebAuthenticationPresentationContextProviding", @"SFSafariViewControllerDelegate" ]) {
      Protocol *protocol = objc_getProtocol(name.UTF8String);
      if (protocol != nil && module != nil) class_addProtocol(module, protocol);
    }
  });
  return loaded;
}

/** ASWebAuthenticationSessionErrorDomain, read from the loaded framework (its value as a fallback). */
static NSString *AstryxWebAuthErrorDomain(void)
{
  static NSString *domain;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    void *symbol = dlsym(RTLD_DEFAULT, "ASWebAuthenticationSessionErrorDomain");
    domain = symbol != NULL ? *(NSString *const *)symbol : nil;
    if (domain.length == 0) domain = @"com.apple.AuthenticationServices.WebAuthenticationSession";
  });
  return domain;
}

/** The one sign-in in flight across the host (main thread): which runtime started it and what callback it waits for. */
@interface AstryxAuthFlight : NSObject
@property (nonatomic, weak) AstryxAuthSessionService *owner;
@property (nonatomic, copy) NSString *ns;
@property (nonatomic, copy) NSString *scheme;
@property (nonatomic, copy, nullable) NSString *host;
@property (nonatomic, copy, nullable) NSString *path;
/** A listed namespace-less callback host a project's flight may receive on (AstryxAuthProjectCallbackHosts); else nil. */
@property (nonatomic, copy, nullable) NSString *allowedHost;
@property (nonatomic, copy) NSString *stateParameter;
/** The host nonce wrapped around the caller's state; nil for a stateless session. */
@property (nonatomic, copy, nullable) NSData *nonce;
@property (nonatomic, copy, nullable) NSString *callerState;
@property (nonatomic) BOOL safariView;
@property (nonatomic, copy, nullable) void (^resolve)(NSDictionary *result);
@property (nonatomic, strong, nullable) id<AstryxWebAuthenticationSession> session;
@property (nonatomic, strong, nullable) AstryxSafariViewController *safari;
@property (nonatomic, weak, nullable) UIWindow *anchor;
/** Version 5: the declared stateless follow-up's callback host (lower-cased), or nil. */
@property (nonatomic, copy, nullable) NSString *followUpHost;
/** Who the sign-in's sheets are for (AstryxPresentForOwner): the asking project's view-controller boundary, nil for the app. */
@property (nonatomic, weak, nullable) UIViewController *presentationOwner;
/** Set while the sheet waits for its scene to become foreground-active (presentFlight). */
@property (nonatomic, strong, nullable) AstryxAuthActivationWait *activationWait;
@end

@implementation AstryxAuthFlight
@end

BOOL AstryxAuthMayPresentInState(UISceneActivationState state)
{
  return state == UISceneActivationStateForegroundActive;
}

@implementation AstryxAuthActivationWait {
  NSMutableArray<id> *_observers;
  dispatch_block_t _activated;
  dispatch_block_t _backgrounded;
  dispatch_block_t _disconnected;
}

- (instancetype)initWithScene:(UIScene *)scene activated:(dispatch_block_t)activated backgrounded:(dispatch_block_t)backgrounded disconnected:(dispatch_block_t)disconnected
{
  if (self = [super init]) {
    _activated = [activated copy];
    _backgrounded = [backgrounded copy];
    _disconnected = [disconnected copy];
    _observers = [NSMutableArray array];
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    NSOperationQueue *main = NSOperationQueue.mainQueue;
    __weak AstryxAuthActivationWait *weakSelf = self;
    NSNotificationName active = scene != nil ? UISceneDidActivateNotification : UIApplicationDidBecomeActiveNotification;
    NSNotificationName background = scene != nil ? UISceneDidEnterBackgroundNotification : UIApplicationDidEnterBackgroundNotification;
    [_observers addObject:[center addObserverForName:active object:scene queue:main usingBlock:^(NSNotification *note) {
      [weakSelf finish:0];
    }]];
    [_observers addObject:[center addObserverForName:background object:scene queue:main usingBlock:^(NSNotification *note) {
      [weakSelf finish:1];
    }]];
    if (scene != nil) {
      [_observers addObject:[center addObserverForName:UISceneDidDisconnectNotification object:scene queue:main usingBlock:^(NSNotification *note) {
        [weakSelf finish:2];
      }]];
    }
  }
  return self;
}

/** Ends the wait and runs the block for `outcome` (0 activated, 1 backgrounded, 2 disconnected; -1 none). */
- (void)finish:(NSInteger)outcome
{
  if (_observers == nil) return;
  dispatch_block_t run = nil;
  if (outcome == 0) run = _activated;
  else if (outcome == 1) run = _backgrounded;
  else if (outcome == 2) run = _disconnected;
  for (id observer in _observers) [NSNotificationCenter.defaultCenter removeObserver:observer];
  _observers = nil;
  _activated = nil;
  _backgrounded = nil;
  _disconnected = nil;
  if (run != nil) run();
}

- (void)stop
{
  [self finish:-1];
}

- (void)dealloc
{
  for (id observer in _observers) [NSNotificationCenter.defaultCenter removeObserver:observer];
}
@end

static AstryxAuthFlight *sFlight;

#pragma mark - The placeholder sheet between a sign-in and its follow-up (version 5, main thread)

@interface AstryxSignInPlaceholderController : UIViewController
@property (nonatomic, copy) NSString *ns;
@property (nonatomic, copy) NSString *followUpHost;
@end

static AstryxSignInPlaceholderController *sPlaceholder;
static NSUInteger sPlaceholderGeneration;

/** Removes the placeholder sheet (if up); `completion` runs once it is gone (at once when there is none). */
static void AstryxHidePlaceholder(BOOL animated, void (^_Nullable completion)(void))
{
  AstryxSignInPlaceholderController *placeholder = sPlaceholder;
  sPlaceholder = nil;
  // The grant lives only while the placeholder is up: once it leaves (timeout, Cancel, another sign-in, any early answer)
  // a follow-up asks again. A follow-up that replaces it has already used the grant up.
  if (placeholder != nil) [AstryxPlatformRegistry.shared.signInFollowUps clearGrantForNamespace:placeholder.ns];
  if (placeholder != nil && placeholder.presentingViewController != nil && !placeholder.isBeingDismissed) {
    [placeholder dismissViewControllerAnimated:animated completion:completion];
    return;
  }
  if (completion) completion();
}

@implementation AstryxSignInPlaceholderController

- (void)viewDidLoad
{
  [super viewDidLoad];
  self.view.backgroundColor = UIColor.systemBackgroundColor;
  UIActivityIndicatorView *spinner = [[UIActivityIndicatorView alloc] initWithActivityIndicatorStyle:UIActivityIndicatorViewStyleMedium];
  [spinner startAnimating];
  UILabel *label = [UILabel new];
  label.text = @"Finishing sign-in…";
  label.font = [UIFont preferredFontForTextStyle:UIFontTextStyleBody];
  label.adjustsFontForContentSizeCategory = YES;
  label.textColor = UIColor.secondaryLabelColor;
  label.numberOfLines = 0;
  label.textAlignment = NSTextAlignmentCenter;
  UIStackView *stack = [[UIStackView alloc] initWithArrangedSubviews:@[ spinner, label ]];
  stack.axis = UILayoutConstraintAxisVertical;
  stack.spacing = 12;
  stack.alignment = UIStackViewAlignmentCenter;
  stack.translatesAutoresizingMaskIntoConstraints = NO;
  stack.isAccessibilityElement = YES;
  stack.accessibilityLabel = @"Finishing sign-in";
  stack.accessibilityTraits = UIAccessibilityTraitUpdatesFrequently;
  [self.view addSubview:stack];
  UIButton *cancel = [UIButton buttonWithType:UIButtonTypeSystem];
  [cancel setTitle:@"Cancel" forState:UIControlStateNormal];
  cancel.titleLabel.font = [UIFont preferredFontForTextStyle:UIFontTextStyleBody];
  cancel.titleLabel.adjustsFontForContentSizeCategory = YES;
  cancel.translatesAutoresizingMaskIntoConstraints = NO;
  [cancel addTarget:self action:@selector(cancelTapped) forControlEvents:UIControlEventTouchUpInside];
  [self.view addSubview:cancel];
  UILayoutGuide *safe = self.view.safeAreaLayoutGuide;
  [NSLayoutConstraint activateConstraints:@[
    [stack.centerXAnchor constraintEqualToAnchor:safe.centerXAnchor],
    [stack.centerYAnchor constraintEqualToAnchor:safe.centerYAnchor],
    [stack.leadingAnchor constraintGreaterThanOrEqualToAnchor:safe.leadingAnchor constant:24],
    [cancel.leadingAnchor constraintEqualToAnchor:safe.leadingAnchor constant:16],
    [cancel.topAnchor constraintEqualToAnchor:safe.topAnchor constant:8],
  ]];
}

- (void)viewDidAppear:(BOOL)animated
{
  [super viewDidAppear:animated];
  UIAccessibilityPostNotification(UIAccessibilityScreenChangedNotification, self.view.subviews.firstObject);
}

- (void)cancelTapped
{
  // The person stopped here: the follow-up, if the project still starts it, asks again.
  [AstryxPlatformRegistry.shared.signInFollowUps clearGrantForNamespace:self.ns];
  if (sPlaceholder == self) AstryxHidePlaceholder(YES, nil);
}

@end

/**
 * Shows the placeholder over `presenter`'s top view controller without animation, in the Safari view's presentation
 * style (main thread), and arms its 20-second timeout.
 */
static void AstryxShowPlaceholder(UIViewController *presenter, UIViewController *_Nullable owner, UIModalPresentationStyle style, NSString *ns, NSString *host)
{
  AstryxHidePlaceholder(NO, nil);
  AstryxSignInPlaceholderController *placeholder = [AstryxSignInPlaceholderController new];
  placeholder.ns = ns;
  placeholder.followUpHost = host;
  placeholder.modalPresentationStyle = style;
  // Inside a view-controller boundary the walk stops below anything the app presented; then nothing is shown.
  BOOL blocked = NO;
  UIViewController *top = AstryxTopPresenterForOwner(presenter, owner, &blocked);
  if (top == nil) return;
  sPlaceholder = placeholder;
  NSUInteger generation = ++sPlaceholderGeneration;
  AstryxPresentForOwner(top, placeholder, owner, NO, nil);
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(20 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    if (sPlaceholder == placeholder && sPlaceholderGeneration == generation) AstryxHidePlaceholder(YES, nil);
  });
}

static NSSet<NSString *> *AstryxSafariSources(void)
{
  // Only the Safari view's own service: a page in Safari itself could hand any callback over through an app switch.
  return [NSSet setWithObject:@"com.apple.SafariViewService"];
}

/** Whether `url` is the callback `flight` waits for (scheme, host, path); nothing else is looked at here. */
static BOOL AstryxFlightMatches(AstryxAuthFlight *flight, NSURL *url)
{
  if (![url.scheme.lowercaseString isEqualToString:flight.scheme]) return NO;
  if (flight.host != nil && ![url.host.lowercaseString isEqualToString:flight.host.lowercaseString]) return NO;
  // A segment boundary, not a string prefix (`/done` must not admit `/done-evil`).
  if (flight.path != nil) {
    NSString *path = url.path ?: @"";
    BOOL under = [flight.path hasSuffix:@"/"] ? [path hasPrefix:flight.path] : ([path isEqualToString:flight.path] || [path hasPrefix:[flight.path stringByAppendingString:@"/"]]);
    if (!under) return NO;
  }
  return YES;
}

/**
 * Whether a matching callback belongs to the flight's session: nil, with the caller's URL in `restored` (its own state
 * back), or the reason to drop it.
 */
static NSString *_Nullable AstryxFlightCheck(AstryxAuthFlight *flight, NSURL *url, NSString *_Nullable sourceApplication, NSURL *_Nullable *_Nullable restored)
{
  // Version 4: a Preview project's stateful callback must name the project's own namespace
  // (`oauth/<ns>`, getRedirectUri). The start URL's redirect_uri check alone is not enough: a start page that redirects
  // to the identity provider (or PAR/JAR) carries no redirect_uri, and the provider would hand the app's own callback —
  // and the code of the app's OAuth client — to the project. Stateless flights keep the app's host allowance.
  NSString *ownership = AstryxAuthCallbackOwnership(url, flight.ns, flight.nonce != nil, flight.allowedHost);
  if (ownership != nil) return ownership;
  if (flight.nonce == nil) {
    // Stateless: through the Safari view only a URL Safari's own view service opened (UIKit reports nil for another
    // team's app, so nil is refused too; Safari itself is refused: any page there can open the URL).
    if (flight.safariView && (sourceApplication == nil || ![AstryxSafariSources() containsObject:sourceApplication])) return @"state-mismatch";
    if (restored) *restored = url;
    return nil;
  }
  NSString *wrapped = AstryxAuthParameter(url, flight.stateParameter);
  NSString *caller = wrapped != nil ? AstryxAuthUnwrapState(flight.nonce, wrapped) : nil;
  if (caller == nil || ![caller isEqualToString:flight.callerState ?: @""]) return @"state-mismatch";
  if (restored) *restored = AstryxAuthSettingParameter(url, flight.stateParameter, caller);
  return nil;
}

// ASWebAuthenticationPresentationContextProviding and SFSafariViewControllerDelegate are added when the frameworks load
// (AstryxAuthFrameworksLoaded).
@implementation AstryxAuthSessionService {
  NSString * (^_namespaceProvider)(void);
  AstryxAuthSessionPresenterProvider _presenterProvider;
  UIWindow *_Nullable (^_keyWindowProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
                        presenterProvider:(AstryxAuthSessionPresenterProvider)presenterProvider
                        keyWindowProvider:(UIWindow *_Nullable (^)(void))keyWindowProvider
{
  if (self = [super init]) {
    _namespaceProvider = [namespaceProvider copy];
    _presenterProvider = [presenterProvider copy];
    _keyWindowProvider = [keyWindowProvider copy];
  }
  return self;
}


static NSDictionary *Result(NSString *status, NSString *url, NSString *reason, NSString *message)
{
  return @{@"status" : status, @"url" : url ?: @"", @"reason" : reason ?: @"", @"message" : message ?: @""};
}

- (BOOL)isSupported
{
  return YES;
}

/** Ends the flight with `result` (main thread), dismissing its Safari view; a flight already ended is left alone. */
static void AstryxSettle(AstryxAuthFlight *flight, NSDictionary *result)
{
  if (flight == nil || sFlight != flight) return;
  sFlight = nil;
  [flight.activationWait stop];
  flight.activationWait = nil;
  void (^resolve)(NSDictionary *) = flight.resolve;
  flight.resolve = nil;
  AstryxSafariViewController *safari = flight.safari;
  flight.safari = nil;
  flight.session = nil;
  BOOL succeeded = [result[@"status"] isEqualToString:@"success"];
  if (flight.followUpHost != nil) {
    if (succeeded) [AstryxPlatformRegistry.shared.signInFollowUps armGrantForNamespace:flight.ns];
    else [AstryxPlatformRegistry.shared.signInFollowUps clearGrantForNamespace:flight.ns];
  }
  if (succeeded && flight.followUpHost != nil && safari != nil && safari.presentingViewController != nil && !safari.isBeingDismissed) {
    // Version 5: the placeholder takes the Safari view's place without animation; the follow-up replaces it the same way.
    UIViewController *presenter = safari.presentingViewController;
    UIViewController *owner = flight.presentationOwner;
    UIModalPresentationStyle style = safari.modalPresentationStyle;
    NSString *ns = flight.ns, *host = flight.followUpHost;
    [safari dismissViewControllerAnimated:NO completion:^{
      AstryxShowPlaceholder(presenter, owner, style, ns, host);
      if (resolve) resolve(result);
    }];
    return;
  }
  // Resolve once the Safari view is gone, so a next sign-in (a second sheet in sequence) can present at once.
  if (safari != nil && safari.presentingViewController != nil && !safari.isBeingDismissed) {
    [safari dismissViewControllerAnimated:YES completion:^{
      if (resolve) resolve(result);
    }];
    return;
  }
  if (resolve) resolve(result);
}

/** Plain http only to this device (a local development server); every other sign-in URL is https. */
static BOOL AstryxLoopbackHost(NSString *_Nullable host)
{
  NSString *name = host.lowercaseString;
  return [name isEqualToString:@"localhost"] || [name isEqualToString:@"127.0.0.1"] || [name isEqualToString:@"::1"] || [name isEqualToString:@"[::1]"];
}

- (void)start:(AstryxAuthSessionSeamAuthStartRequest *)request resolve:(void (^)(AstryxAuthSessionSeamAuthStartResult *))seamResolve reject:(AstryxSeamReject)reject
{
  void (^original)(NSDictionary *) = ^(NSDictionary *result) {
    seamResolve([[AstryxAuthSessionSeamAuthStartResult alloc] initWithStatus:result[@"status"] url:result[@"url"] reason:result[@"reason"] message:result[@"message"]]);
  };
  NSString *callerNamespace = _namespaceProvider();
  // Version 5: the placeholder sheet waits only for its own namespace's follow-up; any other start of that namespace,
  // and any early answer, removes it. Another runtime's placeholder is not this caller's to remove (two hosts share the
  // process): a Preview project's start answers `busy` while the app's or another project's sheet is up, and the app's
  // runtime takes a project's down as it pre-empts its sign-in (version 4).
  NSString *requestedHost = request.callbackHost.length > 0 ? request.callbackHost.lowercaseString : nil;
  BOOL forPlaceholder = sPlaceholder != nil && [sPlaceholder.ns isEqualToString:callerNamespace] && request.stateless.boolValue &&
      requestedHost != nil && [requestedHost isEqualToString:sPlaceholder.followUpHost];
  if (sPlaceholder != nil && !forPlaceholder) {
    if (!AstryxNamespaceMayPreempt(callerNamespace, sPlaceholder.ns)) {
      original(Result(@"unavailable", nil, @"busy", @"A sign-in is already open."));
      return;
    }
    AstryxHidePlaceholder(NO, nil);
  }
  void (^resolve)(NSDictionary *) = ^(NSDictionary *result) {
    AstryxHidePlaceholder(YES, nil);
    original(result);
  };
  if (sFlight != nil) {
    // Version 4: the app's own runtime pre-empts a Preview project's sign-in (the project's settles `cancelled`); a
    // project never pre-empts, and the app's own sign-in is never pre-empted. The pre-emption itself happens once the
    // app's request is valid, just before its flight takes the slot (a malformed app request cancels nothing).
    if (!([callerNamespace isEqualToString:@"app"] && ![sFlight.ns isEqualToString:@"app"])) {
      resolve(Result(@"unavailable", nil, @"busy", @"A sign-in is already open."));
      return;
    }
  }
  NSURL *url = [NSURL URLWithString:request.url];
  BOOL safariView = [request.presenter isEqualToString:@"safariView"];
  NSArray<NSString *> *configured = AstryxAuthConfiguredSchemes();
  NSString *scheme = request.callbackScheme.length > 0 ? request.callbackScheme.lowercaseString : configured.firstObject;
  BOOL secure = [url.scheme.lowercaseString isEqualToString:@"https"];
  BOOL loopback = [url.scheme.lowercaseString isEqualToString:@"http"] && AstryxLoopbackHost(url.host);
  if (url == nil || url.host.length == 0 || !(secure || loopback) || scheme.length == 0) {
    resolve(Result(@"unavailable", nil, @"invalid-url", @"The sign-in URL must be https (http only to this device), with a callback scheme (or one configured)."));
    return;
  }
  if (safariView && ![configured containsObject:scheme]) {
    resolve(Result(@"unavailable", nil, @"scheme-not-registered", [NSString stringWithFormat:@"%@ is not a callback scheme the app declares (AstryxAuthCallbackSchemes / CFBundleURLTypes).", scheme]));
    return;
  }
  NSString *ns = callerNamespace;
  BOOL preview = ![ns isEqualToString:@"app"];
  NSString *stateParameter = request.stateParameter.length > 0 ? request.stateParameter : @"state";
  NSString *state = AstryxAuthParameter(url, stateParameter);
  BOOL stateless = request.stateless.boolValue;
  NSString *host = request.callbackHost.length > 0 ? request.callbackHost : nil;
  NSString *path = request.callbackPath.length > 0 ? request.callbackPath : nil;
  if (stateless && host == nil && path == nil) {
    resolve(Result(@"unavailable", nil, @"missing-state", @"A stateless sign-in names the callback it waits for (callbackHost or callbackPath)."));
    return;
  }
  if (stateless && preview) {
    // A stateless callback is bound by its host alone: a Preview project may wait only on hosts the app lists for it.
    NSArray *allowed = NSBundle.mainBundle.infoDictionary[@"AstryxAuthStatelessCallbackHosts"];
    BOOL listed = NO;
    for (id entry in [allowed isKindOfClass:NSArray.class] ? allowed : @[]) {
      if ([entry isKindOfClass:NSString.class] && host != nil && [[entry lowercaseString] isEqualToString:host.lowercaseString]) listed = YES;
    }
    if (!listed) {
      resolve(Result(@"unavailable", nil, @"not-allowed", @"The app does not allow Preview projects stateless callbacks on this host (AstryxAuthStatelessCallbackHosts)."));
      return;
    }
  }
  NSString *followUpHost = request.followUpCallbackHost.length > 0 ? request.followUpCallbackHost.lowercaseString : nil;
  NSDictionary<NSString *, id> *followUpPrefix = nil;
  if (followUpHost != nil) {
    // A declared follow-up is one stateless step after a stateful sign-in, on a host the app lists for stateless callbacks.
    if (stateless || !request.followUpStateless.boolValue) {
      resolve(Result(@"unavailable", nil, @"invalid-url", @"followUp: a stateless step after a sign-in that carries a state."));
      return;
    }
    NSArray *allowed = NSBundle.mainBundle.infoDictionary[@"AstryxAuthStatelessCallbackHosts"];
    BOOL listed = !preview;
    for (id entry in [allowed isKindOfClass:NSArray.class] ? allowed : @[]) {
      if ([entry isKindOfClass:NSString.class] && [[entry lowercaseString] isEqualToString:followUpHost]) listed = YES;
    }
    if (!listed) {
      resolve(Result(@"unavailable", nil, @"not-allowed", @"The app does not allow Preview projects stateless callbacks on the follow-up's host (AstryxAuthStatelessCallbackHosts)."));
      return;
    }
    followUpPrefix = AstryxAuthParseHTTPSLocation(request.followUpURL ?: @"");
    if (followUpPrefix == nil) {
      resolve(Result(@"unavailable", nil, @"invalid-url", @"followUp.url: an https origin and path prefix (no userinfo, dot segments, backslashes, IP host or non-canonical port)."));
      return;
    }
  }
  if (!stateless && preview && state.length < 16) {
    resolve(Result(@"unavailable", nil, @"missing-state", [NSString stringWithFormat:@"A Preview project's sign-in URL must carry a %@ of at least 16 characters (createPkce gives one).", stateParameter]));
    return;
  }
  NSString *redirect = AstryxAuthParameter(url, @"redirect_uri");
  NSString *redirectNamespace = redirect != nil ? AstryxAuthRedirectNamespace([NSURL URLWithString:redirect] ?: [NSURL URLWithString:@"x:"]) : nil;
  if (redirectNamespace != nil && ![redirectNamespace isEqualToString:ns]) {
    resolve(Result(@"unavailable", nil, @"wrong-project", @"The sign-in URL's redirect_uri names another runtime's namespace."));
    return;
  }
  if (preview && redirect != nil && redirectNamespace == nil) {
    // Version 4: a project's redirect back into this app must be its own (`<scheme>://oauth/<namespace>`,
    // getRedirectUri): a redirect_uri on one of the app's callback schemes that names no namespace is the app's own OAuth
    // client's, which a project may not use.
    NSString *redirectScheme = ([NSURL URLWithString:redirect] ?: [NSURL URLWithString:@"x:"]).scheme.lowercaseString ?: @"";
    if ([redirectScheme isEqualToString:scheme] || [configured containsObject:redirectScheme]) {
      resolve(Result(@"unavailable", nil, @"redirect-not-owned", @"A Preview project's redirect_uri must be its own (getRedirectUri), not the app's."));
      return;
    }
  }
  // Version 4: a project's stateful flight receives a callback that names no namespace only on a host
  // the app lists in AstryxAuthProjectCallbackHosts, and only when its sign-in URL is one of that host's authorize
  // endpoints with a client of its own (not one of the app's ownClientIds). Otherwise the callback must name
  // `oauth/<namespace>` (AstryxAuthCallbackOwnership).
  NSString *allowedHost = nil;
  if (preview && !stateless && host != nil) {
    NSDictionary *entry = AstryxAuthProjectHostEntry(NSBundle.mainBundle.infoDictionary[@"AstryxAuthProjectCallbackHosts"], host);
    if (entry != nil) {
      NSString *condition = AstryxAuthProjectHostCondition(entry, request.url ?: @"");
      if (condition != nil) {
        resolve(Result(@"unavailable", nil, @"redirect-not-owned", condition));
        return;
      }
      allowedHost = host;
    }
  }
  // The asking runtime's surface (a project's never falls back to the key window's top-most controller), and who
  // the sheets are for.
  UIViewController *presentationOwner = nil;
  UIViewController *presenter = _presenterProvider(request.rootTag, ns, &presentationOwner);
  UIWindow *window = presenter.view.window;
  if (forPlaceholder && sPlaceholder.presentingViewController != nil && !sPlaceholder.isBeingDismissed) {
    // The placeholder covers the surface (a full-screen sheet takes the surface's view out of the window): present from
    // under it: the follow-up replaces it, and a start that must ask again removes it before its alert.
    presenter = sPlaceholder.presentingViewController;
    window = sPlaceholder.view.window ?: presenter.view.window;
  }
  if (window == nil) {
    resolve(Result(@"unavailable", nil, @"no-window", @"There is no window to present the sign-in from."));
    return;
  }

  AstryxAuthFlight *flight = [AstryxAuthFlight new];
  flight.owner = self;
  flight.ns = ns;
  flight.scheme = scheme;
  flight.host = host;
  flight.path = path;
  flight.allowedHost = allowedHost;
  flight.stateParameter = stateParameter;
  flight.safariView = safariView;
  flight.anchor = window;
  flight.followUpHost = followUpHost;
  flight.presentationOwner = presentationOwner;
  flight.resolve = original; // the placeholder (if any) is handled by presentFlight / AstryxSettle from here
  NSURL *target = url;
  if (state != nil) {
    // The provider echoes the state; the host's nonce in it ties the callback to this session.
    NSData *nonce = AstryxAuthRandomBytes(16);
    if (nonce == nil) {
      resolve(Result(@"failed", nil, @"error", @"The secure random generator failed."));
      return;
    }
    flight.nonce = nonce;
    flight.callerState = state;
    target = AstryxAuthSettingParameter(url, stateParameter, AstryxAuthWrapState(nonce, state));
  } else if (!stateless) {
    // The app's own runtime may still sign in without a state (version 1 behaviour): the callback is then bound by the
    // session alone, so only ASWebAuthenticationSession (which hands the callback to its handler) is allowed.
    if (safariView) {
      resolve(Result(@"unavailable", nil, @"missing-state", @"The Safari view needs a state (or stateless with a named callback)."));
      return;
    }
  }
  if (sFlight != nil && sFlight != flight) {
    AstryxAuthFlight *previous = sFlight;
    [previous.session cancel];
    [previous.safari dismissViewControllerAnimated:NO completion:nil];
    AstryxSettle(previous, Result(@"cancelled", nil, nil, @"The app started its own sign-in."));
  }
  sFlight = flight;

  // A Preview project's sign-in passes the consent sheet first (the Preview package registers it with core's
  // AstryxPlatformRegistry; without it, the app runtime's sign-in goes straight on); the flight is held meanwhile.
  // Version 4: a Preview project's sign-in is ephemeral unless it asks otherwise (it shares no cookies with Safari, so
  // it never signs in as the person's Safari session); the app's own keeps the platform default (shared).
  BOOL prefersEphemeral = (request.prefersEphemeral != nil ? request.prefersEphemeral.boolValue : preview);
  __weak __typeof(self) weakSelf = self;
  NSString *callbackTarget = [NSString stringWithFormat:@"%@://%@%@", scheme, host ?: @"", path ?: @""];
  void (^afterConsent)(NSString *_Nullable) = ^(NSString *refusal) {
    if (sFlight != flight) return;
    if (refusal != nil) {
      AstryxHidePlaceholder(YES, nil);
      AstryxSettle(flight, Result(@"unavailable", nil, refusal, [refusal isEqualToString:@"not-allowed"] ? @"The person did not allow the sign-in." : @"The app admits sign-ins only from trusted Preview origins."));
      return;
    }
    [weakSelf presentFlight:flight target:target presenter:presenter ephemeral:prefersEphemeral];
  };
  id<AstryxSignInFollowUps> followUps = AstryxPlatformRegistry.shared.signInFollowUps;
  AstryxSignInConsent consent = AstryxPlatformRegistry.shared.signInConsent;
  if (stateless && preview && host != nil && [followUps consumeGrantForNamespace:ns host:host url:request.url]) {
    afterConsent(nil); // the declared follow-up, to its declared destination, of a sign-in allowed moments ago (version 5)
    return;
  }
  void (^ask)(void) = ^{
    if (followUpHost != nil && followUps != nil) {
      [followUps askConsentForNamespace:ns destination:url callbackTarget:callbackTarget followUpTarget:[NSString stringWithFormat:@"%@://%@", scheme, followUpHost] followUpHost:followUpHost followUpPrefix:followUpPrefix presenter:presenter completion:afterConsent];
    } else if (consent != nil) {
      consent(ns, url, callbackTarget, stateless, presenter, afterConsent);
    } else {
      afterConsent(nil);
    }
  };
  // A start the grant does not cover asks again; the placeholder (and the grant with it) leaves first, so the alert is
  // presented over the surface itself (an alert over the placeholder was accepted by UIKit but never shown on iOS 26).
  if (sPlaceholder != nil) AstryxHidePlaceholder(NO, ask);
  else ask();
}

- (void)presentFlight:(AstryxAuthFlight *)flight target:(NSURL *)target presenter:(UIViewController *)presenter ephemeral:(BOOL)ephemeral
{
  if (sPlaceholder != nil) {
    // Version 5: the follow-up's sheet replaces the placeholder without animation (one sheet whose content changes).
    BOOL replacing = flight.safariView;
    __weak __typeof(self) weakSelf = self;
    AstryxHidePlaceholder(NO, ^{
      if (sFlight == flight) [weakSelf presentFlight:flight target:target presenter:presenter ephemeral:ephemeral animated:!replacing];
    });
    return;
  }
  [self presentFlight:flight target:target presenter:presenter ephemeral:ephemeral animated:YES];
}

- (void)presentFlight:(AstryxAuthFlight *)flight target:(NSURL *)target presenter:(UIViewController *)presenter ephemeral:(BOOL)ephemeral animated:(BOOL)animated
{
  if (!AstryxAuthFrameworksLoaded()) {
    AstryxSettle(flight, Result(@"failed", nil, @"error", @"The system sign-in frameworks could not be loaded."));
    return;
  }
  // A start while the flight's scene is not foreground-active (a sign-in started in a screen's first effects during the
  // launch activation, or under Control Center or a call banner) waits for the activation, then presents once:
  // ASWebAuthenticationSession refuses to start before it.
  if ([self waitForActivation:flight presenter:presenter then:^(AstryxAuthSessionService *service) {
        [service presentFlight:flight target:target presenter:presenter ephemeral:ephemeral animated:animated];
      }]) {
    return;
  }
  if (flight.safariView) {
    AstryxSafariViewController *safari = [(AstryxSafariViewController *)[NSClassFromString(@"SFSafariViewController") alloc] initWithURL:target];
    safari.delegate = self;
    safari.dismissButtonStyle = kAstryxSafariDismissButtonStyleCancel;
    flight.safari = safari;
    BOOL blocked = NO;
    UIViewController *top = AstryxTopPresenterForOwner(presenter, flight.presentationOwner, &blocked);
    if (top == nil) {
      // Something the app presented is above the asking project (its consent, its menu): never cover it.
      flight.safari = nil;
      AstryxSettle(flight, Result(@"unavailable", nil, @"no-window", @"The app is showing something above the project; try the sign-in again."));
      return;
    }
    AstryxPresentForOwner(top, safari, flight.presentationOwner, animated, nil);
    return;
  }
  __weak AstryxAuthFlight *weakFlight = flight;
  id<AstryxWebAuthenticationSession> session = [(id<AstryxWebAuthenticationSession>)[NSClassFromString(@"ASWebAuthenticationSession") alloc] initWithURL:target callbackURLScheme:flight.scheme completionHandler:^(NSURL *callbackURL, NSError *error) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [AstryxAuthSessionService finishFlight:weakFlight URL:callbackURL error:error];
    });
  }];
  session.presentationContextProvider = self;
  session.prefersEphemeralWebBrowserSession = ephemeral;
  flight.session = session;
  if ([session start]) return;
  flight.session = nil;
  // Refused although the scene was active a moment ago: say which of the causes it was, where that can be told.
  UIWindow *anchor = [self presentationAnchorForWebAuthenticationSession:session];
  if (anchor == nil || anchor.hidden || anchor.windowScene == nil) {
    AstryxSettle(flight, Result(@"unavailable", nil, @"no-window", @"There is no shown window to present the sign-in from."));
    return;
  }
  if (!AstryxAuthMayPresentInState(anchor.windowScene.activationState)) {
    // The app left the foreground-active state in between: wait for it again (one more presentation, after the next
    // activation).
    if ([self waitForActivation:flight presenter:presenter then:^(AstryxAuthSessionService *service) {
          [service presentFlight:flight target:target presenter:presenter ephemeral:ephemeral animated:animated];
        }]) {
      return;
    }
  }
  AstryxSettle(flight, Result(@"failed", nil, @"error", @"The system refused to start the sign-in session while the app was active and its window shown."));
}

/** The scene a flight's sheet shows in: its anchor's, else the presenter's window's; nil when neither is in a window. */
static UIWindowScene *_Nullable AstryxFlightScene(AstryxAuthFlight *flight, UIViewController *presenter)
{
  return flight.anchor.windowScene ?: presenter.viewIfLoaded.window.windowScene;
}

/**
 * NO when the flight's scene (with none, the application) is foreground-active: present now. Otherwise YES: `then` runs
 * once on the activation, if the flight is still the open one; going to the background first settles it `cancelled`,
 * the scene going away `unavailable` / `no-window`; a cancel() or another start meanwhile ends the wait (AstryxSettle).
 */
- (BOOL)waitForActivation:(AstryxAuthFlight *)flight presenter:(UIViewController *)presenter then:(void (^)(AstryxAuthSessionService *service))then
{
  UIWindowScene *scene = AstryxFlightScene(flight, presenter);
  BOOL active = scene != nil ? AstryxAuthMayPresentInState(scene.activationState) : UIApplication.sharedApplication.applicationState == UIApplicationStateActive;
  if (active) return NO;
  os_log_info(os_log_create("org.astryx.platform", "auth"), "the sign-in waits for the app to become active (scene state %ld)", (long)(scene != nil ? scene.activationState : -1));
  [flight.activationWait stop];
  __weak __typeof(self) weakSelf = self;
  __weak AstryxAuthFlight *weakFlight = flight;
  flight.activationWait = [[AstryxAuthActivationWait alloc] initWithScene:scene
      activated:^{
        AstryxAuthFlight *waiting = weakFlight;
        AstryxAuthSessionService *service = weakSelf;
        if (waiting == nil || sFlight != waiting || service == nil) return;
        waiting.activationWait = nil;
        then(service);
      }
      backgrounded:^{
        AstryxAuthFlight *waiting = weakFlight;
        if (waiting == nil || sFlight != waiting) return;
        waiting.activationWait = nil;
        AstryxSettle(waiting, Result(@"cancelled", nil, nil, @"The app went to the background before the sign-in could open."));
      }
      disconnected:^{
        AstryxAuthFlight *waiting = weakFlight;
        if (waiting == nil || sFlight != waiting) return;
        waiting.activationWait = nil;
        AstryxSettle(waiting, Result(@"unavailable", nil, @"no-window", @"The window the sign-in was asked from went away before it could open."));
      }];
  return YES;
}

/** ASWebAuthenticationSession's answer: the callback only it saw, or why it ended. */
+ (void)finishFlight:(AstryxAuthFlight *)flight URL:(NSURL *)callbackURL error:(NSError *)error
{
  if (flight == nil || sFlight != flight) return;
  if (callbackURL != nil) {
    NSURL *restored = nil;
    NSString *problem = AstryxFlightMatches(flight, callbackURL) ? AstryxFlightCheck(flight, callbackURL, nil, &restored) : @"state-mismatch";
    if (problem != nil) {
      // Not this session's callback: settle without handing its URL (and any code in it) over.
      NSString *why = [problem isEqualToString:@"wrong-project"] ? @"The callback names another runtime's namespace."
          : [problem isEqualToString:@"redirect-not-owned"] ? @"A Preview project's callback names its own namespace (getRedirectUri)."
          : @"The callback is not this session's (state, host or path).";
      AstryxSettle(flight, Result(@"failed", nil, problem, why));
      return;
    }
    AstryxSettle(flight, Result(@"success", restored.absoluteString, nil, nil));
  } else if ([error.domain isEqualToString:AstryxWebAuthErrorDomain()] && error.code == kAstryxWebAuthCanceledLogin) {
    AstryxSettle(flight, Result(@"cancelled", nil, nil, nil));
  } else if ([error.domain isEqualToString:AstryxWebAuthErrorDomain()] && error.code == kAstryxWebAuthPresentationContextInvalid) {
    AstryxSettle(flight, Result(@"unavailable", nil, @"no-window", AstryxResultText(error.localizedDescription)));
  } else {
    AstryxSettle(flight, Result(@"failed", nil, @"error", AstryxResultText(error.localizedDescription ?: @"The sign-in ended without a callback.")));
  }
}

+ (BOOL)handleOpenURL:(NSURL *)url sourceApplication:(nullable NSString *)sourceApplication
{
  if (!NSThread.isMainThread) {
    __block BOOL handled = NO;
    dispatch_sync(dispatch_get_main_queue(), ^{
      handled = [self handleOpenURL:url sourceApplication:sourceApplication];
    });
    return handled;
  }
  AstryxAuthFlight *flight = sFlight;
  if (flight == nil || !flight.safariView || url == nil || !AstryxFlightMatches(flight, url)) return NO;
  NSURL *restored = nil;
  NSString *problem = AstryxFlightCheck(flight, url, sourceApplication, &restored);
  if (problem != nil) {
    // Dropped, never routed: the session keeps waiting for its own callback.
    os_log_info(os_log_create("org.astryx.platform", "auth"), "dropped a callback for the open sign-in: %{public}@", problem);
    return YES;
  }
  AstryxSettle(flight, Result(@"success", restored.absoluteString, nil, nil));
  return YES;
}

- (void)safariViewControllerDidFinish:(UIViewController *)controller
{
  AstryxAuthFlight *flight = sFlight;
  if (flight != nil && flight.safari == controller) {
    flight.safari = nil; // already dismissed by the person
    AstryxSettle(flight, Result(@"cancelled", nil, nil, nil));
  }
}

- (void)cancel
{
  // Only this runtime's own placeholder (another host's sign-in follow-up is not this caller's to end).
  if (sPlaceholder != nil && [sPlaceholder.ns isEqualToString:_namespaceProvider()]) AstryxHidePlaceholder(YES, nil);
  AstryxAuthFlight *flight = sFlight;
  if (flight == nil || flight.owner != self) return;
  // ASWebAuthenticationSession calls no completion handler after cancel; settle here.
  [flight.session cancel];
  AstryxSettle(flight, Result(@"cancelled", nil, nil, nil));
}

- (void)invalidate
{
  NSString *ns = _namespaceProvider();
  dispatch_async(dispatch_get_main_queue(), ^{
    // This runtime is going away: its own placeholder goes with it; another host's stays up.
    if (sPlaceholder != nil && [sPlaceholder.ns isEqualToString:ns]) AstryxHidePlaceholder(NO, nil);
    AstryxAuthFlight *flight = sFlight;
    if (flight != nil && (flight.owner == self || flight.owner == nil)) {
      [flight.session cancel];
      AstryxSettle(flight, Result(@"cancelled", nil, nil, nil));
    }
  });
}

- (void)getRedirectUri:(AstryxAuthSessionSeamAuthRedirectRequest *)request resolve:(void (^)(AstryxAuthSessionSeamAuthRedirectResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *scheme = request.callbackScheme.length > 0 ? request.callbackScheme : AstryxAuthConfiguredSchemes().firstObject;
  NSString *ns = _namespaceProvider();
  NSCharacterSet *invalid = [NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-."].invertedSet;
  if (scheme.length == 0 || [scheme rangeOfCharacterFromSet:invalid].location != NSNotFound) {
    resolve([[AstryxAuthSessionSeamAuthRedirectResult alloc] initWithStatus:@"error" uri:@"" namespaceField:ns reason:@"invalid-url" message:@"A URL scheme (letters, digits, + - .)"]);
    return;
  }
  resolve([[AstryxAuthSessionSeamAuthRedirectResult alloc] initWithStatus:@"ok" uri:AstryxAuthRedirectURI(scheme, ns, request.path) namespaceField:ns reason:@"" message:@""]);
}

- (void)createPkce:(AstryxAuthSessionSeamAuthPkceRequest *)request resolve:(void (^)(AstryxAuthSessionSeamAuthPkceResult *))resolve reject:(AstryxSeamReject)reject
{
  NSString *verifier = AstryxAuthRandom(32);
  NSString *state = AstryxAuthRandom(16);
  if (verifier == nil || state == nil) {
    resolve([[AstryxAuthSessionSeamAuthPkceResult alloc] initWithStatus:@"error" verifier:@"" challenge:@"" method:@"" state:@"" reason:@"error" message:@"The secure random generator failed."]);
    return;
  }
  resolve([[AstryxAuthSessionSeamAuthPkceResult alloc] initWithStatus:@"ok" verifier:verifier challenge:AstryxAuthChallenge(verifier) method:@"S256" state:state reason:@"" message:@""]);
}

- (UIWindow *)presentationAnchorForWebAuthenticationSession:(id)session
{
  // The calling surface's window (the flight's anchor); failing that, the foreground scene's key window — never the
  // process-wide window list, which UIScene apps deprecate and whose first entry may belong to another scene.
  if (sFlight.anchor != nil) return sFlight.anchor;
  // The key window may be a Preview project's (it is while one shows): the app's own sign-in anchors on the host's
  // chrome window above it instead (a project's flight always carries its own surface's window as the anchor).
  UIWindow *key = _keyWindowProvider != nil ? _keyWindowProvider() : nil;
  UIWindow *overProject = AstryxAppPresenterOverProject(key).view.window;
  return overProject ?: key;
}

// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxAuthSession.ts).
static const double kModuleVersion = 1;

- (AstryxAuthSessionSeamConstants *)constants
{
  return [[AstryxAuthSessionSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end

// The registry's URL claim (AstryxPlatformRegistry.openURLClaimer), set when the pod loads: the app's delegates calling
// AstryxOpenURLClaimURL / AstryxOpenURLUnclaimedContexts (AstryxOpenURLClaim.h) reach this pod's claim through it.
// Its own class, so the registration does not depend on the engine's module class.
@interface AstryxAuthSessionClaimRegistration : NSObject
@end

@implementation AstryxAuthSessionClaimRegistration

+ (void)load
{
  AstryxPlatformRegistry.shared.openURLClaimer = ^BOOL(NSURL *url, NSString *_Nullable sourceApplication) {
    return [AstryxAuthSessionService handleOpenURL:url sourceApplication:sourceApplication];
  };
}

@end

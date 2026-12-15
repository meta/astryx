// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxPlatformRegistry.h.
#import "AstryxPlatformRegistry.h"

#import <os/log.h>
#import <React/RCTComponentViewFactory.h>

@interface AstryxNamespaceClearerToken : NSObject
@property (nonatomic, copy) AstryxNamespaceClearer clearer;
@end
@implementation AstryxNamespaceClearerToken
@end

/** Debug builds: a single handler replaced by a different non-nil one (two pods claiming one seam). Last one wins. */
static void AstryxRegistryReplaced(const char *slot, id _Nullable previous, id _Nullable next)
{
#if DEBUG
  if (previous != nil && next != nil && previous != next) {
    os_log_fault(os_log_create("org.astryx.platform", "registry"), "%{public}s replaced: %{public}@ -> %{public}@ (last registration wins)", slot, NSStringFromClass([previous class]), NSStringFromClass([next class]));
  }
#endif
}

@implementation AstryxPlatformRegistry {
  NSMutableArray<AstryxNamespaceClearerToken *> *_clearers;
  NSMutableDictionary<NSString *, NSNumber *> *_revisions;
  NSMutableSet<NSString *> *_features;
  id<AstryxCapabilityPolicy> _capabilityPolicy;
  id<AstryxClientCertificateProvider> _clientCertificateProvider;
  AstryxExternalLinkHandler _externalLinkHandler;
  AstryxNamespaceForView _namespaceForView;
  NSString *_forcedNamespaceForAppViews;
  AstryxPreviewHostsLiveCheck _previewHostsLive;
  AstryxSealedAssetData _sealedAssetData;
  NSMutableOrderedSet<NSString *> *_linked;
  NSMutableArray<Class> *_pendingViews;
}

// The single-handler slots: atomic (@synchronized on self) with the Debug replacement warning.
#define ASTRYX_REGISTRY_SLOT(Type, getter, Setter, ivar, retain) \
  - (Type)getter \
  { \
    @synchronized(self) { return ivar; } \
  } \
  - (void)Setter:(Type)value \
  { \
    @synchronized(self) { \
      AstryxRegistryReplaced(#getter, ivar, value); \
      ivar = retain; \
    } \
  }

ASTRYX_REGISTRY_SLOT(id<AstryxCapabilityPolicy>, capabilityPolicy, setCapabilityPolicy, _capabilityPolicy, value)
ASTRYX_REGISTRY_SLOT(id<AstryxClientCertificateProvider>, clientCertificateProvider, setClientCertificateProvider, _clientCertificateProvider, value)
ASTRYX_REGISTRY_SLOT(AstryxExternalLinkHandler, externalLinkHandler, setExternalLinkHandler, _externalLinkHandler, [value copy])
// namespaceForView: the registered resolver, or — under the test probe's forced namespace — a wrapper that sends the
// views the resolver gives the app to that project (the resolver's own answer wins). Made per read; the probe is off in
// every build not launched with its argument, where the slot is a plain read.
- (AstryxNamespaceForView)namespaceForView
{
  @synchronized(self) {
    if (_forcedNamespaceForAppViews == nil) return _namespaceForView;
    AstryxNamespaceForView inner = _namespaceForView;
    NSString *forced = _forcedNamespaceForAppViews;
    return ^NSString *_Nullable(UIView *view) {
      NSString *own = inner != nil ? inner(view) : nil;
      return own ?: forced;
    };
  }
}
- (void)setNamespaceForView:(AstryxNamespaceForView)value
{
  @synchronized(self) {
    AstryxRegistryReplaced("namespaceForView", _namespaceForView, value);
    _namespaceForView = [value copy];
  }
}
- (NSString *)forcedNamespaceForAppViews
{
  @synchronized(self) { return _forcedNamespaceForAppViews; }
}
- (void)setForcedNamespaceForAppViews:(NSString *)value
{
  @synchronized(self) { _forcedNamespaceForAppViews = [value copy]; }
}
ASTRYX_REGISTRY_SLOT(AstryxPreviewHostsLiveCheck, previewHostsLive, setPreviewHostsLive, _previewHostsLive, [value copy])
ASTRYX_REGISTRY_SLOT(AstryxSealedAssetData, sealedAssetData, setSealedAssetData, _sealedAssetData, [value copy])
#undef ASTRYX_REGISTRY_SLOT

+ (AstryxPlatformRegistry *)shared
{
  static AstryxPlatformRegistry *registry;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    registry = [AstryxPlatformRegistry new];
  });
  return registry;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _clearers = [NSMutableArray array];
    _revisions = [NSMutableDictionary dictionary];
    _features = [NSMutableSet set];
    _linked = [NSMutableOrderedSet orderedSet];
    _pendingViews = [NSMutableArray array];
  }
  return self;
}

- (void)setRevision:(NSInteger)revision forComponent:(NSString *)name
{
  if (name.length == 0) return;
  @synchronized(_revisions) {
#if DEBUG
    NSNumber *previous = _revisions[name];
    if (previous != nil && previous.integerValue != revision) NSLog(@"AstryxPlatformRegistry: %@ registered again (revision %ld replaces %ld)", name, (long)revision, (long)previous.integerValue);
#endif
    _revisions[name] = @(revision); // the last registration of a name wins
  }
}

- (void)linkCapability:(NSString *)name componentViewClasses:(NSArray<Class> *)classes
{
  if (name.length == 0) return;
  @synchronized(_linked) {
    [_linked addObject:name];
    [_pendingViews addObjectsFromArray:classes];
  }
  if (classes.count == 0) return;
  // Never inside +load (React Native's C++ statics may not be set up yet). The first of: the app delegate's
  // didFinishLaunching returning (UIApplicationDidFinishLaunchingNotification, posted synchronously on the main thread
  // before the first scene connects and before any JavaScript bundle can have run), or the main queue's first turn.
  static dispatch_once_t observe;
  dispatch_once(&observe, ^{
    [NSNotificationCenter.defaultCenter addObserverForName:UIApplicationDidFinishLaunchingNotification object:nil queue:nil usingBlock:^(NSNotification *note) {
      [AstryxPlatformRegistry.shared registerPendingComponentViews];
    }];
  });
  dispatch_async(dispatch_get_main_queue(), ^{
    [AstryxPlatformRegistry.shared registerPendingComponentViews];
  });
}

- (void)registerPendingComponentViews
{
  NSArray<Class> *classes;
  @synchronized(_linked) {
    classes = [_pendingViews copy];
    [_pendingViews removeAllObjects];
  }
  if (classes.count == 0) return;
  RCTComponentViewFactory *factory = [RCTComponentViewFactory currentComponentViewFactory];
  for (Class viewClass in classes) [factory registerComponentViewClass:viewClass];
}

- (NSArray<NSString *> *)linkedCapabilities
{
  @synchronized(_linked) {
    return _linked.array;
  }
}

- (NSDictionary<NSString *, NSNumber *> *)componentRevisions
{
  @synchronized(_revisions) {
    return [_revisions copy];
  }
}

- (void)addFeature:(NSString *)feature forContract:(NSString *)contract
{
  if (feature.length == 0 || contract.length == 0) return;
  @synchronized(_features) {
    [_features addObject:[NSString stringWithFormat:@"%@.%@", contract, feature]];
  }
}

- (NSArray<NSString *> *)contractFeatures
{
  @synchronized(_features) {
    return [_features.allObjects sortedArrayUsingSelector:@selector(compare:)];
  }
}

- (id<NSObject>)addNamespaceClearer:(AstryxNamespaceClearer)clearer
{
  AstryxNamespaceClearerToken *token = [AstryxNamespaceClearerToken new];
  token.clearer = clearer;
  @synchronized(_clearers) {
    [_clearers addObject:token];
  }
  return token;
}

- (void)removeNamespaceClearer:(id<NSObject>)token
{
  @synchronized(_clearers) {
    [_clearers removeObjectIdenticalTo:(AstryxNamespaceClearerToken *)token];
  }
}

- (void)clearNamespace:(NSString *)ns
{
  NSArray<AstryxNamespaceClearerToken *> *clearers;
  @synchronized(_clearers) {
    clearers = [_clearers copy];
  }
  for (AstryxNamespaceClearerToken *token in clearers) {
    token.clearer(ns);
  }
}

@end

NSURLCredential *_Nullable AstryxClientCertificateCredential(NSString *ns, NSString *host)
{
  return [AstryxPlatformRegistry.shared.clientCertificateProvider credentialForHost:host namespace:ns];
}

NSArray *_Nullable AstryxClientCertificateStreamCertificates(NSString *ns, NSString *host)
{
  return [AstryxPlatformRegistry.shared.clientCertificateProvider streamCertificatesForHost:host namespace:ns];
}

BOOL AstryxClientCertificatesServeNamespace(NSString *ns)
{
  id<AstryxClientCertificateProvider> provider = AstryxPlatformRegistry.shared.clientCertificateProvider;
  return provider != nil && [provider presentsInNamespace:ns];
}


void AstryxClientCertificatesRemoveAll(NSString *ns)
{
  [AstryxPlatformRegistry.shared.clientCertificateProvider removeCertificatesForNamespace:ns];
}

BOOL AstryxClientCertificatePresentsAtHost(NSURL *_Nullable original, NSString *_Nullable host, NSInteger port)
{
  NSString *wanted = original.host.lowercaseString;
  if (wanted.length == 0 || host.length == 0) return NO;
  if (![wanted isEqualToString:host.lowercaseString]) return NO;
  NSInteger originalPort = original.port != nil ? original.port.integerValue : ([original.scheme.lowercaseString isEqualToString:@"https"] ? 443 : 80);
  return port == 0 || port == originalPort;
}

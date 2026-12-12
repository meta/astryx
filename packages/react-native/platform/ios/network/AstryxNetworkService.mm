// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNetwork: whether the device has a usable network path, over what, metered or constrained, and its changes.
//
// One nw_path_monitor per module instance, started when the module is created and cancelled when it is invalidated,
// delivering on a private serial queue. `connected` has one meaning on every platform: a
// default route to the internet exists — here the path's status is `satisfied` (not `requiresConnection`, which an
// on-demand VPN reports before it connects; Android: the default network carries INTERNET; the engine: a default route
// exists). It is not validated connectivity (a captive portal before sign-in reads connected everywhere; nw_path has no
// such signal) and not a promise that a server answers. `type` is the first interface type the path uses of Wi-Fi, cellular,
// wired Ethernet, other (loopback, a VPN's own interface); `none` without a path. `expensive` is the path's
// isExpensive (cellular, a personal hotspot); `constrained` is Low Data Mode. The change event fires only when one of
// those four values changes, never for the monitor's first report (getState answers that).
//
// Version 2: the calling runtime's cookie jar (AstryxProjectNetworking.mm): `getCookies` lists the names the jar would
// send to a URL, `clearCookies` empties it (the app's shared jar for the app, the project's own in a Preview project).
//
// Version 4 (AstryxCookies, src/network/cookies.ts): `setCookie` stores one cookie in that jar, `listCookies` lists the
// cookies it would send to a URL (an HttpOnly cookie's value is never handed over), `removeCookie` deletes the ones of a
// name. JavaScript validates first; this side checks again with the platform's one cookie rule (AstryxCookieRules.mm:
// http(s) URL, token name, cookie-octet value, a path, a domain
// that is the URL's host or a parent of it with at least two labels, SameSite=None only when secure) and never touches
// another runtime's jar: the namespace comes from the calling runtime's bundle URL.
#import "AstryxNetwork.h"
#import "AstryxCookieRules.h"
#import "AstryxPublicSuffix.h"
#import "AstryxProjectNetworking.h"
#import "AstryxUntrustedFetch.h"
#import "AstryxStorageNamespace.h"

#import <Network/Network.h>

static const double kModuleVersion = 1;

typedef void (^AstryxNetworkStateResolve)(AstryxNetworkSeamStateResult *value);

@implementation AstryxNetworkService {
  NSString * (^_namespaceProvider)(void);
  dispatch_queue_t _queue;
  nw_path_monitor_t _monitor;
  NSDictionary *_state;
  NSMutableArray<AstryxNetworkStateResolve> *_waiting;
  BOOL _invalidated;
}

@synthesize eventSink = _eventSink;

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if (self = [super init]) {
    _namespaceProvider = [namespaceProvider copy];
    _queue = dispatch_queue_create("org.astryx.platform.network", DISPATCH_QUEUE_SERIAL);
    _waiting = [NSMutableArray array];
  }
  return self;
}

/**
 * Starts the path monitor on first use (H10, W2: nothing at module creation): the first getState, which the wrapper's
 * subscribe and useNetworkState make. On the module's queue.
 */
- (void)ensureMonitor
{
  if (_monitor != nil) return;
  _monitor = nw_path_monitor_create();
  nw_path_monitor_set_queue(_monitor, _queue);
  __weak AstryxNetworkService *weakSelf = self;
  nw_path_monitor_set_update_handler(_monitor, ^(nw_path_t path) {
    [weakSelf pathChanged:path];
  });
  nw_path_monitor_start(_monitor);
}

static NSDictionary *AstryxNetworkState(nw_path_t path)
{
  BOOL connected = nw_path_get_status(path) == nw_path_status_satisfied;
  NSString *type = @"none";
  if (nw_path_uses_interface_type(path, nw_interface_type_wifi)) {
    type = @"wifi";
  } else if (nw_path_uses_interface_type(path, nw_interface_type_cellular)) {
    type = @"cellular";
  } else if (nw_path_uses_interface_type(path, nw_interface_type_wired)) {
    type = @"ethernet";
  } else if (connected) {
    type = @"other";
  }
  return @{
    @"connected" : @(connected),
    @"type" : type,
    @"expensive" : @(nw_path_is_expensive(path)),
    @"constrained" : @(nw_path_is_constrained(path)),
  };
}

/** On the monitor's queue. */
- (void)pathChanged:(nw_path_t)path
{
  NSDictionary *next = AstryxNetworkState(path);
  NSDictionary *previous = _state;
  _state = next;
  for (AstryxNetworkStateResolve resolve in _waiting) resolve([self result:next]);
  [_waiting removeAllObjects];
  if (previous != nil && ![previous isEqualToDictionary:next]) {
    [self.eventSink onNetworkChange:[next[@"connected"] boolValue] type:next[@"type"] expensive:[next[@"expensive"] boolValue] constrained:[next[@"constrained"] boolValue]];
  }
}

- (AstryxNetworkSeamStateResult *)result:(NSDictionary *)state
{
  return [[AstryxNetworkSeamStateResult alloc] initWithStatus:@"ok"
                                                    connected:[state[@"connected"] boolValue]
                                                         type:state[@"type"]
                                                    expensive:[state[@"expensive"] boolValue]
                                                  constrained:[state[@"constrained"] boolValue]
                                                       reason:@""
                                                      message:@""];
}

- (void)getState:(AstryxNetworkSeamStateRequest *)request resolve:(void (^)(AstryxNetworkSeamStateResult *value))resolve reject:(AstryxSeamReject)reject
{
  dispatch_async(_queue, ^{
    if (self->_invalidated) {
      resolve([[AstryxNetworkSeamStateResult alloc] initWithStatus:@"error" connected:NO type:@"unknown" expensive:NO constrained:NO reason:@"unavailable" message:@"The module was invalidated"]);
      return;
    }
    [self ensureMonitor];
    if (self->_state != nil) {
      resolve([self result:self->_state]);
    } else {
      // The monitor's first report is on its way (it follows start at once); answer with it.
      [self->_waiting addObject:resolve];
    }
  });
}

- (void)getCookies:(AstryxNetworkSeamCookiesRequest *)request resolve:(void (^)(AstryxNetworkSeamCookiesResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = _namespaceProvider();
  NSURL *url = [NSURL URLWithString:request.url ?: @""];
  if (url == nil || url.host.length == 0) {
    resolve([[AstryxNetworkSeamCookiesResult alloc] initWithStatus:@"error" names:@[] removed:0 namespaceField:ns reason:@"invalid-url" message:@"An http(s) URL"]);
    return;
  }
  NSMutableArray<NSString *> *names = [NSMutableArray array];
  for (NSHTTPCookie *cookie in [AstryxCookieStorageForNamespace(ns) cookiesForURL:url]) [names addObject:cookie.name];
  resolve([[AstryxNetworkSeamCookiesResult alloc] initWithStatus:@"ok" names:names removed:0 namespaceField:ns reason:@"" message:@""]);
}

- (void)clearCookies:(AstryxNetworkSeamCookiesRequest *)request resolve:(void (^)(AstryxNetworkSeamCookiesResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = _namespaceProvider();
  NSUInteger removed = AstryxClearCookiesForNamespace(ns);
  resolve([[AstryxNetworkSeamCookiesResult alloc] initWithStatus:@"ok" names:@[] removed:removed namespaceField:ns reason:@"" message:@""]);
}

- (void)getDomainInfo:(AstryxNetworkSeamDomainInfoRequest *)request resolve:(void (^)(AstryxNetworkSeamDomainInfoResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *host = request.host ?: @"";
  NSString *suffix = AstryxPublicSuffixOf(host);
  if (suffix == nil) {
    resolve([[AstryxNetworkSeamDomainInfoResult alloc] initWithStatus:@"error" publicSuffix:@"" registrableDomain:@"" isPublicSuffix:NO listVersion:AstryxPublicSuffixListVersion() reason:@"invalid-host" message:@"A host name with no empty label"]);
    return;
  }
  NSString *registrable = AstryxRegistrableDomain(host);
  resolve([[AstryxNetworkSeamDomainInfoResult alloc] initWithStatus:@"ok" publicSuffix:suffix registrableDomain:registrable ?: @"" isPublicSuffix:registrable == nil listVersion:AstryxPublicSuffixListVersion() reason:@"" message:@""]);
}

#pragma mark - Version 4: AstryxCookies

static AstryxNetworkSeamCookieWriteResult *AstryxCookieWriteResult(NSString *status, NSInteger removed, NSString *ns, NSString *reason, NSString *message)
{
  return [[AstryxNetworkSeamCookieWriteResult alloc] initWithStatus:status removed:(double)removed namespaceField:ns ?: @"" reason:reason ?: @"" message:message ?: @""];
}

static NSString *AstryxSameSiteName(NSHTTPCookie *cookie)
{
  if (@available(iOS 13.0, *)) {
    NSString *policy = cookie.sameSitePolicy.lowercaseString;
    if ([policy isEqualToString:@"lax"] || [policy isEqualToString:@"strict"] || [policy isEqualToString:@"none"]) return policy;
  }
  return @"";
}

- (void)setCookie:(AstryxNetworkSeamSetCookieRequest *)request resolve:(void (^)(AstryxNetworkSeamCookieWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = _namespaceProvider();
  NSURL *url = AstryxCookieURL(request.url);
  NSString *name = request.name, *value = request.value, *path = request.path.length > 0 ? request.path : @"/";
  NSString *domain = request.domain ?: @"", *sameSite = request.sameSite.lowercaseString ?: @"lax";
  BOOL secure = request.secure;
  // The platform's one cookie rule (AstryxCookieRules.mm; the web view's session cookies go through it too).
  NSString *problem = AstryxCookieCheck(url, name, value, path, domain, secure, sameSite);
  if (problem != nil) return resolve(AstryxCookieWriteResult(@"error", 0, ns, @"invalid-cookie", problem));
  // A domain equal to the host is a host-only cookie (RFC 6265bis 5.6), as the JavaScript side makes it.
  if ([domain.lowercaseString isEqualToString:url.host.lowercaseString]) domain = @"";

  NSMutableDictionary *properties = [NSMutableDictionary dictionary];
  properties[NSHTTPCookieName] = name;
  properties[NSHTTPCookieValue] = value;
  properties[NSHTTPCookiePath] = path;
  properties[NSHTTPCookieOriginURL] = url;
  // A domain with a leading dot is a domain cookie; the bare host is host-only.
  properties[NSHTTPCookieDomain] = domain.length > 0 ? [@"." stringByAppendingString:domain.lowercaseString] : url.host.lowercaseString;
  if (secure) properties[NSHTTPCookieSecure] = @"TRUE";
  if (request.httpOnly) properties[@"HttpOnly"] = @"TRUE";
  if (@available(iOS 13.0, *)) {
    if ([sameSite isEqualToString:@"lax"]) properties[NSHTTPCookieSameSitePolicy] = NSHTTPCookieSameSiteLax;
    if ([sameSite isEqualToString:@"strict"]) properties[NSHTTPCookieSameSitePolicy] = NSHTTPCookieSameSiteStrict;
  }
  double expires = request.expires;
  if (expires >= 0) {
    properties[NSHTTPCookieExpires] = [NSDate dateWithTimeIntervalSince1970:expires / 1000.0];
  } else {
    properties[NSHTTPCookieDiscard] = @"TRUE";
  }
  NSHTTPCookie *cookie = [NSHTTPCookie cookieWithProperties:properties];
  if (cookie == nil) return resolve(AstryxCookieWriteResult(@"error", 0, ns, @"invalid-cookie", @"The cookie store refused it"));
  NSHTTPCookieStorage *jar = AstryxCookieStorageForNamespace(ns);
  if (expires >= 0 && expires <= NSDate.date.timeIntervalSince1970 * 1000.0) {
    // Already expired: the browser rule is removal of the same cookie.
    for (NSHTTPCookie *old in [jar.cookies copy]) {
      if ([old.name isEqualToString:cookie.name] && [old.domain isEqualToString:cookie.domain] && [old.path isEqualToString:cookie.path]) [jar deleteCookie:old];
    }
  } else {
    [jar setCookie:cookie];
  }
  resolve(AstryxCookieWriteResult(@"ok", 0, ns, @"", @""));
}

/** Fetch redirect modes need the project's own request handler (AstryxProjectNetworking.mm); the app keeps React Native's. */
- (BOOL)redirectModes
{
  return ![_namespaceProvider() isEqualToString:@"app"];
}

- (void)listCookies:(AstryxNetworkSeamCookiesRequest *)request resolve:(void (^)(AstryxNetworkSeamCookieListResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = _namespaceProvider();
  NSURL *url = AstryxCookieURL(request.url);
  if (url == nil) return resolve([[AstryxNetworkSeamCookieListResult alloc] initWithStatus:@"error" cookies:@[] namespaceField:ns reason:@"invalid-url" message:@"An http(s) URL"]);
  NSMutableArray<AstryxNetworkSeamCookieRow *> *rows = [NSMutableArray array];
  for (NSHTTPCookie *cookie in [AstryxCookieStorageForNamespace(ns) cookiesForURL:url]) {
    [rows addObject:[[AstryxNetworkSeamCookieRow alloc] initWithName:cookie.name ?: @""
                                                              // An HttpOnly cookie's value stays native.
                                                              value:cookie.isHTTPOnly ? @"" : (cookie.value ?: @"")
                                                             domain:cookie.domain ?: @""
                                                               path:cookie.path ?: @"/"
                                                             secure:cookie.isSecure
                                                           httpOnly:cookie.isHTTPOnly
                                                           sameSite:AstryxSameSiteName(cookie)
                                                            expires:cookie.expiresDate != nil ? cookie.expiresDate.timeIntervalSince1970 * 1000.0 : -1]];
  }
  resolve([[AstryxNetworkSeamCookieListResult alloc] initWithStatus:@"ok" cookies:rows namespaceField:ns reason:@"" message:@""]);
}

#pragma mark - Version 5: fetchUntrusted

- (void)fetchUntrusted:(AstryxNetworkSeamUntrustedFetchRequest *)request resolve:(void (^)(AstryxNetworkSeamUntrustedFetchResult *value))resolve reject:(AstryxSeamReject)reject
{
  // The app's runtime only: a Preview project's fetch goes through its own network policy (AstryxProjectNetworking);
  // this path would be a second door around it.
  if (![_namespaceProvider() isEqualToString:@"app"]) {
    resolve([[AstryxNetworkSeamUntrustedFetchResult alloc] initWithStatus:@"error" reason:@"not-allowed" message:@"A Preview project's requests go through its own network policy (fetch); fetchUntrusted is the app's." httpStatus:0 statusText:@"" headers:@[] url:request.url ?: @"" bodyBase64:@"" bytes:0]);
    return;
  }
  NSMutableArray<NSDictionary<NSString *, NSString *> *> *headers = [NSMutableArray array];
  for (AstryxNetworkSeamUntrustedFetchHeader *header in request.headers ?: @[]) {
    NSString *name = header.name;
    NSString *value = header.value;
    if (name != nil && value != nil) [headers addObject:@{@"name" : name, @"value" : value}];
  }
  double connect = request.connectTimeoutMs != nil ? request.connectTimeoutMs.doubleValue : 10000;
  double total = request.totalTimeoutMs != nil ? request.totalTimeoutMs.doubleValue : 30000;
  long long maxBytes = request.maxBytes != nil ? (long long)request.maxBytes.doubleValue : 0;
  [AstryxUntrustedFetch run:request.url method:request.method headers:headers connectTimeoutMs:connect totalTimeoutMs:total maxBytes:maxBytes completion:^(NSDictionary *result) {
    NSMutableArray<AstryxNetworkSeamUntrustedFetchHeader *> *answered = [NSMutableArray array];
    for (NSDictionary *header in result[@"headers"]) {
      [answered addObject:[[AstryxNetworkSeamUntrustedFetchHeader alloc] initWithName:header[@"name"] value:header[@"value"]]];
    }
    resolve([[AstryxNetworkSeamUntrustedFetchResult alloc] initWithStatus:result[@"status"]
                                                                   reason:result[@"reason"]
                                                                  message:result[@"message"]
                                                               httpStatus:[result[@"httpStatus"] doubleValue]
                                                               statusText:result[@"statusText"]
                                                                  headers:answered
                                                                      url:result[@"url"]
                                                               bodyBase64:result[@"bodyBase64"]
                                                                    bytes:[result[@"bytes"] doubleValue]]);
  }];
}

- (void)removeCookie:(AstryxNetworkSeamRemoveCookieRequest *)request resolve:(void (^)(AstryxNetworkSeamCookieWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = _namespaceProvider();
  NSURL *url = AstryxCookieURL(request.url);
  if (url == nil) return resolve(AstryxCookieWriteResult(@"error", 0, ns, @"invalid-url", @"An http(s) URL"));
  NSHTTPCookieStorage *jar = AstryxCookieStorageForNamespace(ns);
  NSInteger removed = 0;
  for (NSHTTPCookie *cookie in [jar cookiesForURL:url]) {
    if (![cookie.name isEqualToString:request.name]) continue;
    [jar deleteCookie:cookie];
    removed++;
  }
  resolve(AstryxCookieWriteResult(@"ok", removed, ns, @"", @""));
}

- (void)invalidate
{
  dispatch_async(_queue, ^{
    self->_invalidated = YES;
    if (self->_monitor != nil) nw_path_monitor_cancel(self->_monitor);
    self->_monitor = nil;
    for (AstryxNetworkStateResolve resolve in self->_waiting) {
      resolve([[AstryxNetworkSeamStateResult alloc] initWithStatus:@"error" connected:NO type:@"unknown" expensive:NO constrained:NO reason:@"unavailable" message:@"The module was invalidated"]);
    }
    [self->_waiting removeAllObjects];
  });
}

- (AstryxNetworkSeamConstants *)constants
{
  return [[AstryxNetworkSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end

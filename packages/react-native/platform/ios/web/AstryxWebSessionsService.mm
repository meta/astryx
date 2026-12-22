// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebSessions: the web view's session registry (web view revision 4). `create` validates an embedded page's
// session — each cookie under the platform's one cookie rule (AstryxCookieRules.h, AstryxSessionCookieCheck: a plain
// name, value and path for one host, the `__Host-` prefix rule), cookies need an ephemeral store, a pin is an https
// origin — and keeps it in memory under a random id (16 bytes from the system generator, base64url) together with
// the namespace of the runtime that created it; AstryxWebView's `sessionId` prop names it, and the view applies it only
// when the view's own runtime is that namespace. Nothing is written to disk and nothing about a session is logged; a
// session ends with `remove` or when the process ends. A view that loaded with a session keeps its store after `remove`.
// Version 2 (web view revision 7): the request's `allowsPageStorage` rides in the record (AstryxWebView applies it as
// the flat prop).
#import "AstryxWebSessions.h"
#import <AstryxPlatform/AstryxCookieRules.h>
#import <AstryxPlatform/AstryxStorageNamespace.h>

#import <Security/Security.h>

static const double kModuleVersion = 1;

@interface AstryxWebSessionRecord ()
@property (nonatomic, copy, readwrite) NSArray<NSDictionary<NSString *, NSString *> *> *cookies;
@property (nonatomic, readwrite) BOOL ephemeral;
@property (nonatomic, readwrite) BOOL allowsPageStorage;
@property (nonatomic, copy, readwrite, nullable) NSString *pinnedOrigin;
@property (nonatomic, copy, readwrite, nullable) NSString *pinnedPathPrefix;
@property (nonatomic, copy) NSString *ns;
@end

@implementation AstryxWebSessionRecord
@end

static NSMutableDictionary<NSString *, AstryxWebSessionRecord *> *AstryxSessionTable(void)
{
  static NSMutableDictionary<NSString *, AstryxWebSessionRecord *> *table;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    table = [NSMutableDictionary new];
  });
  return table;
}

AstryxWebSessionRecord *_Nullable AstryxWebSessionLookup(NSString *sessionId, NSString *ns)
{
  NSMutableDictionary *table = AstryxSessionTable();
  @synchronized(table) {
    AstryxWebSessionRecord *record = table[sessionId];
    return record != nil && [record.ns isEqualToString:ns] ? record : nil;
  }
}

static AstryxWebSessionsSeamWebSessionCreateResult *AstryxCreateResult(NSString *status, NSString *sessionId, NSString *reason, NSString *message)
{
  return [[AstryxWebSessionsSeamWebSessionCreateResult alloc] initWithStatus:status sessionId:sessionId ?: @"" reason:reason ?: @"" message:message ?: @""];
}

@implementation AstryxWebSessionsService {
  NSString * (^_namespaceProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

- (void)create:(AstryxWebSessionsSeamWebSessionCreateRequest *)request resolve:(void (^)(AstryxWebSessionsSeamWebSessionCreateResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSMutableArray<NSDictionary<NSString *, NSString *> *> *cookies = [NSMutableArray array];
  if (request.cookies != nil) {
    for (AstryxWebSessionsSeamWebSessionCookieInput *cookie in request.cookies) {
      NSString *name = cookie.name ?: @"", *value = cookie.value ?: @"", *domain = (cookie.domain ?: @"").lowercaseString;
      NSString *path = cookie.path.length > 0 ? cookie.path : @"/";
      // The page is not known yet: the cookie's own host stands in; the view checks it against the page when it loads.
      NSString *problem = AstryxSessionCookieCheck(nil, name, value, domain, path);
      if (problem != nil) {
        resolve(AstryxCreateResult(@"error", nil, @"invalid-config", problem));
        return;
      }
      [cookies addObject:@{@"name" : name, @"value" : value, @"domain" : domain, @"path" : path}];
    }
  }
  BOOL ephemeral = request.isEphemeral != nil ? request.isEphemeral.boolValue : YES;
  if (cookies.count > 0 && !ephemeral) {
    resolve(AstryxCreateResult(@"error", nil, @"invalid-config", @"Session cookies need an ephemeral store (isEphemeral)"));
    return;
  }
  NSString *pinned = request.pinnedOrigin ?: @"";
  NSString *pinOrigin = nil;
  if (pinned.length > 0) {
    NSURL *url = [NSURL URLWithString:pinned];
    if (url == nil || ![url.scheme.lowercaseString isEqualToString:@"https"] || url.host.length == 0) {
      resolve(AstryxCreateResult(@"error", nil, @"invalid-config", @"pinnedOrigin is an https origin"));
      return;
    }
    // The default port dropped, as the views' OriginOf writes it (`:443` never matched).
    pinOrigin = url.port != nil && url.port.integerValue != 443 ? [NSString stringWithFormat:@"https://%@:%@", url.host.lowercaseString, url.port] : [@"https://" stringByAppendingString:url.host.lowercaseString];
  }
  NSString *prefix = request.pinnedPathPrefix ?: @"";
  if (prefix.length > 0 && (pinOrigin == nil || ![prefix hasPrefix:@"/"])) {
    resolve(AstryxCreateResult(@"error", nil, @"invalid-config", @"pinnedPathPrefix starts with / and goes with pinnedOrigin"));
    return;
  }
  uint8_t bytes[16];
  if (SecRandomCopyBytes(kSecRandomDefault, sizeof bytes, bytes) != errSecSuccess) {
    resolve(AstryxCreateResult(@"error", nil, @"error", @"The secure random generator failed"));
    return;
  }
  NSString *sessionId = [[[[[NSData dataWithBytes:bytes length:sizeof bytes] base64EncodedStringWithOptions:0] stringByReplacingOccurrencesOfString:@"+" withString:@"-"] stringByReplacingOccurrencesOfString:@"/" withString:@"_"] stringByReplacingOccurrencesOfString:@"=" withString:@""];
  AstryxWebSessionRecord *record = [AstryxWebSessionRecord new];
  record.cookies = cookies;
  record.ephemeral = ephemeral;
  // Version 2: an older JavaScript sends no key; the page keeps its storage then.
  record.allowsPageStorage = request.allowsPageStorage != nil ? request.allowsPageStorage.boolValue : YES;
  record.pinnedOrigin = pinOrigin;
  record.pinnedPathPrefix = prefix.length > 0 ? prefix : nil;
  record.ns = _namespaceProvider();
  NSMutableDictionary *table = AstryxSessionTable();
  @synchronized(table) {
    table[sessionId] = record;
  }
  resolve(AstryxCreateResult(@"ok", sessionId, @"", @""));
}

- (void)remove:(AstryxWebSessionsSeamWebSessionRemoveRequest *)request resolve:(void (^)(AstryxWebSessionsSeamWebSessionRemoveResult *value))resolve reject:(AstryxSeamReject)reject
{
  NSString *ns = _namespaceProvider();
  NSMutableDictionary *table = AstryxSessionTable();
  @synchronized(table) {
    AstryxWebSessionRecord *record = table[request.sessionId ?: @""];
    // Only the runtime that created a session removes it; an unknown id is already gone.
    if (record != nil && [record.ns isEqualToString:ns]) [table removeObjectForKey:request.sessionId];
  }
  resolve([[AstryxWebSessionsSeamWebSessionRemoveResult alloc] initWithStatus:@"ok" reason:@"" message:@""]);
}

- (AstryxWebSessionsSeamConstants *)constants
{
  return [[AstryxWebSessionsSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end

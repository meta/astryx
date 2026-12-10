// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCrossOriginRule: the consolidated API review's redirect rule (§8), which a project's `fetch` follows too.
//
// - A hop is cross-origin when the scheme, host or port differs (default ports filled in).
// - https → http is refused in every mode.
// - `follow` (default): at most 20 hops; a cross-origin hop drops `Authorization`, `Proxy-Authorization`, an explicit
//   `Cookie` and every caller header outside the safe list (`Accept*`, `User-Agent`, `Range`, `If-*`, and
//   `Content-Type` only when a body is re-sent); the session's cookie handling re-adds the new URL's cookies only when
//   credentials are included (HTTPShouldHandleCookies). A same-origin hop keeps every header.
// - `same-origin`: a cross-origin hop fails; `error`: any redirect fails.
// - 303, and 301/302 after a POST, become a GET without a body (and without its Content-Type).
// Built from the original request's headers, not the system's proposed request (Foundation copies every header across
// origins, Authorization included).
#import "AstryxCrossOriginRule.h"

static const NSInteger kMaxHops = 20;

BOOL AstryxDownloadHeaderAllowed(NSString *name)
{
  NSString *trimmed = [name stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
  return trimmed.length > 0 && [trimmed caseInsensitiveCompare:@"Origin"] != NSOrderedSame && [trimmed caseInsensitiveCompare:@"X-Astryx-Origin"] != NSOrderedSame;
}

BOOL AstryxRedirectModeFromString(NSString *_Nullable value, AstryxRedirectMode *mode)
{
  if (value.length == 0 || [value isEqualToString:@"follow"]) {
    *mode = AstryxRedirectModeFollow;
    return YES;
  }
  if ([value isEqualToString:@"same-origin"]) {
    *mode = AstryxRedirectModeSameOrigin;
    return YES;
  }
  if ([value isEqualToString:@"error"]) {
    *mode = AstryxRedirectModeError;
    return YES;
  }
  return NO;
}

static NSInteger AstryxPort(NSURL *url)
{
  if (url.port != nil) return url.port.integerValue;
  NSString *scheme = url.scheme.lowercaseString;
  if ([scheme isEqualToString:@"https"]) return 443;
  if ([scheme isEqualToString:@"http"]) return 80;
  return -1;
}

BOOL AstryxSameOrigin(NSURL *a, NSURL *b)
{
  return [a.scheme.lowercaseString isEqualToString:b.scheme.lowercaseString] && [(a.host ?: @"").lowercaseString isEqualToString:(b.host ?: @"").lowercaseString] && AstryxPort(a) == AstryxPort(b);
}

BOOL AstryxIsSafeHeader(NSString *name, BOOL hasBody)
{
  NSString *lower = name.lowercaseString;
  return [lower hasPrefix:@"accept"] || [lower isEqualToString:@"user-agent"] || [lower isEqualToString:@"range"] || [lower hasPrefix:@"if-"] || ([lower isEqualToString:@"content-type"] && hasBody);
}

NSURLRequest *_Nullable AstryxRedirectNext(NSURLRequest *from, NSInteger status, NSURLRequest *next, AstryxRedirectMode mode, NSInteger hops, NSString *_Nullable *_Nullable refusal)
{
  NSURL *location = next.URL;
  NSString *scheme = location.scheme.lowercaseString;
  NSString *message = nil;
  BOOL crossOrigin = location != nil && !AstryxSameOrigin(from.URL, location);
  if (location == nil || location.host.length == 0 || !([scheme isEqualToString:@"https"] || [scheme isEqualToString:@"http"])) {
    message = @"The redirect has no usable http(s) Location";
  } else if ([from.URL.scheme.lowercaseString isEqualToString:@"https"] && [scheme isEqualToString:@"http"]) {
    message = @"A redirect from https to http is refused";
  } else if (mode == AstryxRedirectModeError) {
    message = @"The server redirected (redirect: 'error')";
  } else if (crossOrigin && mode == AstryxRedirectModeSameOrigin) {
    message = @"The server redirected to another origin (redirect: 'same-origin')";
  } else if (hops >= kMaxHops) {
    message = [NSString stringWithFormat:@"More than %ld redirects", (long)kMaxHops];
  }
  if (message != nil) {
    if (refusal != NULL) *refusal = message;
    return nil;
  }
  NSString *method = from.HTTPMethod.uppercaseString ?: @"GET";
  BOOL toGet = status == 303 || ((status == 301 || status == 302) && [method isEqualToString:@"POST"]);
  BOOL hadBody = from.HTTPBody != nil || from.HTTPBodyStream != nil;
  BOOL hasBody = hadBody && !toGet;
  NSMutableURLRequest *result = [from mutableCopy];
  result.URL = location;
  result.mainDocumentURL = location;
  if (toGet && ![method isEqualToString:@"HEAD"]) {
    result.HTTPMethod = @"GET";
    result.HTTPBody = nil;
    result.HTTPBodyStream = nil;
  }
  NSMutableDictionary<NSString *, NSString *> *headers = [NSMutableDictionary dictionary];
  [from.allHTTPHeaderFields enumerateKeysAndObjectsUsingBlock:^(NSString *name, NSString *value, __unused BOOL *stop) {
    NSString *lower = name.lowercaseString;
    if (toGet && [lower isEqualToString:@"content-type"]) return;
    if (crossOrigin && ([lower isEqualToString:@"authorization"] || [lower isEqualToString:@"proxy-authorization"] || [lower isEqualToString:@"cookie"] || !AstryxIsSafeHeader(name, hasBody))) return;
    headers[name] = value;
  }];
  // Setting allHTTPHeaderFields on a mutable copy merges into the copied fields (it never removes one), so each dropped
  // header is removed explicitly: without this a cross-origin hop kept Authorization and Cookie (the XCTest vectors).
  for (NSString *name in from.allHTTPHeaderFields) {
    if (headers[name] == nil) [result setValue:nil forHTTPHeaderField:name];
  }
  result.allHTTPHeaderFields = headers;
  return result;
}

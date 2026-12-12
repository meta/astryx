// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform's one cookie rule on iOS (see AstryxCookieRules.h). Every check is a pure function of its arguments; the
// public-suffix table (AstryxPublicSuffix) answers which parent domains a jar cookie may name.
#import "AstryxCookieRules.h"

#import "AstryxPublicSuffix.h"

static BOOL AstryxMatches(NSString *_Nullable text, NSString *pattern)
{
  if (text == nil) return NO;
  NSRegularExpression *re = [NSRegularExpression regularExpressionWithPattern:pattern options:0 error:nil];
  return [re numberOfMatchesInString:text options:0 range:NSMakeRange(0, text.length)] == 1;
}

NSURL *_Nullable AstryxCookieURL(NSString *_Nullable text)
{
  NSURL *url = text.length > 0 ? [NSURL URLWithString:text] : nil;
  NSString *scheme = url.scheme.lowercaseString;
  if (url == nil || url.host.length == 0 || !([scheme isEqualToString:@"http"] || [scheme isEqualToString:@"https"])) return nil;
  return url;
}

/** Whether `host` is an IP literal (IPv4 dotted or IPv6). */
static BOOL AstryxIsIPHost(NSString *host)
{
  return [host containsString:@":"] || AstryxMatches(host, @"^[0-9]{1,3}(\\.[0-9]{1,3}){3}$");
}

/**
 * `domain` (no leading dot) is the host, or a parent of it that is not a public suffix (the platform's one table). An IP
 * host takes no other domain.
 */
static BOOL AstryxCookieDomainAllowed(NSString *domain, NSString *host)
{
  if (domain.length == 0) return YES;
  NSString *d = domain.lowercaseString, *h = host.lowercaseString;
  if ([d isEqualToString:h]) return YES;
  if (AstryxIsIPHost(h) || AstryxIsIPHost(d)) return NO;
  if ([d hasPrefix:@"."] || ![d containsString:@"."] || ![h hasSuffix:[@"." stringByAppendingString:d]]) return NO;
  // Fails closed: without the package's table (no VERSION line read) no parent domain is allowed, only host-only cookies.
  if (AstryxPublicSuffixListVersion().length == 0) return NO;
  return !AstryxIsPublicSuffix(d);
}

/** A loopback host (RFC 6265bis "potentially trustworthy" without TLS). */
static BOOL AstryxIsLoopbackHost(NSString *host)
{
  NSString *h = host.lowercaseString;
  return [h isEqualToString:@"localhost"] || [h isEqualToString:@"::1"] || [h isEqualToString:@"[::1]"] || AstryxMatches(h, @"^127\\.[0-9]+\\.[0-9]+\\.[0-9]+$");
}

NSString *_Nullable AstryxCookieCheck(NSURL *_Nullable url, NSString *name, NSString *value, NSString *path, NSString *domain, BOOL secure, NSString *sameSite)
{
  if (url == nil || url.host.length == 0) return @"url: an http(s) URL with a host";
  if (!AstryxMatches(name, @"^[!#$%&'*+\\-.^_`|~0-9A-Za-z]+$")) return @"name: a cookie token";
  if (!AstryxMatches(value, @"^[\\x21\\x23-\\x2B\\x2D-\\x3A\\x3C-\\x5B\\x5D-\\x7E]*$")) return @"value: cookie-octets only";
  if (!AstryxMatches(path, @"^/[\\x20-\\x3A\\x3C-\\x7E]*$")) return @"path: starts with /";
  if (!AstryxCookieDomainAllowed(domain, url.host)) return @"domain: the URL's host or a parent of it";
  if (![@[ @"lax", @"strict", @"none" ] containsObject:sameSite]) return @"sameSite: lax, strict or none";
  if ([sameSite isEqualToString:@"none"] && !secure) return @"sameSite none needs secure";
  // As Chromium's store enforces (and Android and the engine check): Secure needs https or a loopback host; the name
  // prefixes, matched case-insensitively.
  if (secure && ![url.scheme.lowercaseString isEqualToString:@"https"] && !AstryxIsLoopbackHost(url.host)) return @"secure: the URL must be https (or a loopback host)";
  NSString *lowerName = name.lowercaseString;
  if (([lowerName hasPrefix:@"__secure-"] || [lowerName hasPrefix:@"__host-"]) && !secure) return @"name: a __Secure- / __Host- cookie needs secure";
  if ([lowerName hasPrefix:@"__host-"] && (domain.length > 0 || ![path isEqualToString:@"/"])) return @"name: a __Host- cookie takes no domain and path /";
  return nil;
}

NSString *_Nullable AstryxSessionCookieCheck(NSURL *_Nullable page, NSString *name, NSString *value, NSString *domain, NSString *path)
{
  NSString *host = domain.lowercaseString;
  NSURL *own = host.length > 0 && ![host hasPrefix:@"."] ? AstryxCookieURL([NSString stringWithFormat:@"https://%@/", host]) : nil;
  if (own == nil || ![own.host.lowercaseString isEqualToString:host]) return @"domain: the page's host (no leading dot)";
  if (page != nil) {
    NSString *pageHost = page.host.lowercaseString;
    if (pageHost.length == 0 || ![page.scheme.lowercaseString isEqualToString:@"https"]) return @"Session cookies need an https page";
    if (![pageHost isEqualToString:host]) return @"domain: exactly the page's host";
  }
  // Written Secure, HttpOnly, session, with no Domain attribute (host-only): the jar's rule over those attributes.
  return AstryxCookieCheck(page ?: own, name, value, path, @"", YES, @"lax");
}

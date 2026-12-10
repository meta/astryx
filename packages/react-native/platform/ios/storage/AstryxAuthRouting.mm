// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxAuthRouting: a web sign-in's callback goes only to the runtime (the app, or one Preview project) that started
// it. Each AstryxAuthSession module instance belongs to one runtime and holds its own session, so the system hands the
// callback to that instance (iOS: ASWebAuthenticationSession's completion handler; Android: the module the redirect
// activity finds). On top of that, two checks bind a callback to its session, because a custom URL scheme is not owned
// (another app can open `scheme://…` with a forged callback):
//
// - state: the sign-in URL's `state` parameter is remembered when the session starts (a Preview project must send one:
//   `missing-state`); the callback must carry the same value, compared in constant time, or the session settles
//   `failed` with `state-mismatch` and the callback URL is never handed over.
// - redirect namespace: `<scheme>://oauth/<namespace>` (AstryxAuthRedirectURI) names one runtime. A sign-in URL whose
//   `redirect_uri` names another runtime's namespace is refused before anything opens, and a callback that names
//   another namespace settles `wrong-project`. Where a provider accepts only one fixed redirect URI, state alone binds.
//
// PKCE (RFC 7636) is the caller's other half: the verifier stays in the runtime, so an intercepted code is useless
// without it. AstryxAuthRandom and AstryxAuthChallenge give a verifier, a state and the S256 challenge.
#import "AstryxAuthRouting.h"

#import <CommonCrypto/CommonDigest.h>
#import <Security/Security.h>

static NSString *const kRedirectHost = @"oauth";

static NSString *AstryxBase64URL(NSData *data)
{
  NSString *base64 = [data base64EncodedStringWithOptions:0];
  base64 = [base64 stringByReplacingOccurrencesOfString:@"+" withString:@"-"];
  base64 = [base64 stringByReplacingOccurrencesOfString:@"/" withString:@"_"];
  return [base64 stringByReplacingOccurrencesOfString:@"=" withString:@""];
}

NSString *AstryxAuthRedirectURI(NSString *scheme, NSString *ns, NSString *_Nullable path)
{
  NSString *suffix = @"";
  if (path.length > 0) {
    NSString *trimmed = [path stringByTrimmingCharactersInSet:[NSCharacterSet characterSetWithCharactersInString:@"/"]];
    NSString *escaped = [trimmed stringByAddingPercentEncodingWithAllowedCharacters:NSCharacterSet.URLPathAllowedCharacterSet] ?: @"";
    if (escaped.length > 0) suffix = [@"/" stringByAppendingString:escaped];
  }
  return [NSString stringWithFormat:@"%@://%@/%@%@", scheme.lowercaseString, kRedirectHost, ns, suffix];
}

static NSString *_Nullable AstryxQueryValue(NSString *_Nullable query, NSString *name)
{
  if (query.length == 0) return nil;
  NSURLComponents *components = [NSURLComponents new];
  components.percentEncodedQuery = query;
  for (NSURLQueryItem *item in components.queryItems) {
    if ([item.name isEqualToString:name]) return item.value ?: @"";
  }
  return nil;
}

NSString *_Nullable AstryxAuthParameter(NSURL *url, NSString *name)
{
  NSURLComponents *components = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  return AstryxQueryValue(components.percentEncodedQuery, name) ?: AstryxQueryValue(components.percentEncodedFragment, name);
}

static NSString *_Nullable AstryxSettingIn(NSString *_Nullable encoded, NSString *name, NSString *value, BOOL add)
{
  NSURLComponents *scratch = [NSURLComponents new];
  scratch.percentEncodedQuery = encoded ?: @"";
  NSMutableArray<NSURLQueryItem *> *items = [NSMutableArray array];
  BOOL found = NO;
  for (NSURLQueryItem *item in scratch.queryItems ?: @[]) {
    if ([item.name isEqualToString:name]) {
      if (!found) [items addObject:[NSURLQueryItem queryItemWithName:name value:value]];
      found = YES;
    } else {
      [items addObject:item];
    }
  }
  if (!found && !add) return encoded;
  if (!found) [items addObject:[NSURLQueryItem queryItemWithName:name value:value]];
  scratch.queryItems = items;
  return scratch.percentEncodedQuery;
}

NSURL *AstryxAuthSettingParameter(NSURL *url, NSString *name, NSString *value)
{
  NSURLComponents *components = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  if (components == nil) return url;
  components.percentEncodedQuery = AstryxSettingIn(components.percentEncodedQuery, name, value, YES);
  if (components.percentEncodedFragment != nil && AstryxQueryValue(components.percentEncodedFragment, name) != nil) {
    components.percentEncodedFragment = AstryxSettingIn(components.percentEncodedFragment, name, value, NO);
  }
  return components.URL ?: url;
}

NSData *_Nullable AstryxAuthRandomBytes(NSUInteger count)
{
  NSMutableData *bytes = [NSMutableData dataWithLength:count];
  if (SecRandomCopyBytes(kSecRandomDefault, count, bytes.mutableBytes) != errSecSuccess) return nil;
  return bytes;
}

NSString *AstryxAuthWrapState(NSData *nonce, NSString *value)
{
  NSMutableData *joined = [nonce mutableCopy];
  [joined appendData:[value dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data]];
  return AstryxBase64URL(joined);
}

NSString *_Nullable AstryxAuthUnwrapState(NSData *nonce, NSString *wrapped)
{
  NSString *base64 = [[wrapped stringByReplacingOccurrencesOfString:@"-" withString:@"+"] stringByReplacingOccurrencesOfString:@"_" withString:@"/"];
  while (base64.length % 4 != 0) base64 = [base64 stringByAppendingString:@"="];
  NSData *data = [[NSData alloc] initWithBase64EncodedString:base64 options:0];
  if (data == nil || data.length < nonce.length) return nil;
  // Constant time over the nonce.
  const unsigned char *p = (const unsigned char *)data.bytes;
  const unsigned char *q = (const unsigned char *)nonce.bytes;
  unsigned char difference = 0;
  for (NSUInteger i = 0; i < nonce.length; i++) difference |= p[i] ^ q[i];
  if (difference != 0) return nil;
  return [[NSString alloc] initWithData:[data subdataWithRange:NSMakeRange(nonce.length, data.length - nonce.length)] encoding:NSUTF8StringEncoding];
}

NSArray<NSString *> *AstryxAuthConfiguredSchemes(void)
{
  NSDictionary *info = NSBundle.mainBundle.infoDictionary;
  NSArray *configured = info[@"AstryxAuthCallbackSchemes"];
  NSMutableArray<NSString *> *schemes = [NSMutableArray array];
  if ([configured isKindOfClass:NSArray.class]) {
    for (id scheme in configured) {
      if ([scheme isKindOfClass:NSString.class] && [scheme length] > 0) [schemes addObject:[scheme lowercaseString]];
    }
    if (schemes.count > 0) return schemes;
  }
  for (NSDictionary *type in [info[@"CFBundleURLTypes"] isKindOfClass:NSArray.class] ? info[@"CFBundleURLTypes"] : @[]) {
    for (id scheme in [type isKindOfClass:NSDictionary.class] ? type[@"CFBundleURLSchemes"] : @[]) {
      if ([scheme isKindOfClass:NSString.class] && [scheme length] > 0) [schemes addObject:[scheme lowercaseString]];
    }
  }
  return schemes;
}

NSString *_Nullable AstryxAuthState(NSURL *url)
{
  NSURLComponents *components = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  return AstryxQueryValue(components.percentEncodedQuery, @"state") ?: AstryxQueryValue(components.percentEncodedFragment, @"state");
}

NSString *_Nullable AstryxAuthRedirectNamespace(NSURL *url)
{
  if (![url.host.lowercaseString isEqualToString:kRedirectHost]) return nil;
  NSArray<NSString *> *parts = [url.path componentsSeparatedByString:@"/"];
  for (NSString *part in parts) {
    if (part.length > 0) return part.lowercaseString;
  }
  return nil;
}

NSString *_Nullable AstryxAuthCallbackOwnership(NSURL *callback, NSString *ns, BOOL stateful, NSString *_Nullable allowedHost)
{
  NSString *named = AstryxAuthRedirectNamespace(callback);
  if (named != nil) return [named isEqualToString:ns.lowercaseString] ? nil : @"wrong-project";
  if (!stateful || [ns isEqualToString:@"app"]) return nil;
  // A project's flight that passed its listed host's conditions at start (AstryxAuthProjectHostCondition).
  if (allowedHost.length > 0 && [callback.host.lowercaseString isEqualToString:allowedHost.lowercaseString]) return nil;
  return @"redirect-not-owned";
}

static NSArray<NSString *> *AstryxStrings(id value)
{
  if ([value isKindOfClass:NSString.class]) return @[ value ];
  NSMutableArray<NSString *> *out = [NSMutableArray array];
  for (id item in [value isKindOfClass:NSArray.class] ? value : @[]) {
    if ([item isKindOfClass:NSString.class] && [item length] > 0) [out addObject:item];
  }
  return out;
}

NSDictionary *_Nullable AstryxAuthProjectHostEntry(id _Nullable entries, NSString *_Nullable host)
{
  if (host.length == 0 || ![entries isKindOfClass:NSArray.class]) return nil;
  for (id entry in entries) {
    if ([entry isKindOfClass:NSDictionary.class] && [entry[@"host"] isKindOfClass:NSString.class] && [[entry[@"host"] lowercaseString] isEqualToString:host.lowercaseString]) return entry;
  }
  return nil;
}

/** A URL split by the one strict reading below; nil fields only where the text has none. */
typedef struct {
  BOOL ok;
  NSString *scheme, *host, *path, *query, *fragment;
  NSInteger port;
} AstryxStrictURL;

static BOOL AstryxUnreserved(unichar c)
{
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '.' || c == '_' || c == '~';
}

static NSInteger AstryxHex(unichar c)
{
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

/** Percent-decodes `text` fully (onlyUnreserved: only escapes of unreserved characters; others stay). nil if malformed. */
static NSString *_Nullable AstryxPercentDecode(NSString *text, BOOL onlyUnreserved)
{
  NSMutableData *bytes = [NSMutableData data];
  NSData *raw = [text dataUsingEncoding:NSASCIIStringEncoding];
  if (raw == nil) return nil;
  const unsigned char *p = (const unsigned char *)raw.bytes;
  for (NSUInteger i = 0; i < raw.length; i++) {
    if (p[i] == '%') {
      if (i + 2 >= raw.length) return nil;
      NSInteger hi = AstryxHex(p[i + 1]), lo = AstryxHex(p[i + 2]);
      if (hi < 0 || lo < 0) return nil;
      unsigned char c = (unsigned char)(hi * 16 + lo);
      if (onlyUnreserved && !AstryxUnreserved(c)) {
        [bytes appendBytes:p + i length:3];
      } else {
        [bytes appendBytes:&c length:1];
      }
      i += 2;
    } else {
      [bytes appendBytes:p + i length:1];
    }
  }
  return [[NSString alloc] initWithData:bytes encoding:NSUTF8StringEncoding];
}

/** Whether `host`'s last label is a number a WHATWG parser would read as IPv4 (decimal digits, or `0x` and hex digits). */
static BOOL AstryxLastLabelNumeric(NSString *host)
{
  NSString *last = [host componentsSeparatedByString:@"."].lastObject ?: @"";
  if (last.length == 0) return NO;
  if ([last rangeOfCharacterFromSet:[[NSCharacterSet decimalDigitCharacterSet] invertedSet]].location == NSNotFound) return YES;
  return [last hasPrefix:@"0x"] && [[last substringFromIndex:2] rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"0123456789abcdef"] invertedSet]].location == NSNotFound;
}

/** Four decimal labels 0–255 without a leading zero (`127.0.0.1`). */
static BOOL AstryxCanonicalDottedQuad(NSString *host)
{
  NSArray<NSString *> *labels = [host componentsSeparatedByString:@"."];
  if (labels.count != 4) return NO;
  for (NSString *label in labels) {
    if (label.length == 0 || label.length > 3 || (label.length > 1 && [label hasPrefix:@"0"])) return NO;
    if ([label rangeOfCharacterFromSet:[[NSCharacterSet decimalDigitCharacterSet] invertedSet]].location != NSNotFound) return NO;
    if (label.integerValue > 255) return NO;
  }
  return YES;
}

/**
 * The one strict reading of a sign-in URL: ASCII without whitespace, control characters or
 * backslashes; `scheme://host[:port]` with no user info, no trailing dot and a canonical port; a path with only
 * unreserved escapes decoded and no dot segments, empty segments, encoded slash or backslash. Wherever a browser or the
 * provider could read the text differently, it is refused (ok = NO) rather than normalised.
 */
static AstryxStrictURL AstryxReadStrict(NSString *text)
{
  AstryxStrictURL out = {NO, nil, nil, nil, nil, nil, -1};
  if (text.length == 0) return out;
  for (NSUInteger i = 0; i < text.length; i++) {
    unichar c = [text characterAtIndex:i];
    if (c <= 0x20 || c >= 0x7F || c == '\\') return out;
  }
  NSRange sep = [text rangeOfString:@"://"];
  if (sep.location == NSNotFound || sep.location == 0) return out;
  NSString *scheme = [text substringToIndex:sep.location].lowercaseString;
  NSString *rest = [text substringFromIndex:NSMaxRange(sep)];
  NSUInteger end = [rest rangeOfCharacterFromSet:[NSCharacterSet characterSetWithCharactersInString:@"/?#"]].location;
  if (end == NSNotFound) end = rest.length;
  NSString *authority = [rest substringToIndex:end];
  NSString *tail = [rest substringFromIndex:end];
  if (authority.length == 0 || [authority containsString:@"@"] || [authority hasPrefix:@"["]) return out;
  NSString *host = authority;
  NSInteger port = -1;
  NSRange colon = [authority rangeOfString:@":" options:NSBackwardsSearch];
  if (colon.location != NSNotFound) {
    host = [authority substringToIndex:colon.location];
    NSString *digits = [authority substringFromIndex:NSMaxRange(colon)];
    if (digits.length == 0 || digits.length > 5 || [digits hasPrefix:@"0"]) return out;
    for (NSUInteger i = 0; i < digits.length; i++) {
      unichar c = [digits characterAtIndex:i];
      if (c < '0' || c > '9') return out;
    }
    port = digits.integerValue;
    if (port < 1 || port > 65535) return out;
  }
  host = host.lowercaseString;
  if (host.length == 0 || [host hasSuffix:@"."] || [host hasPrefix:@"."] || [host containsString:@".."]) return out;
  for (NSUInteger i = 0; i < host.length; i++) {
    unichar c = [host characterAtIndex:i];
    if (!((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '.')) return out;
  }
  // A WHATWG URL parser reads a host whose last label is a number (decimal, or `0x` hex: `0x7f000001`, `a.1`, `1.2.3`) as
  // an IPv4 address in its own spelling: refused, except a canonical dotted quad (four decimal labels 0–255, no leading
  // zero), which every reader takes the same way.
  if (AstryxLastLabelNumeric(host) && !AstryxCanonicalDottedQuad(host)) return out;
  NSString *fragment = nil;
  NSRange hash = [tail rangeOfString:@"#"];
  if (hash.location != NSNotFound) {
    fragment = [tail substringFromIndex:NSMaxRange(hash)];
    tail = [tail substringToIndex:hash.location];
  }
  NSString *query = nil;
  NSRange question = [tail rangeOfString:@"?"];
  if (question.location != NSNotFound) {
    query = [tail substringFromIndex:NSMaxRange(question)];
    tail = [tail substringToIndex:question.location];
  }
  NSString *rawPath = tail.length > 0 ? tail : @"/";
  if (![rawPath hasPrefix:@"/"]) return out;
  NSString *path = AstryxPercentDecode(rawPath, YES);
  if (path == nil || [path rangeOfString:@"%2f" options:NSCaseInsensitiveSearch].location != NSNotFound || [path rangeOfString:@"%5c" options:NSCaseInsensitiveSearch].location != NSNotFound) return out;
  NSArray<NSString *> *segments = [path componentsSeparatedByString:@"/"];
  for (NSUInteger i = 1; i < segments.count; i++) {
    NSString *segment = segments[i];
    if ([segment isEqualToString:@"."] || [segment isEqualToString:@".."]) return out;
    if (segment.length == 0 && i + 1 < segments.count) return out; // `//` (a trailing `/` is fine)
  }
  out.ok = YES;
  out.scheme = scheme;
  out.host = host;
  out.port = port;
  out.path = path;
  out.query = query;
  out.fragment = fragment;
  return out;
}

static BOOL AstryxNumericHost(NSString *host)
{
  return [host rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"0123456789."] invertedSet]].location == NSNotFound;
}

/** Whether `url` (read strictly) is under `prefix`: same scheme, host and port, a path prefix on a segment boundary. */
static BOOL AstryxUnderPrefix(AstryxStrictURL url, NSString *prefix)
{
  AstryxStrictURL base = AstryxReadStrict(prefix);
  if (!base.ok || !url.ok) return NO;
  BOOL loopback = [base.host isEqualToString:@"localhost"] || [base.host isEqualToString:@"127.0.0.1"];
  if (!([base.scheme isEqualToString:@"https"] || ([base.scheme isEqualToString:@"http"] && loopback)) || ![url.scheme isEqualToString:base.scheme]) return NO;
  if (![url.host isEqualToString:base.host]) return NO;
  if (AstryxNumericHost(url.host) && !AstryxNumericHost(base.host)) return NO;
  NSInteger defaultPort = [base.scheme isEqualToString:@"https"] ? 443 : 80;
  if ((base.port > 0 ? base.port : defaultPort) != (url.port > 0 ? url.port : defaultPort)) return NO;
  NSString *want = base.path;
  if ([want hasSuffix:@"/"]) return [url.path hasPrefix:want];
  return [url.path isEqualToString:want] || [url.path hasPrefix:[want stringByAppendingString:@"/"]];
}

/** Every value of `name` (names and values fully percent-decoded; split on `&` only), or nil when malformed. */
/**
 * Whether a decoded query name collides with the client parameter `name`: after its leading spaces
 * are dropped, its PHP base (cut at the first `[`, `.` and space as `_`) or its unclosed form (`.`, space and `[` as `_`) equals
 * `name`, exactly or ignoring case, or it holds a control character. A server may read any such name as the parameter.
 */
/** Equal ignoring ASCII case only (A–Z ↔ a–z; every other character exact), as Android. */
static BOOL AstryxASCIICaseEqualStrings(NSString *a, NSString *b)
{
  if (a.length != b.length) return NO;
  for (NSUInteger i = 0; i < a.length; i++) {
    unichar x = [a characterAtIndex:i], y = [b characterAtIndex:i];
    if (x >= 'A' && x <= 'Z') x += 32;
    if (y >= 'A' && y <= 'Z') y += 32;
    if (x != y) return NO;
  }
  return YES;
}

static BOOL AstryxNameCollides(NSString *decoded, NSString *name)
{
  for (NSUInteger i = 0; i < decoded.length; i++) {
    unichar c = [decoded characterAtIndex:i];
    if (c < 0x20 || c == 0x7F) return YES;
  }
  NSUInteger start = 0;
  while (start < decoded.length && [decoded characterAtIndex:start] == ' ') start++;
  NSString *trimmed = [decoded substringFromIndex:start];
  NSString *base = trimmed;
  NSRange open = [base rangeOfString:@"["];
  if (open.location != NSNotFound) base = [base substringToIndex:open.location];
  base = [[base stringByReplacingOccurrencesOfString:@"." withString:@"_"] stringByReplacingOccurrencesOfString:@" " withString:@"_"];
  NSString *unclosed = [[[trimmed stringByReplacingOccurrencesOfString:@"." withString:@"_"] stringByReplacingOccurrencesOfString:@" " withString:@"_"] stringByReplacingOccurrencesOfString:@"[" withString:@"_"];
  return AstryxASCIICaseEqualStrings(base, name) || AstryxASCIICaseEqualStrings(unclosed, name);
}

/**
 * Every value of `name` (names and values fully percent-decoded; split on `&` only), or nil when malformed or when a
 * colliding name (AstryxNameCollides) other than the byte-exact `name` is present: a server's count and ours could differ.
 */
static NSArray<NSString *> *_Nullable AstryxParameterValues(NSString *_Nullable text, NSString *name)
{
  NSMutableArray<NSString *> *values = [NSMutableArray array];
  if (text.length == 0) return values;
  for (NSString *pair in [text componentsSeparatedByString:@"&"]) {
    if (pair.length == 0) continue;
    NSRange equals = [pair rangeOfString:@"="];
    NSString *rawName = equals.location == NSNotFound ? pair : [pair substringToIndex:equals.location];
    NSString *rawValue = equals.location == NSNotFound ? @"" : [pair substringFromIndex:NSMaxRange(equals)];
    NSString *decodedName = AstryxPercentDecode([rawName stringByReplacingOccurrencesOfString:@"+" withString:@" "], NO);
    NSString *decodedValue = AstryxPercentDecode([rawValue stringByReplacingOccurrencesOfString:@"+" withString:@" "], NO);
    if (decodedName == nil || decodedValue == nil) return nil;
    if (!AstryxNameCollides(decodedName, name)) continue;
    if (![decodedName isEqualToString:name]) return nil;
    [values addObject:decodedValue];
  }
  return values;
}

/**
 * The one client reader (3j/3l), shared by AstryxAuthProjectHostCondition and AstryxAuthCanonicalClient: `parameters`
 * (the first one present wins) in the strict URL's query — once, collision-checked, never in the fragment, no raw `;` —
 * and its value canonical: `[A-Za-z0-9._-]`, the entry's `clientShape` matched whole (default `[1-9][0-9]*`; it must
 * compile on its own, or every value is refused). `problem` names the failed condition (no URL query in it).
 */
static AstryxAuthClientReading AstryxReadClient(NSDictionary *_Nullable entry, AstryxStrictURL url, NSArray<NSString *> *parameters, NSString *_Nullable *_Nullable client, NSString *_Nullable *_Nullable problem)
{
  if (client != NULL) *client = nil;
  NSString *named = parameters.firstObject ?: @"app_id";
  if (!url.ok) {
    if (problem != NULL) *problem = @"The sign-in URL is not one this rule can read unambiguously.";
    return AstryxAuthClientAmbiguous;
  }
  // A raw `;` in the query: servers that split pairs on it would see other pairs than ours (3n).
  if ([url.query containsString:@";"]) {
    if (problem != NULL) *problem = @"The sign-in URL's query uses `;`, which servers split differently.";
    return AstryxAuthClientAmbiguous;
  }
  // Every candidate parameter is read: one present but not canonical makes the reading ambiguous (R3 P2-9, as on
  // Android); the first canonical one present is the client.
  NSString *found = nil;
  for (NSString *parameter in parameters) {
    // The client parameter exactly once in the query and never in the fragment: one colliding name, byte-exact (3m).
    NSArray<NSString *> *clients = AstryxParameterValues(url.query, parameter);
    NSArray<NSString *> *inFragment = AstryxParameterValues(url.fragment, parameter);
    if (clients == nil || inFragment == nil || inFragment.count > 0 || clients.count > 1) {
      if (problem != NULL) *problem = [NSString stringWithFormat:@"The sign-in URL must name its client (%@) exactly once, in the query.", parameter];
      return AstryxAuthClientAmbiguous;
    }
    NSString *value = clients.firstObject;
    if (value == nil) continue;
    if (found == nil) named = parameter;
    // An empty value (`client_id=`) is ambiguous, not "no client" (R3 P2-9, fail-closed, as on Android).
    if (value.length == 0) {
      if (problem != NULL) *problem = [NSString stringWithFormat:@"The sign-in URL names no client (%@).", parameter];
      return AstryxAuthClientAmbiguous;
    }
    // The client in its canonical form: a server that reads it leniently (`0<id>`, `<id>.0`, `<id>x` cast to a number)
    // must not see another id than ours. Default: a numeric id without leading zeros; an entry's `clientShape` (a
    // regular expression, matched whole) for a provider whose ids are strings.
    NSString *shapeText = [entry[@"clientShape"] isKindOfClass:NSString.class] && [entry[@"clientShape"] length] > 0 ? entry[@"clientShape"] : @"[1-9][0-9]*";
    // The shape must compile on its own: an unbalanced group (`a)|(b`) would otherwise escape the anchors around it.
    NSRegularExpression *alone = [NSRegularExpression regularExpressionWithPattern:shapeText options:0 error:nil];
    NSRegularExpression *shape = alone != nil ? [NSRegularExpression regularExpressionWithPattern:[NSString stringWithFormat:@"^(?:%@)$", shapeText] options:0 error:nil] : nil;
    if (shape == nil) {
      if (problem != NULL) *problem = @"The app's entry for this callback host has an invalid clientShape.";
      return AstryxAuthClientAmbiguous;
    }
    if ([shape numberOfMatchesInString:value options:0 range:NSMakeRange(0, value.length)] == 0 || [value rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-"] invertedSet]].location != NSNotFound) {
      if (problem != NULL) *problem = @"The sign-in URL's client is not in its canonical form.";
      return AstryxAuthClientAmbiguous;
    }
    if (found == nil) found = value;
  }
  if (found != nil) {
    if (client != NULL) *client = found;
    return AstryxAuthClientCanonical;
  }
  if (problem != NULL) *problem = [NSString stringWithFormat:@"The sign-in URL names no client (%@).", named];
  return AstryxAuthClientNone;
}

/** The client parameters a sign-in names its client with: the entry's, else `client_id`, then `app_id`. */
static NSArray<NSString *> *AstryxClientParameters(NSDictionary *_Nullable entry, BOOL hostRule)
{
  NSString *named = [entry[@"clientParameter"] isKindOfClass:NSString.class] && [entry[@"clientParameter"] length] > 0 ? entry[@"clientParameter"] : nil;
  if (named != nil) return @[ named ];
  return hostRule ? @[ @"app_id" ] : @[ @"client_id", @"app_id" ];
}

AstryxAuthClientReading AstryxAuthCanonicalClient(NSDictionary *_Nullable entry, NSURL *url, NSString *_Nullable *_Nullable client)
{
  return AstryxReadClient(entry, AstryxReadStrict(url.absoluteString ?: @""), AstryxClientParameters(entry, NO), client, NULL);
}

NSString *_Nullable AstryxAuthProjectHostCondition(NSDictionary *entry, NSString *startURL)
{
  NSArray<NSString *> *authorize = AstryxStrings(entry[@"authorize"]);
  NSArray<NSString *> *own = AstryxStrings(entry[@"ownClientIds"]);
  if (authorize.count == 0 || own.count == 0) return @"The app's entry for this callback host is incomplete (authorize and ownClientIds are required).";
  AstryxStrictURL url = AstryxReadStrict(startURL ?: @"");
  if (!url.ok) return @"The sign-in URL is not one this rule can read unambiguously.";
  BOOL under = NO;
  for (NSString *prefix in authorize) under = under || AstryxUnderPrefix(url, prefix);
  if (!under) return @"The sign-in URL is not one of this callback host's authorize endpoints.";
  NSString *client = nil;
  NSString *problem = nil;
  if (AstryxReadClient(entry, url, AstryxClientParameters(entry, YES), &client, &problem) != AstryxAuthClientCanonical) return problem;
  if ([own containsObject:client]) return @"A Preview project may not sign in as the app's own client.";
  return nil;
}

/** Equal strings, compared without stopping at the first difference. */
static BOOL AstryxSameSecret(NSString *a, NSString *b)
{
  NSData *x = [a dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data];
  NSData *y = [b dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data];
  if (x.length != y.length) return NO;
  const unsigned char *p = (const unsigned char *)x.bytes;
  const unsigned char *q = (const unsigned char *)y.bytes;
  unsigned char difference = 0;
  for (NSUInteger i = 0; i < x.length; i++) difference |= p[i] ^ q[i];
  return difference == 0;
}

NSString *_Nullable AstryxAuthCallbackProblem(NSURL *callback, NSString *ns, NSString *_Nullable expectedState)
{
  NSString *named = AstryxAuthRedirectNamespace(callback);
  if (named != nil && ![named isEqualToString:ns.lowercaseString]) return @"wrong-project";
  if (expectedState != nil) {
    NSString *state = AstryxAuthState(callback);
    if (state == nil || !AstryxSameSecret(state, expectedState)) return @"state-mismatch";
  }
  return nil;
}

NSString *_Nullable AstryxAuthRandom(NSUInteger byteCount)
{
  NSMutableData *bytes = [NSMutableData dataWithLength:byteCount];
  if (SecRandomCopyBytes(kSecRandomDefault, byteCount, bytes.mutableBytes) != errSecSuccess) return nil;
  return AstryxBase64URL(bytes);
}

NSString *AstryxAuthChallenge(NSString *verifier)
{
  NSData *data = [verifier dataUsingEncoding:NSASCIIStringEncoding] ?: [NSData data];
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(data.bytes, (CC_LONG)data.length, digest);
  return AstryxBase64URL([NSData dataWithBytes:digest length:CC_SHA256_DIGEST_LENGTH]);
}
#pragma mark - Strict https locations (follow-up destinations)

NSDictionary<NSString *, id> *_Nullable AstryxAuthParseHTTPSLocation(NSString *text)
{
  // The one strict reading (AstryxReadStrict, 3e–3j), narrowed for a destination: https, and a named host (no IP).
  AstryxStrictURL url = AstryxReadStrict(text ?: @"");
  if (!url.ok || ![url.scheme isEqualToString:@"https"] || AstryxNumericHost(url.host)) return nil;
  NSInteger port = url.port > 0 ? url.port : 443;
  NSString *canonical = port == 443 ? [NSString stringWithFormat:@"https://%@%@", url.host, url.path] : [NSString stringWithFormat:@"https://%@:%ld%@", url.host, (long)port, url.path];
  return @{@"host" : url.host, @"port" : @(port), @"path" : url.path, @"url" : canonical};
}

BOOL AstryxAuthURLUnderPrefix(NSString *url, NSDictionary<NSString *, id> *prefix)
{
  NSString *base = [prefix[@"url"] isKindOfClass:NSString.class] ? prefix[@"url"] : nil;
  return base != nil && AstryxUnderPrefix(AstryxReadStrict(url ?: @""), base);
}

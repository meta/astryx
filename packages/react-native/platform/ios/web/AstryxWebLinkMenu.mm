// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebLinkMenu: the link long-press menu's rules (AstryxWebView revision 10), one for one with src/web/linkMenu.ts.
//
// - Only http, https, mailto, tel and sms links get a menu (`javascript:`, `data:`, `blob:`, `file:`, `about:` and every
//   other scheme never do); a matcher narrows, never widens.
// - A link is read without NSURL, so every platform reads it alike: the scheme is the text before the first `:` (a
//   letter, then letters, digits, `+`, `-`, `.`), lower-cased; after `//` the host is the authority up to the first `/`,
//   `?` or `#`, without any `user@` part (up to the last `@`) or `:port` (an IPv6 literal keeps its brackets),
//   lower-cased; the path follows up to `?` or `#` (`/` when empty), as written. Without `//` the host is empty and the
//   path is the rest up to `?` or `#`.
// - `match`: every field given must fit — `schemes` (one of them; an empty list fits nothing), `hosts` (exact,
//   case-insensitive, or `*.<domain>` for its subdomains only; a `*.` base that is a public suffix by the package's
//   Public Suffix List (AstryxPublicSuffix; without one every base is), a single label or has an empty label fits
//   nothing; an empty list fits nothing),
//   `pathPrefix` (whole segments; not starting with `/`: nothing).
// Nothing is capped; malformed entries are left out; nothing throws.
#import "AstryxWebLinkMenu.h"

#import <AstryxPlatform/AstryxPublicSuffix.h>

NSArray<NSString *> *AstryxWebLinkMenuSchemes(void)
{
  return @[ @"http", @"https", @"mailto", @"tel", @"sms" ];
}

static BOOL AstryxIsASCIILetter(unichar c)
{
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
}

static BOOL AstryxIsSchemeChar(unichar c)
{
  return AstryxIsASCIILetter(c) || (c >= '0' && c <= '9') || c == '+' || c == '-' || c == '.';
}

/** The first index at or after `from` of any of `stops`, else the length. */
static NSUInteger AstryxIndexOfAny(NSString *text, NSString *stops, NSUInteger from)
{
  for (NSUInteger i = from; i < text.length; i++) {
    unichar c = [text characterAtIndex:i];
    if ([stops rangeOfString:[NSString stringWithCharacters:&c length:1]].location != NSNotFound) return i;
  }
  return text.length;
}

NSDictionary<NSString *, NSString *> *AstryxWebLinkPartsOf(NSString *href)
{
  if (![href isKindOfClass:[NSString class]] || href.length == 0 || !AstryxIsASCIILetter([href characterAtIndex:0])) return nil;
  NSUInteger colon = NSNotFound;
  for (NSUInteger i = 1; i < href.length; i++) {
    unichar c = [href characterAtIndex:i];
    if (c == ':') {
      colon = i;
      break;
    }
    if (!AstryxIsSchemeChar(c)) return nil;
  }
  if (colon == NSNotFound) return nil;
  NSString *scheme = [href substringToIndex:colon].lowercaseString;
  NSString *rest = [href substringFromIndex:colon + 1];
  if (![rest hasPrefix:@"//"]) {
    return @{@"scheme" : scheme, @"host" : @"", @"path" : [rest substringToIndex:AstryxIndexOfAny(rest, @"?#", 0)]};
  }
  NSUInteger authorityEnd = AstryxIndexOfAny(rest, @"/?#", 2);
  NSString *host = [rest substringWithRange:NSMakeRange(2, authorityEnd - 2)];
  NSRange at = [host rangeOfString:@"@" options:NSBackwardsSearch];
  if (at.location != NSNotFound) host = [host substringFromIndex:at.location + 1];
  if ([host hasPrefix:@"["]) {
    NSRange close = [host rangeOfString:@"]"];
    if (close.location != NSNotFound) host = [host substringToIndex:close.location + 1];
  } else {
    NSRange port = [host rangeOfString:@":"];
    if (port.location != NSNotFound) host = [host substringToIndex:port.location];
  }
  NSUInteger pathEnd = AstryxIndexOfAny(rest, @"?#", authorityEnd);
  NSString *path = [rest substringWithRange:NSMakeRange(authorityEnd, pathEnd - authorityEnd)];
  return @{@"scheme" : scheme, @"host" : host.lowercaseString, @"path" : path.length > 0 ? path : @"/"};
}

BOOL AstryxWebLinkMenuLink(NSString *href)
{
  NSString *scheme = AstryxWebLinkPartsOf(href)[@"scheme"];
  return scheme != nil && [AstryxWebLinkMenuSchemes() containsObject:scheme];
}

BOOL AstryxWebLinkHostMatches(NSString *pattern, NSString *host)
{
  if (![pattern isKindOfClass:[NSString class]] || pattern.length == 0 || host.length == 0) return NO;
  NSString *wanted = pattern.lowercaseString;
  if (![wanted hasPrefix:@"*."]) return [wanted isEqualToString:host];
  NSString *base = [wanted substringFromIndex:2];
  NSArray<NSString *> *labels = [base componentsSeparatedByString:@"."];
  // `*.<base>` must not span more than one site: no empty label, no single label, no public suffix.
  if ([labels containsObject:@""] || labels.count < 2 || AstryxIsPublicSuffix(base)) return NO;
  return host.length > base.length + 1 && [host hasSuffix:[@"." stringByAppendingString:base]];
}

BOOL AstryxWebLinkPathMatches(NSString *prefix, NSString *path)
{
  if (![prefix isKindOfClass:[NSString class]] || ![prefix hasPrefix:@"/"]) return NO;
  if ([prefix isEqualToString:@"/"]) return YES;
  if ([prefix hasSuffix:@"/"]) return [path hasPrefix:prefix] || [[path stringByAppendingString:@"/"] isEqualToString:prefix];
  return [path isEqualToString:prefix] || [path hasPrefix:[prefix stringByAppendingString:@"/"]];
}

/** A list of strings, lower-cased (anything else in it is left out; not a list: the empty list, which fits nothing). */
static NSArray<NSString *> *AstryxLowerStrings(id value)
{
  NSMutableArray<NSString *> *out = [NSMutableArray array];
  if (![value isKindOfClass:[NSArray class]]) return out;
  for (id item in (NSArray *)value) {
    if ([item isKindOfClass:[NSString class]]) [out addObject:((NSString *)item).lowercaseString];
  }
  return out;
}

NSDictionary *AstryxWebLinkMenuParse(NSString *json)
{
  if (![json isKindOfClass:[NSString class]] || json.length == 0) return nil;
  NSData *data = [json dataUsingEncoding:NSUTF8StringEncoding];
  id root = data.length > 0 ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
  if (![root isKindOfClass:[NSDictionary class]]) return nil;
  id list = ((NSDictionary *)root)[@"actions"];
  if (![list isKindOfClass:[NSArray class]]) return nil;
  NSMutableArray<NSDictionary *> *actions = [NSMutableArray array];
  for (id entry in (NSArray *)list) {
    if (![entry isKindOfClass:[NSDictionary class]]) continue;
    NSDictionary *action = entry;
    id identifier = action[@"id"];
    id title = action[@"title"];
    if (![identifier isKindOfClass:[NSString class]] || ((NSString *)identifier).length == 0 || ![title isKindOfClass:[NSString class]]) continue;
    NSMutableDictionary *parsed = [NSMutableDictionary dictionaryWithDictionary:@{@"id" : identifier, @"title" : title}];
    id image = action[@"image"];
    if ([image isKindOfClass:[NSString class]] && ((NSString *)image).length > 0) parsed[@"image"] = image;
    id destructive = action[@"destructive"];
    if ([destructive isKindOfClass:[NSNumber class]] && [destructive boolValue]) parsed[@"destructive"] = @YES;
    id match = action[@"match"];
    if ([match isKindOfClass:[NSDictionary class]]) {
      NSDictionary *given = match;
      NSMutableDictionary *rules = [NSMutableDictionary dictionary];
      if (given[@"schemes"] != nil) rules[@"schemes"] = AstryxLowerStrings(given[@"schemes"]);
      if (given[@"hosts"] != nil) rules[@"hosts"] = AstryxLowerStrings(given[@"hosts"]);
      // A prefix that is not a string fits nothing (as one not starting with `/`).
      if (given[@"pathPrefix"] != nil) rules[@"pathPrefix"] = [given[@"pathPrefix"] isKindOfClass:[NSString class]] ? given[@"pathPrefix"] : @"";
      parsed[@"match"] = rules;
    } else if (match != nil && match != [NSNull null]) {
      // A match that is not an object fits nothing rather than everything.
      parsed[@"match"] = @{@"schemes" : @[]};
    }
    [actions addObject:parsed];
  }
  if (actions.count == 0) return nil;
  NSString *title = [((NSDictionary *)root)[@"title"] isEqual:@"none"] ? @"none" : @"href";
  return @{@"title" : title, @"actions" : actions};
}

static BOOL AstryxWebLinkMatchFits(NSDictionary *match, NSDictionary<NSString *, NSString *> *parts)
{
  if (match == nil) return YES;
  NSArray<NSString *> *schemes = match[@"schemes"];
  if (schemes != nil && ![schemes containsObject:parts[@"scheme"]]) return NO;
  NSArray<NSString *> *hosts = match[@"hosts"];
  if (hosts != nil) {
    BOOL fits = NO;
    for (NSString *pattern in hosts) {
      if (AstryxWebLinkHostMatches(pattern, parts[@"host"])) {
        fits = YES;
        break;
      }
    }
    if (!fits) return NO;
  }
  NSString *prefix = match[@"pathPrefix"];
  if (prefix != nil && !AstryxWebLinkPathMatches(prefix, parts[@"path"])) return NO;
  return YES;
}

NSArray<NSDictionary *> *AstryxWebLinkMenuActionsFor(NSDictionary *menu, NSString *href)
{
  NSDictionary<NSString *, NSString *> *parts = AstryxWebLinkPartsOf(href);
  if (menu == nil || parts == nil || ![AstryxWebLinkMenuSchemes() containsObject:parts[@"scheme"]]) return @[];
  NSMutableArray<NSDictionary *> *out = [NSMutableArray array];
  for (NSDictionary *action in menu[@"actions"]) {
    if (AstryxWebLinkMatchFits(action[@"match"], parts)) [out addObject:action];
  }
  return out;
}

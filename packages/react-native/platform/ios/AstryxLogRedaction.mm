// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxLogRedaction.h.
#import "AstryxLogRedaction.h"

/** `scheme://authority...` → `scheme://host[:port]`: the authority without user info, nothing after it. */
static NSString *AstryxReduce(NSString *value)
{
  NSRange separator = [value rangeOfString:@"://"];
  if (separator.location == NSNotFound || separator.location == 0) return @"(not a URL)";
  NSString *scheme = [value substringToIndex:separator.location];
  NSString *rest = [value substringFromIndex:NSMaxRange(separator)];
  NSRange end = [rest rangeOfCharacterFromSet:[NSCharacterSet characterSetWithCharactersInString:@"/?#"]];
  NSString *authority = end.location == NSNotFound ? rest : [rest substringToIndex:end.location];
  NSRange at = [authority rangeOfString:@"@" options:NSBackwardsSearch];
  if (at.location != NSNotFound) authority = [authority substringFromIndex:NSMaxRange(at)];
  return [NSString stringWithFormat:@"%@://%@", scheme, authority];
}

NSString *AstryxLogURL(id _Nullable url)
{
  NSString *value = [url isKindOfClass:[NSURL class]] ? ((NSURL *)url).absoluteString : [url isKindOfClass:[NSString class]] ? (NSString *)url : nil;
  if (value.length == 0) return @"(none)";
  return AstryxReduce(value);
}

NSString *AstryxLogText(NSString *_Nullable text)
{
  if (text.length == 0) return @"";
  static NSRegularExpression *urlPattern;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    urlPattern = [NSRegularExpression regularExpressionWithPattern:@"[A-Za-z][A-Za-z0-9+.-]*://[^\\s\"'<>]+" options:0 error:nil];
  });
  NSMutableString *result = [NSMutableString stringWithCapacity:text.length];
  __block NSUInteger cursor = 0;
  [urlPattern enumerateMatchesInString:text
                               options:0
                                 range:NSMakeRange(0, text.length)
                            usingBlock:^(NSTextCheckingResult *match, __unused NSMatchingFlags flags, __unused BOOL *stop) {
                              [result appendString:[text substringWithRange:NSMakeRange(cursor, match.range.location - cursor)]];
                              [result appendString:AstryxReduce([text substringWithRange:match.range])];
                              cursor = NSMaxRange(match.range);
                            }];
  [result appendString:[text substringFromIndex:cursor]];
  return result;
}

NSString *AstryxResultText(NSString *_Nullable text)
{
  NSString *reduced = AstryxLogText(text);
  if (reduced.length == 0) return @"";
  static NSRegularExpression *pathPattern;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    // Two or more segments after a slash that does not follow a letter, digit, colon or slash (not a URL's `//`).
    pathPattern = [NSRegularExpression regularExpressionWithPattern:@"(?<![A-Za-z0-9:/.])/(?:[^\\s/\"'<>“”]+/)+([^\\s/\"'<>“”]+)" options:0 error:nil];
  });
  return [pathPattern stringByReplacingMatchesInString:reduced options:0 range:NSMakeRange(0, reduced.length) withTemplate:@"…/$1"];
}

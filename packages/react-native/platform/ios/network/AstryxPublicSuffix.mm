// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPublicSuffix: the one table the platform uses to tell a public suffix (`com`, `co.uk`, `kawasaki.jp`'s
// wildcard) from a registrable domain — AstryxClientIdentity refuses a wildcard binding over a public suffix
// (`*.co.uk`), the cookie API refuses a public-suffix `domain`, and AstryxNetwork.getDomainInfo answers JavaScript. The
// Android twin is network/AstryxPublicSuffix.kt (same algorithm, same tests).
//
// The list's algorithm: the longest matching rule wins, an exception rule (`!city.kobe.jp`) beats the wildcard it
// excepts, and a name with no rule has its last label as its suffix (the implicit `*`). Hosts compare in ASCII
// (punycode), lower case, without a trailing dot. Both sections are bundled, ICANN and private (`github.io`), as
// browsers and Android's WebView read them, so the platforms agree. The table is read once, on first use, from the
// package's `public-suffix.txt` resource when it carries one. **It fails safe:** a missing, empty or unparsable table
// (no rule) makes every name its own public suffix (logged once) — cookies stay host-only and no wildcard identity
// binding matches — never the implicit rule, which would make `co.uk` look registrable.
#import "AstryxPublicSuffix.h"

#import <os/log.h>

@interface AstryxPublicSuffixTable : NSObject
@property (nonatomic, strong) NSSet<NSString *> *rules;
@property (nonatomic, strong) NSSet<NSString *> *wildcards;
@property (nonatomic, strong) NSSet<NSString *> *exceptions;
@property (nonatomic, copy) NSString *version;
@end

@implementation AstryxPublicSuffixTable
@end

static AstryxPublicSuffixTable *AstryxParseTable(NSString *text)
{
  NSMutableSet *rules = [NSMutableSet set], *wildcards = [NSMutableSet set], *exceptions = [NSMutableSet set];
  NSString *version = @"";
  for (NSString *raw in [text componentsSeparatedByCharactersInSet:NSCharacterSet.newlineCharacterSet]) {
    NSString *line = [raw stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
    if (line.length == 0) continue;
    if ([line hasPrefix:@"//"]) {
      if ([line hasPrefix:@"// List VERSION:"]) {
        NSString *rest = [line substringFromIndex:@"// List VERSION:".length];
        version = [[rest componentsSeparatedByString:@";"].firstObject stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet];
      }
      continue;
    }
    if ([line hasPrefix:@"!"]) [exceptions addObject:[line substringFromIndex:1]];
    else if ([line hasPrefix:@"*."]) [wildcards addObject:[line substringFromIndex:2]];
    else [rules addObject:line];
  }
  // No rule survived (an empty, comments-only or truncated file): no table, so no version either.
  if (rules.count == 0 && wildcards.count == 0 && exceptions.count == 0) version = @"";
  AstryxPublicSuffixTable *table = [AstryxPublicSuffixTable new];
  table.rules = rules;
  table.wildcards = wildcards;
  table.exceptions = exceptions;
  table.version = version;
  return table;
}

static AstryxPublicSuffixTable *gOverride;

static AstryxPublicSuffixTable *AstryxTable(void)
{
  if (gOverride != nil) return gOverride;
  static AstryxPublicSuffixTable *table;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    // The list ships, when the package carries it, as the pod's `AstryxPlatform_publicSuffix` resource bundle
    // (CocoaPods) or in the Swift package target's own resource bundle (SwiftPM, SWIFTPM_MODULE_BUNDLE), at its root.
    NSString *text = AstryxPublicSuffixBundledText([NSBundle bundleForClass:AstryxPublicSuffixTable.class]);
#ifdef SWIFTPM_MODULE_BUNDLE
    if (text == nil) text = AstryxPublicSuffixBundledText(SWIFTPM_MODULE_BUNDLE);
#endif
    if (text == nil) os_log(os_log_create("org.astryx.platform", "public-suffix"), "no public suffix table in the package: every name is its own public suffix");
    table = AstryxParseTable(text ?: @"");
  });
  return table;
}

NSString *_Nullable AstryxPublicSuffixBundledText(NSBundle *bundle)
{
  NSURL *bundleURL = [bundle URLForResource:@"AstryxPlatform_publicSuffix" withExtension:@"bundle"];
  NSURL *file = bundleURL != nil ? [[NSBundle bundleWithURL:bundleURL] URLForResource:@"public-suffix" withExtension:@"txt"] : nil;
  if (file == nil) file = [bundle URLForResource:@"public-suffix" withExtension:@"txt"];
  return file != nil ? [NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:nil] : nil;
}

void AstryxPublicSuffixUseTable(NSString *_Nullable text)
{
  gOverride = text != nil ? AstryxParseTable(text) : nil;
}

static NSString *AstryxNormalize(NSString *host)
{
  NSString *name = [host stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet].lowercaseString;
  while ([name hasSuffix:@"."]) name = [name substringToIndex:name.length - 1];
  return name;
}

NSString *_Nullable AstryxPublicSuffixOf(NSString *host)
{
  NSString *name = AstryxNormalize(host);
  // ASCII host names only (the table is punycode): a Unicode name, or one carrying user info, a port or a path
  // (`@`, `:`, `/`), is no host this rule judges — callers read nil as invalid (a wildcard over it is refused).
  static NSCharacterSet *notHost;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    notHost = [[NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyz0123456789-._"] invertedSet];
  });
  if ([name rangeOfCharacterFromSet:notHost].location != NSNotFound) return nil;
  NSArray<NSString *> *labels = [name componentsSeparatedByString:@"."];
  if (labels.count == 0 || [labels containsObject:@""]) return nil;
  AstryxPublicSuffixTable *table = AstryxTable();
  // No table (missing, empty, unparsable): every name is its own public suffix (fails safe; see the header).
  if (table.rules.count == 0 && table.wildcards.count == 0 && table.exceptions.count == 0) return name;
  for (NSUInteger i = 0; i < labels.count; i++) {
    NSString *candidate = [[labels subarrayWithRange:NSMakeRange(i, labels.count - i)] componentsJoinedByString:@"."];
    if ([table.exceptions containsObject:candidate]) return [[labels subarrayWithRange:NSMakeRange(i + 1, labels.count - i - 1)] componentsJoinedByString:@"."];
    if ([table.rules containsObject:candidate]) return candidate;
    if (i + 1 < labels.count && [table.wildcards containsObject:[[labels subarrayWithRange:NSMakeRange(i + 1, labels.count - i - 1)] componentsJoinedByString:@"."]]) return candidate;
  }
  return labels.lastObject;
}

BOOL AstryxIsPublicSuffix(NSString *domain)
{
  NSString *suffix = AstryxPublicSuffixOf(domain);
  return suffix == nil || [suffix isEqualToString:AstryxNormalize(domain)];
}

NSString *_Nullable AstryxRegistrableDomain(NSString *host)
{
  NSString *name = AstryxNormalize(host);
  NSString *suffix = AstryxPublicSuffixOf(name);
  if (suffix == nil || [suffix isEqualToString:name]) return nil;
  NSString *rest = [name substringToIndex:name.length - suffix.length - 1];
  NSString *label = [rest componentsSeparatedByString:@"."].lastObject;
  return [NSString stringWithFormat:@"%@.%@", label, suffix];
}

NSString *AstryxPublicSuffixListVersion(void)
{
  return AstryxTable().version ?: @"";
}

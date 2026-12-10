// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxShellConfiguration.h.
#import "AstryxShellConfiguration.h"

NSString *const AstryxLaunchModuleKey = @"AstryxLaunchModule";
NSString *const AstryxLaunchModulesKey = @"AstryxLaunchModules";
NSString *const AstryxBundleRootKey = @"AstryxBundleRoot";
NSString *const AstryxMetroPortKey = @"AstryxMetroPort";
NSString *const AstryxLaunchModuleArgumentsKey = @"AstryxLaunchModuleArguments";
NSString *const AstryxLaunchModuleArgument = @"AstryxLaunchModule";

static NSString *_Nullable AstryxNonEmptyString(id value)
{
  return [value isKindOfClass:[NSString class]] && [(NSString *)value length] > 0 ? (NSString *)value : nil;
}

NSDictionary<NSString *, NSString *> *AstryxLaunchArguments(NSArray<NSString *> *processArguments)
{
  NSMutableDictionary<NSString *, NSString *> *pairs = [NSMutableDictionary dictionary];
  for (NSUInteger i = 1; i + 1 < processArguments.count; i++) {
    NSString *key = processArguments[i];
    NSString *value = processArguments[i + 1];
    if (![key isKindOfClass:[NSString class]] || ![value isKindOfClass:[NSString class]]) continue;
    if (key.length < 2 || ![key hasPrefix:@"-"] || [value hasPrefix:@"-"]) continue;
    pairs[[key substringFromIndex:1]] = value;
    i++;
  }
  return pairs;
}

NSString *_Nullable AstryxLaunchModuleRequested(NSDictionary *info, NSDictionary *_Nullable arguments)
{
  NSMutableArray<NSString *> *names = [NSMutableArray arrayWithObject:AstryxLaunchModuleArgument];
  id aliases = info[AstryxLaunchModuleArgumentsKey];
  if ([aliases isKindOfClass:[NSArray class]]) {
    for (id alias in (NSArray *)aliases) {
      if ([alias isKindOfClass:[NSString class]] && ![names containsObject:alias]) [names addObject:alias];
    }
  }
  for (NSString *name in names) {
    NSString *requested = AstryxNonEmptyString(arguments[name]);
    if (requested != nil) return requested;
  }
  return nil;
}

NSString *_Nullable AstryxLaunchModuleName(NSDictionary *info, NSDictionary *_Nullable arguments)
{
  NSString *fallback = AstryxNonEmptyString(info[AstryxLaunchModuleKey]);
  NSString *requested = AstryxLaunchModuleRequested(info, arguments);
  id allowed = info[AstryxLaunchModulesKey];
  if (requested != nil && [allowed isKindOfClass:[NSArray class]]) {
    for (id name in (NSArray *)allowed) {
      if ([name isKindOfClass:[NSString class]] && [name isEqualToString:requested]) return requested;
    }
  }
  return fallback;
}

NSString *AstryxBundleRoot(NSDictionary *info)
{
  return AstryxNonEmptyString(info[AstryxBundleRootKey]) ?: @"index";
}

NSString *AstryxMetroHost(NSDictionary *info)
{
  NSString *port = AstryxNonEmptyString(info[AstryxMetroPortKey]);
  if (port == nil || [port rangeOfCharacterFromSet:[NSCharacterSet decimalDigitCharacterSet].invertedSet].location != NSNotFound) port = @"8081";
  return [NSString stringWithFormat:@"localhost:%@", port];
}

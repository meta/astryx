// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStorageNamespace: which data a runtime may reach. The namespace is decided here, natively, from the bundle URL
// of the runtime that created the module (RCTBundleManager), never from a JavaScript argument, so a hosted project
// cannot ask for another project's or the app's data.
//
// A runtime's namespace is a registration (the consolidated review's F1, W2):
// - A runtime the project host started (AstryxRegisterProjectBundleURL before the host loads it): `project-` and the
//   first 16 hex digits of SHA-256 over the bundle URL's scheme, host, port and path. The query is left out: the host
//   rewrites it (dev=false&minify=true in Release, React Native's own dev flags in Debug) and it names no project.
//   Two projects served from the same address and path are one project to this rule. These values are unchanged.
// - Every other runtime is the app's: `app`. That includes an over-the-air update loaded from outside the app's package
//   and a Debug dev-server bundle (before W2 the first was given a throwaway namespace on every update, losing the app's
//   storage, Keychain items, cache, cookies and identities, and the second relied on the first dev-server URL any module
//   served). Only the project host makes a runtime anything but the app's, and it registers before the runtime exists.
// AstryxStorageNamespaceLookup (clearProjectData's question about a URL no runtime of this call loaded) answers the
// project namespace for any URL but the app's own package bundle, so it can name a project that is not running.
#import <objc/runtime.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>
#import "AstryxStorageNamespace.h"

#import <CommonCrypto/CommonDigest.h>

static NSString *AstryxProjectKey(NSURL *URL)
{
  NSURLComponents *components = [NSURLComponents componentsWithURL:URL resolvingAgainstBaseURL:NO];
  if (components == nil) return URL.absoluteString ?: @"";
  components.query = nil;
  components.fragment = nil;
  components.user = nil;
  components.password = nil;
  NSString *key = components.string ?: URL.absoluteString ?: @"";
  return key.lowercaseString;
}

static NSMutableSet<NSString *> *AstryxProjectKeys(void)
{
  static NSMutableSet<NSString *> *keys;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    keys = [NSMutableSet new];
  });
  return keys;
}

static BOOL AstryxIsEmbeddedBundle(NSURL *bundleURL);

/** Bundle URL keys an app runtime's module already resolved as `app` (never registrable as a project afterwards). */
static NSMutableSet<NSString *> *AstryxAppKeys(void)
{
  static NSMutableSet<NSString *> *keys;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    keys = [NSMutableSet new];
  });
  return keys;
}

static NSMutableDictionary<NSString *, NSString *> *AstryxTrustOrigins(void)
{
  static NSMutableDictionary *origins;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    origins = [NSMutableDictionary dictionary];
  });
  return origins;
}

BOOL AstryxRegisterProjectBundleURL(NSURL *bundleURL)
{
  NSString *key = AstryxProjectKey(bundleURL);
  @synchronized(AstryxProjectKeys()) {
    // The app's own bundle (in its package, or a URL an app runtime already serves) is never a project: registering it
    // would turn the app's later modules into a project's namespace. The host refuses to start it (a fatal `url` error).
    if (AstryxIsEmbeddedBundle(bundleURL) || [AstryxAppKeys() containsObject:key]) return NO;
    [AstryxProjectKeys() addObject:key];
    return YES;
  }
}

void AstryxSetProjectTrustOrigin(NSString *ns, NSString *origin)
{
  if (ns.length == 0 || [ns isEqualToString:@"app"] || origin.length == 0) return;
  @synchronized(AstryxTrustOrigins()) {
    AstryxTrustOrigins()[ns] = [origin copy];
  }
}

NSString *_Nullable AstryxProjectTrustOriginForNamespace(NSString *ns)
{
  @synchronized(AstryxTrustOrigins()) {
    return AstryxTrustOrigins()[ns];
  }
}

BOOL AstryxNamespaceMayPreempt(NSString *_Nullable caller, NSString *_Nullable owner)
{
  if (owner.length == 0) return YES;
  if (caller.length == 0) return NO;
  if ([caller isEqualToString:owner]) return YES;
  return [caller isEqualToString:@"app"] && ![owner isEqualToString:@"app"];
}

NSString *AstryxSHA256Hex(NSString *string)
{
  NSData *data = [string dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data];
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(data.bytes, (CC_LONG)data.length, digest);
  NSMutableString *hex = [NSMutableString stringWithCapacity:CC_SHA256_DIGEST_LENGTH * 2];
  for (int i = 0; i < CC_SHA256_DIGEST_LENGTH; i++) [hex appendFormat:@"%02x", digest[i]];
  return hex;
}

/** Whether `bundleURL` is a file inside the app's own package (symlinks resolved). */
static BOOL AstryxIsEmbeddedBundle(NSURL *bundleURL)
{
  if (!bundleURL.isFileURL) return NO;
  NSString *file = bundleURL.URLByResolvingSymlinksInPath.URLByStandardizingPath.path;
  NSString *package = NSBundle.mainBundle.bundleURL.URLByResolvingSymlinksInPath.URLByStandardizingPath.path;
  if (file.length == 0 || package.length == 0) return NO;
  NSString *prefix = [package hasSuffix:@"/"] ? package : [package stringByAppendingString:@"/"];
  return [file hasPrefix:prefix];
}

NSString *const AstryxProjectNamespacePrefix = @"project-";

static NSString *AstryxIsolatedNamespace(NSString *key)
{
  return [AstryxProjectNamespacePrefix stringByAppendingString:[AstryxSHA256Hex(key) substringToIndex:16]];
}

static NSString *AstryxNamespaceFor(NSURL *_Nullable bundleURL, BOOL lookup)
{
  if (bundleURL == nil) return lookup ? AstryxIsolatedNamespace(@"") : @"app";
  NSString *key = AstryxProjectKey(bundleURL);
  @synchronized(AstryxProjectKeys()) {
    if ([AstryxProjectKeys() containsObject:key]) return AstryxIsolatedNamespace(key);
    if (!lookup) {
      [AstryxAppKeys() addObject:key];
      return @"app";
    }
  }
  // A lookup names a project by its URL whether or not it runs now; only the app's own package bundle is `app`.
  return AstryxIsEmbeddedBundle(bundleURL) ? @"app" : AstryxIsolatedNamespace(key);
}

NSString *AstryxStorageNamespaceForBundleURL(NSURL *_Nullable bundleURL)
{
  return AstryxNamespaceFor(bundleURL, NO);
}

NSString *AstryxStorageNamespaceLookup(NSURL *_Nullable bundleURL)
{
  return AstryxNamespaceFor(bundleURL, YES);
}

static const void *AstryxModuleNamespaceKey = &AstryxModuleNamespaceKey;

void AstryxSetStorageNamespaceForModule(id module, NSString *ns)
{
  if (module == nil || ns.length == 0) return;
  objc_setAssociatedObject(module, AstryxModuleNamespaceKey, [ns copy], OBJC_ASSOCIATION_COPY_NONATOMIC);
}

NSString *AstryxStorageNamespaceForModule(id module)
{
  NSString *handed = module != nil ? objc_getAssociatedObject(module, AstryxModuleNamespaceKey) : nil;
  if (handed.length > 0) return handed;
  RCTBundleManager *bundleManager = [module respondsToSelector:@selector(bundleManager)] ? [(id<RCTBridgeModule>)module bundleManager] : nil;
  return AstryxStorageNamespaceForBundleURL(bundleManager.bundleURL);
}

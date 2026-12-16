// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFiles' `readBundledAsset` (version 4). What React Native's Image.resolveAssetSource gives a `require()`d asset
// on iOS: a `file://` URL near the bundle — inside the app package in a Release build (`<App>.app/assets/…`), inside
// `<bundle folder>/assets/` for a bundle loaded from a file (an update) — or an http(s) URL from Metro in Debug, which
// JavaScript fetches itself (src/storage/bundledAsset.ts). This file reads the native routes:
//
// - The app's runtime: its package and its file bundle's own `assets/` folder, nothing else on disk.
// - A Preview project's runtime (its namespace decided natively, AstryxStorageNamespace): only what the project itself
//   brought — files it may read (AstryxNamespaceMayReadFile: its own AstryxFiles cache, its camera captures and picker
//   results) and, for an encrypted (sealed) project, its own in-memory files (`astryx-sealed://project/<path>`, the
//   registry's `sealedAssetData`). Never the host app's package or files: the same isolation line as identity and
//   storage. A refusal comes before any existence check, so a project cannot probe for an app file.
//
// The file is read through an NSInputStream in 256 KiB chunks into one buffer (no size limit: content is never
// capped), then encoded once.
#import "AstryxBundledAsset.h"
#import "AstryxProjectNetworking.h"

static NSString *AstryxBundledStandardPath(NSURL *url)
{
  return url.URLByResolvingSymlinksInPath.URLByStandardizingPath.path ?: @"";
}

static BOOL AstryxBundledPathInside(NSString *path, NSURL *_Nullable root)
{
  if (root == nil || path.length == 0) return NO;
  NSString *base = AstryxBundledStandardPath(root);
  if (base.length == 0 || [base isEqualToString:@"/"]) return NO;
  NSString *prefix = [base hasSuffix:@"/"] ? base : [base stringByAppendingString:@"/"];
  return [path hasPrefix:prefix];
}

static NSDictionary *AstryxBundledFailure(NSString *reason, NSString *message)
{
  return @{@"status" : @"error", @"data" : @"", @"size" : @0, @"reason" : reason, @"message" : message};
}

NSURL *AstryxBundledAssetFileURL(NSString *ns, NSString *uri, NSURL *package, NSURL *bundleURL, NSString **reason)
{
  *reason = nil;
  BOOL app = [ns isEqualToString:@"app"];
  NSURL *url = uri.length > 0 ? [NSURL URLWithString:uri] : nil;
  if (url == nil && uri.length > 0) url = [NSURL URLWithString:[uri stringByAddingPercentEncodingWithAllowedCharacters:NSCharacterSet.URLPathAllowedCharacterSet]];
  if (uri.length == 0 || url == nil) {
    *reason = @"invalid-uri";
    return nil;
  }
  if (url.scheme.length == 0) {
    // A bare name: a resource in the app package (the app's runtime only).
    if (!app || [uri hasPrefix:@"/"] || [uri.pathComponents containsObject:@".."]) {
      *reason = @"not-allowed";
      return nil;
    }
    NSURL *file = [package URLByAppendingPathComponent:uri isDirectory:NO];
    if (!AstryxBundledPathInside(AstryxBundledStandardPath(file), package)) {
      *reason = @"not-allowed";
      return nil;
    }
    return file;
  }
  if (!url.isFileURL) {
    *reason = @"not-allowed";
    return nil;
  }
  NSString *path = AstryxBundledStandardPath(url);
  if (app) {
    if (AstryxBundledPathInside(path, package)) return url;
    if (bundleURL.isFileURL) {
      NSURL *assets = [bundleURL.URLByDeletingLastPathComponent URLByAppendingPathComponent:@"assets" isDirectory:YES];
      if (AstryxBundledPathInside(path, assets)) return url;
    }
    *reason = @"not-allowed";
    return nil;
  }
  if (AstryxNamespaceMayReadFile(ns, url)) return url;
  *reason = @"not-allowed";
  return nil;
}

static NSDictionary *AstryxBundledEncode(NSData *bytes, BOOL base64)
{
  NSString *data = base64 ? [bytes base64EncodedStringWithOptions:0] : [[NSString alloc] initWithData:bytes encoding:NSUTF8StringEncoding];
  if (data == nil) return AstryxBundledFailure(@"invalid-data", @"Not UTF-8 text; read it as base64");
  return @{@"status" : @"ok", @"data" : data, @"size" : @(bytes.length), @"reason" : @"", @"message" : @""};
}

NSDictionary *AstryxBundledAssetRead(NSString *ns, NSString *uri, NSString *encoding, NSURL *package, NSURL *bundleURL, NSData *_Nullable (^sealed)(NSString *, NSURL *))
{
  if (encoding.length > 0 && ![encoding isEqualToString:@"utf8"] && ![encoding isEqualToString:@"base64"]) return AstryxBundledFailure(@"invalid-option", @"encoding is utf8 or base64");
  BOOL base64 = [encoding isEqualToString:@"base64"];
  if (uri.length == 0) return AstryxBundledFailure(@"invalid-uri", @"No asset URI");
  NSURL *parsed = [NSURL URLWithString:uri];
  if ([parsed.scheme.lowercaseString isEqualToString:@"astryx-sealed"]) {
    // A sealed project's own in-memory file: never the app's (it has none), never another project's (keyed by ns).
    if ([ns isEqualToString:@"app"]) return AstryxBundledFailure(@"not-allowed", @"Not this runtime's asset");
    NSData *bytes = sealed != nil ? sealed(ns, parsed) : nil;
    if (bytes == nil) return AstryxBundledFailure(@"missing-file", @"Not in this project");
    return AstryxBundledEncode(bytes, base64);
  }
  NSString *reason = nil;
  NSURL *file = AstryxBundledAssetFileURL(ns, uri, package, bundleURL, &reason);
  if (file == nil) return AstryxBundledFailure(reason ?: @"not-allowed", [reason isEqualToString:@"invalid-uri"] ? @"Not an asset URI" : @"Not this runtime's own bundled asset");
  BOOL directory = NO;
  if (![NSFileManager.defaultManager fileExistsAtPath:file.path isDirectory:&directory] || directory) return AstryxBundledFailure(@"missing-file", @"No such asset in this bundle");
  NSInputStream *stream = [NSInputStream inputStreamWithURL:file];
  [stream open];
  if (stream.streamStatus == NSStreamStatusError) return AstryxBundledFailure(@"io", stream.streamError.localizedDescription ?: @"");
  NSMutableData *bytes = [NSMutableData data];
  const NSUInteger chunk = 256 * 1024;
  uint8_t *buffer = (uint8_t *)malloc(chunk);
  if (buffer == NULL) {
    [stream close];
    return AstryxBundledFailure(@"io", @"Out of memory");
  }
  NSInteger read = 0;
  while ((read = [stream read:buffer maxLength:chunk]) > 0) [bytes appendBytes:buffer length:(NSUInteger)read];
  free(buffer);
  NSError *error = read < 0 ? stream.streamError : nil;
  [stream close];
  if (read < 0) return AstryxBundledFailure(@"io", error.localizedDescription ?: @"");
  return AstryxBundledEncode(bytes, base64);
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxClipboard: plain-text copy and paste over UIPasteboard.generalPasteboard. Reading the pasteboard shows iOS's
// paste-permission banner the first time an app reads content another app copied; the library only writes (CodeBlock
// and Timestamp copy) and the doc site's capabilities page reads back what it wrote. `detectPatterns` (version 3) asks
// UIPasteboard which patterns it probably holds without reading it, so it never shows that banner.
#import "AstryxClipboard.h"


#import "../AstryxCapabilityGate.h"
#import "../storage/AstryxStorageNamespace.h"
#import <UIKit/UIKit.h>
#import <os/log.h>

static const double kModuleVersion = 1;

@implementation AstryxClipboardService {
  NSString * (^_namespaceProvider)(void);
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

/** The calling runtime's namespace: `app`, or a Preview project's (W2b: reading the clipboard asks the person there). */
- (NSString *)ns
{
  return _namespaceProvider();
}

- (BOOL)isSupported
{
  return YES;
}

- (void)setString:(NSString *)text
{
  // `clipboard-write` is in the Preview baseline; under an app's `block` override the write is dropped (and reported).
  if (!AstryxCapabilityAllowedWithoutAsking(AstryxCapabilityClipboardWrite, [self ns])) {
    AstryxCapabilityRequest(AstryxCapabilityClipboardWrite, [self ns], ^(BOOL allowed) {
      if (allowed) UIPasteboard.generalPasteboard.string = text;
    });
    return;
  }
  UIPasteboard.generalPasteboard.string = text;
  os_log_debug(os_log_create("org.astryx.platform", "clipboard"), "setString (%lu characters)", (unsigned long)text.length);
}

- (void)write:(AstryxClipboardSeamWriteRequest *)request resolve:(void (^)(AstryxClipboardSeamWriteResult *value))resolve reject:(AstryxSeamReject)reject
{
  // Version 2: the write and its answer; `not-allowed` under a Preview project's `block` override or a declined consent.
  NSString *text = [request.text copy] ?: @"";
  AstryxCapabilityRequest(AstryxCapabilityClipboardWrite, [self ns], ^(BOOL allowed) {
    if (!allowed) {
      resolve([[AstryxClipboardSeamWriteResult alloc] initWithStatus:@"error" reason:AstryxCapabilityNotAllowed message:@"Writing the clipboard was not allowed for this Preview project."]);
      return;
    }
    UIPasteboard.generalPasteboard.string = text;
    os_log_debug(os_log_create("org.astryx.platform", "clipboard"), "write (%lu characters)", (unsigned long)text.length);
    resolve([[AstryxClipboardSeamWriteResult alloc] initWithStatus:@"ok" reason:@"" message:@""]);
  });
}

- (void)getString:(void (^)(NSString *value))resolve reject:(AstryxSeamReject)reject
{
  // A Preview project's read passes the policy's `clipboard-read` consent first; a refusal rejects with code
  // `not-allowed`, which the JS wrapper answers as `{ok: false, reason: 'not-allowed'}` (the spec's type stays a string).
  AstryxCapabilityRequest(AstryxCapabilityClipboardRead, [self ns], ^(BOOL allowed) {
    if (!allowed) {
      reject(AstryxCapabilityNotAllowed, @"Reading the clipboard was not allowed for this Preview project.");
      return;
    }
    resolve(UIPasteboard.generalPasteboard.string ?: @"");
  });
}

- (void)detectPatterns:(AstryxClipboardSeamDetectPatternsRequest *)request resolve:(void (^)(AstryxClipboardSeamDetectPatternsResult *value))resolve reject:(AstryxSeamReject)reject
{
  // Version 3: UIPasteboard's pattern detection answers from the pasteboard's metadata without handing the app its
  // content, so iOS shows no paste notice. A Preview project still passes `clipboard-read` first (what is on the
  // pasteboard is the person's, even as a yes/no); the app runtime is never asked.
  const BOOL wantsURL = request.webURL.boolValue;
  const BOOL wantsSearch = request.webSearch.boolValue;
  const BOOL wantsNumber = request.number.boolValue;
  AstryxCapabilityRequest(AstryxCapabilityClipboardRead, [self ns], ^(BOOL allowed) {
    if (!allowed) {
      resolve([[AstryxClipboardSeamDetectPatternsResult alloc] initWithStatus:@"error" reason:AstryxCapabilityNotAllowed message:@"Reading the clipboard was not allowed for this Preview project." webURL:nil webSearch:nil number:nil]);
      return;
    }
    NSMutableSet<UIPasteboardDetectionPattern> *patterns = [NSMutableSet set];
    if (wantsURL) [patterns addObject:UIPasteboardDetectionPatternProbableWebURL];
    if (wantsSearch) [patterns addObject:UIPasteboardDetectionPatternProbableWebSearch];
    if (wantsNumber) [patterns addObject:UIPasteboardDetectionPatternNumber];
    AstryxClipboardSeamDetectPatternsResult *(^answer)(NSSet *) = ^AstryxClipboardSeamDetectPatternsResult *(NSSet *found) {
      return [[AstryxClipboardSeamDetectPatternsResult alloc] initWithStatus:@"ok"
                                                                      reason:@""
                                                                     message:@""
                                                                      webURL:wantsURL ? @([found containsObject:UIPasteboardDetectionPatternProbableWebURL]) : nil
                                                                   webSearch:wantsSearch ? @([found containsObject:UIPasteboardDetectionPatternProbableWebSearch]) : nil
                                                                      number:wantsNumber ? @([found containsObject:UIPasteboardDetectionPatternNumber]) : nil];
    };
    UIPasteboard *pasteboard = UIPasteboard.generalPasteboard;
    // `hasStrings` reads no content (no notice): an empty or non-text pasteboard holds none of the patterns.
    if (patterns.count == 0 || !pasteboard.hasStrings) {
      resolve(answer([NSSet set]));
      return;
    }
    [pasteboard detectPatternsForPatterns:patterns
                        completionHandler:^(NSSet<UIPasteboardDetectionPattern> *_Nullable found, NSError *_Nullable error) {
                          if (error != nil) {
                            // The system could not tell: every requested key is left out (unknown), not false.
                            resolve([[AstryxClipboardSeamDetectPatternsResult alloc] initWithStatus:@"ok" reason:@"" message:@"" webURL:nil webSearch:nil number:nil]);
                            return;
                          }
                          resolve(answer(found ?: [NSSet set]));
                        }];
  });
}

- (AstryxClipboardSeamConstants *)constants
{
  return [[AstryxClipboardSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end

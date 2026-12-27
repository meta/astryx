// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The web view's session registry: an embedded page's cookies, store and pin, named by
// an opaque id
// (src/specs/NativeAstryxWebSessions.ts). See AstryxWebSessions.mm.
#import <Foundation/Foundation.h>

#import "AstryxWebSessionsModule.h"
#import "AstryxWebSessionsService.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxWebSessions : NSObject
@end

/** A registered session, as AstryxWebView applies it. */
@interface AstryxWebSessionRecord : NSObject
/** Each `{name, value, domain, path}` (domain lower case, path starting with `/`). Never logged. */
@property (nonatomic, copy, readonly) NSArray<NSDictionary<NSString *, NSString *> *> *cookies;
@property (nonatomic, readonly) BOOL ephemeral;
/** Web sessions version 2 (web view revision 7): whether the view's page gets web storage; YES unless the request said otherwise. */
@property (nonatomic, readonly) BOOL allowsPageStorage;
@property (nonatomic, copy, readonly, nullable) NSString *pinnedOrigin;
@property (nonatomic, copy, readonly, nullable) NSString *pinnedPathPrefix;
@end

#ifdef __cplusplus
extern "C" {
#endif

/** The session `sessionId` names, if the runtime `ns` (`app` or a project's namespace) created it; else nil. */
AstryxWebSessionRecord *_Nullable AstryxWebSessionLookup(NSString *sessionId, NSString *ns);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END

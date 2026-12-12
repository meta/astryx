// Copyright (c) Meta Platforms, Inc. and affiliates.

// The custom preview card's runtime gate (AstryxSystemMenu revision 2): only the app's own runtime may show a card of
// its own drawing in a context menu. A Preview project's card would be presented at scene level, above the host's
// chrome and its exit control, and could pass for host UI, so a project's menu lifts its own area instead (revision 1).
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Whether `view` may show its custom preview card: `hasPreview` and `view` belongs to the app's runtime, by the shared
 * fail-closed rule AstryxViewBelongsToProject (AstryxSceneWindows.h: the resolver's answer; without one, a project window,
 * a project's boundary controller or a project host view makes the view a project's).
 */
FOUNDATION_EXTERN BOOL AstryxSystemMenuMayShowCustomPreview(UIView *_Nullable view, BOOL hasPreview);

NS_ASSUME_NONNULL_END

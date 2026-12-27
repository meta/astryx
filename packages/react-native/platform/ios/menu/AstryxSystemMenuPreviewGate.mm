// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxSystemMenuPreviewGate.h.
#import "AstryxSystemMenuPreviewGate.h"
#import "AstryxSceneWindows.h"

BOOL AstryxSystemMenuMayShowCustomPreview(UIView *view, BOOL hasPreview)
{
  if (!hasPreview || view == nil) return NO;
  // The shared, fail-closed rule (AstryxSceneWindows.h): the link menu of AstryxWebView reads the same one.
  return !AstryxViewBelongsToProject(view);
}

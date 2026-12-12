// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The stack screen's shadow-node state (AstryxStackScreenShadowNode.h): the
// native screen's size and safe area. iOS updates it from Objective-C++ with the C++ type; Android sends
// `{width, height, insets: {top, right, bottom, left}, contentOffset: {x, y}}` (dp) through the StateWrapper, which arrives
// here as folly::dynamic (RN_SERIALIZABLE_STATE).
#pragma once

#include <react/renderer/graphics/Point.h>
#include <react/renderer/graphics/RectangleEdges.h>
#include <react/renderer/graphics/Size.h>

#ifdef RN_SERIALIZABLE_STATE
#include <folly/dynamic.h>
#endif

namespace facebook::react {

class AstryxStackScreenState final {
 public:
  AstryxStackScreenState() = default;
  AstryxStackScreenState(Size size_, EdgeInsets insets_) : size(size_), insets(insets_) {}
  AstryxStackScreenState(Size size_, EdgeInsets insets_, Point contentOffset_)
      : size(size_), insets(insets_), contentOffset(contentOffset_) {}

#ifdef RN_SERIALIZABLE_STATE
  /** A partial or malformed update keeps the previous value of each number it does not name. */
  AstryxStackScreenState(const AstryxStackScreenState &previousState, folly::dynamic data);
  folly::dynamic getDynamic() const;
#endif

  /** The native screen's bounds (until its first layout: the host's, or JavaScript's estimate). */
  Size size{};
  /** The native screen's safe area (status bar, navigation/app bar, toolbar, tab bar, display cutout). */
  EdgeInsets insets{};
  /**
   * Where the native screen really is in the window (iOS): the screen is a measuring root (RootNodeKind), so
   * measureInWindow inside it adds this as the screen's content origin offset (getContentOriginOffset). Zero where
   * the screen spans its host from the window's origin; the bar's height below an opaque bar, the sheet's offset
   * inside a sheet. Android sends the screen view's window origin from layout positions (the container's origin plus the
   * bar's height below a shown opaque small app bar); it matches JavaScript's window coordinates with edge-to-edge on
   * (the React root at the window's origin).
   */
  Point contentOffset{};
};

} // namespace facebook::react

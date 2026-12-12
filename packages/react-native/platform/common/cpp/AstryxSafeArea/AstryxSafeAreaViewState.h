// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The safe-area view's shadow-node state: the insets its edges apply
// (AstryxSafeAreaViewShadowNode.h). iOS updates it from Objective-C++ with the C++ type; Android sends `{insets: {top,
// right, bottom, left}}` through the StateWrapper, which arrives here as folly::dynamic (RN_SERIALIZABLE_STATE).
#pragma once

#include <react/renderer/graphics/RectangleEdges.h>

#ifdef RN_SERIALIZABLE_STATE
#include <folly/dynamic.h>
#endif

namespace facebook::react {

class AstryxSafeAreaViewState final {
 public:
  AstryxSafeAreaViewState() = default;
  explicit AstryxSafeAreaViewState(EdgeInsets insets_) : insets(insets_) {}

#ifdef RN_SERIALIZABLE_STATE
  AstryxSafeAreaViewState(const AstryxSafeAreaViewState &previousState, folly::dynamic data);
  folly::dynamic getDynamic() const;
#endif

  EdgeInsets insets{};
};

} // namespace facebook::react

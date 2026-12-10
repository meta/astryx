// Copyright (c) Meta Platforms, Inc. and affiliates.

#include "AstryxSafeAreaViewState.h"

namespace facebook::react {

#ifdef RN_SERIALIZABLE_STATE
namespace {
Float edgeOf(const folly::dynamic &insets, const char *edge, Float fallback)
{
  if (!insets.isObject()) {
    return fallback;
  }
  auto value = insets.get_ptr(edge);
  return value != nullptr && value->isNumber() ? static_cast<Float>(value->asDouble()) : fallback;
}
} // namespace

// A partial or malformed update keeps the previous value of each edge it does not name.
AstryxSafeAreaViewState::AstryxSafeAreaViewState(const AstryxSafeAreaViewState &previousState, folly::dynamic data)
{
  const auto *insetsPtr = data.isObject() ? data.get_ptr("insets") : nullptr;
  const folly::dynamic none = nullptr;
  const folly::dynamic &next = insetsPtr != nullptr ? *insetsPtr : none;
  insets = EdgeInsets{
      .left = edgeOf(next, "left", previousState.insets.left),
      .top = edgeOf(next, "top", previousState.insets.top),
      .right = edgeOf(next, "right", previousState.insets.right),
      .bottom = edgeOf(next, "bottom", previousState.insets.bottom),
  };
}

folly::dynamic AstryxSafeAreaViewState::getDynamic() const
{
  return folly::dynamic::object(
      "insets",
      folly::dynamic::object("top", insets.top)("right", insets.right)("bottom", insets.bottom)("left", insets.left));
}
#endif

} // namespace facebook::react

// Copyright (c) Meta Platforms, Inc. and affiliates.

#include "AstryxStackScreenState.h"

namespace facebook::react {

#ifdef RN_SERIALIZABLE_STATE
namespace {
Float numberOf(const folly::dynamic &object, const char *key, Float fallback)
{
  if (!object.isObject()) {
    return fallback;
  }
  auto value = object.get_ptr(key);
  return value != nullptr && value->isNumber() ? static_cast<Float>(value->asDouble()) : fallback;
}
} // namespace

AstryxStackScreenState::AstryxStackScreenState(const AstryxStackScreenState &previousState, folly::dynamic data)
{
  const folly::dynamic none = nullptr;
  const folly::dynamic &object = data.isObject() ? data : none;
  const auto *insetsPtr = data.isObject() ? data.get_ptr("insets") : nullptr;
  const folly::dynamic &next = insetsPtr != nullptr ? *insetsPtr : none;
  size = Size{
      .width = numberOf(object, "width", previousState.size.width),
      .height = numberOf(object, "height", previousState.size.height),
  };
  insets = EdgeInsets{
      .left = numberOf(next, "left", previousState.insets.left),
      .top = numberOf(next, "top", previousState.insets.top),
      .right = numberOf(next, "right", previousState.insets.right),
      .bottom = numberOf(next, "bottom", previousState.insets.bottom),
  };
  const auto *offsetPtr = data.isObject() ? data.get_ptr("contentOffset") : nullptr;
  const folly::dynamic &offset = offsetPtr != nullptr ? *offsetPtr : none;
  contentOffset = Point{
      .x = numberOf(offset, "x", previousState.contentOffset.x),
      .y = numberOf(offset, "y", previousState.contentOffset.y),
  };
}

folly::dynamic AstryxStackScreenState::getDynamic() const
{
  return folly::dynamic::object("width", size.width)("height", size.height)(
      "insets",
      folly::dynamic::object("top", insets.top)("right", insets.right)("bottom", insets.bottom)("left", insets.left))(
      "contentOffset", folly::dynamic::object("x", contentOffset.x)("y", contentOffset.y));
}
#endif

} // namespace facebook::react

// Copyright (c) Meta Platforms, Inc. and affiliates.

#include "AstryxTabShadowNodes.h"

namespace facebook::react {

// One definition for both platforms (iOS's tab views and Android's descriptors register these names).
extern const char AstryxTabScreenComponentName[] = "AstryxTabScreen";
extern const char AstryxTabAccessoryComponentName[] = "AstryxTabAccessory";

#ifdef RN_SERIALIZABLE_STATE
namespace {
Float dimensionOf(const folly::dynamic &data, const char *name, Float fallback)
{
  if (!data.isObject()) {
    return fallback;
  }
  auto value = data.get_ptr(name);
  return value != nullptr && value->isNumber() && value->asDouble() >= 0 ? static_cast<Float>(value->asDouble())
                                                                          : fallback;
}
} // namespace

AstryxTabSizeState::AstryxTabSizeState(const AstryxTabSizeState &previousState, folly::dynamic data)
    : size(Size{
          .width = dimensionOf(data, "width", previousState.size.width),
          .height = dimensionOf(data, "height", previousState.size.height),
      })
{
}

folly::dynamic AstryxTabSizeState::getDynamic() const
{
  return folly::dynamic::object("width", size.width)("height", size.height);
}
#endif

} // namespace facebook::react

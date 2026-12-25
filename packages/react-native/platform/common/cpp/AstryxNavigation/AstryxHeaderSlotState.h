// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The header slot's shadow-node state (AstryxHeaderSlotShadowNode.h): where the native
// bar shows the slot's content, minus where the slot lays out, in the screen's coordinates (points / dp). iOS updates
// it from Objective-C++ with the C++ type. The folly::dynamic form
// (RN_SERIALIZABLE_STATE: `{contentOffset: {x, y}}`) is for Android's StateWrapper; Android's stack host does not send it
// yet (until it does, the offset stays zero there).
#pragma once

#include <react/renderer/graphics/Point.h>

#ifdef RN_SERIALIZABLE_STATE
#include <folly/dynamic.h>
#endif

namespace facebook::react {

class AstryxHeaderSlotState final {
 public:
  AstryxHeaderSlotState() = default;
  explicit AstryxHeaderSlotState(Point contentOffset_) : contentOffset(contentOffset_) {}

#ifdef RN_SERIALIZABLE_STATE
  /** A partial or malformed update keeps the previous value of each number it does not name. */
  AstryxHeaderSlotState(const AstryxHeaderSlotState &previousState, folly::dynamic data);
  folly::dynamic getDynamic() const;
#endif

  /** Where the bar shows the slot's content, minus where the slot lays out. */
  Point contentOffset{};
};

} // namespace facebook::react

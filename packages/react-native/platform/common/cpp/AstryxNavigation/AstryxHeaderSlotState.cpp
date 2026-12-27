// Copyright (c) Meta Platforms, Inc. and affiliates.

#include "AstryxHeaderSlotState.h"

namespace facebook::react {

#ifdef RN_SERIALIZABLE_STATE
AstryxHeaderSlotState::AstryxHeaderSlotState(const AstryxHeaderSlotState &previousState, folly::dynamic data)
{
  contentOffset = previousState.contentOffset;
  const auto *offset = data.isObject() ? data.get_ptr("contentOffset") : nullptr;
  if (offset == nullptr || !offset->isObject()) return;
  const auto *x = offset->get_ptr("x");
  const auto *y = offset->get_ptr("y");
  if (x != nullptr && x->isNumber()) contentOffset.x = static_cast<Float>(x->asDouble());
  if (y != nullptr && y->isNumber()) contentOffset.y = static_cast<Float>(y->asDouble());
}

folly::dynamic AstryxHeaderSlotState::getDynamic() const
{
  return folly::dynamic::object("contentOffset", folly::dynamic::object("x", contentOffset.x)("y", contentOffset.y));
}
#endif

} // namespace facebook::react

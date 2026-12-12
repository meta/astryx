// Copyright (c) Meta Platforms, Inc. and affiliates.

// The header slot's shadow node, shared by iOS and Android (Android's descriptor registration and its offset reports come
// with Android's stack host). The slot
// lays out where the router renders it in the screen (absolutely positioned, fit-content: its size is its content's), but
// the native bar shows its content elsewhere — the title view or a bar button's custom view (iOS), the toolbar (Android).
// Its state (AstryxHeaderSlotState.h) carries where the bar shows it, relative to the slot's own position, and the node
// reports that as its content origin offset (the ScrollView pattern): `measure` and touch page coordinates of the slot's
// descendants are then the bar's, so a Pressable's press region is where the finger is. Yoga's sizing is untouched.
#pragma once

#include "AstryxHeaderSlotState.h"

#include <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/components/view/ConcreteViewShadowNode.h>
#include <react/renderer/core/ConcreteComponentDescriptor.h>

namespace facebook::react {

extern const char AstryxHeaderSlotComponentName[];

class AstryxHeaderSlotShadowNode final : public ConcreteViewShadowNode<
                                             AstryxHeaderSlotComponentName,
                                             AstryxHeaderSlotProps,
                                             AstryxHeaderSlotEventEmitter,
                                             AstryxHeaderSlotState> {
 public:
  using ConcreteViewShadowNode::ConcreteViewShadowNode;

  Point getContentOriginOffset(bool /*includeTransform*/) const override
  {
    return getStateData().contentOffset;
  }
};

using AstryxHeaderSlotComponentDescriptor = ConcreteComponentDescriptor<AstryxHeaderSlotShadowNode>;

} // namespace facebook::react

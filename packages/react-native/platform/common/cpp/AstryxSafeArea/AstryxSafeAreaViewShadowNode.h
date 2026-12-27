// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The safe-area view's shadow node, shared by iOS and Android (design note §6). Its
// state is the nearest AstryxSafeAreaProvider's insets; the node applies them as padding or margin on the edges its
// props choose (`mode`, `edges`) during layout, so the padding lands in the same commit as the insets — never a frame
// late through a JavaScript round trip.
//
// - The first state comes from the `initialInsets` prop: the JavaScript context's value when the view first renders (the
//   provider's first numbers, from AstryxSafeArea's `initialWindowMetrics` constant), so even the very first layout is
//   padded. The native view (ios/safeArea/AstryxSafeAreaView.mm, android/…/safeArea/AstryxSafeAreaView.kt) then reads
//   its provider and updates the state when the numbers differ (iOS: synchronously, unstable_Immediate).
// - The edge rule (AstryxSafeAreaEdges.h, a pure function with its own tests): per physical edge, `additive` = inset + the
//   style's own value for that edge, `maximum` = the larger, `off` = the edge left exactly as the style has it. The own
//   value is what Yoga resolves for the physical edge (Start/End by direction, then Left/Right, the axis, `all`) read as
//   points (a percentage or `auto` is 0). Under React Native's RTL left/right swap the rule writes physical edges to
//   End/Start itself, so the swap moves nothing and a physical inset stays on its side.
#pragma once

#include "AstryxSafeAreaViewState.h"

#include <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/components/view/ConcreteViewShadowNode.h>
#include <react/renderer/core/ConcreteComponentDescriptor.h>

namespace facebook::react {

extern const char AstryxSafeAreaViewComponentName[];

class AstryxSafeAreaViewShadowNode final : public ConcreteViewShadowNode<
                                               AstryxSafeAreaViewComponentName,
                                               AstryxSafeAreaViewProps,
                                               AstryxSafeAreaViewEventEmitter,
                                               AstryxSafeAreaViewState> {
 public:
  using ConcreteViewShadowNode::ConcreteViewShadowNode;

  static AstryxSafeAreaViewState initialStateData(
      const Props::Shared &props,
      const ShadowNodeFamily::Shared & /*family*/,
      const ComponentDescriptor & /*componentDescriptor*/)
  {
    const auto &viewProps = static_cast<const AstryxSafeAreaViewProps &>(*props);
    return AstryxSafeAreaViewState{EdgeInsets{
        .left = viewProps.initialInsets.left,
        .top = viewProps.initialInsets.top,
        .right = viewProps.initialInsets.right,
        .bottom = viewProps.initialInsets.bottom,
    }};
  }

  /** Writes the edges' padding (or margin) from the state's insets into the Yoga style; dirties the node on a change. */
  void adjustLayoutWithState();
};

class AstryxSafeAreaViewComponentDescriptor final : public ConcreteComponentDescriptor<AstryxSafeAreaViewShadowNode> {
 public:
  using ConcreteComponentDescriptor::ConcreteComponentDescriptor;

  void adopt(ShadowNode &shadowNode) const override
  {
    static_cast<AstryxSafeAreaViewShadowNode &>(shadowNode).adjustLayoutWithState();
    ConcreteComponentDescriptor::adopt(shadowNode);
  }
};

} // namespace facebook::react

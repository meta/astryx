// Copyright (c) Meta Platforms, Inc. and affiliates.

// The stack screen's shadow node shared by iOS and Android (moved here from
// ios/navigation): like the presentation host's (and React Native's Modal), a root-kind node whose size is state, so the
// screen's React subtree lays out at the size of its native screen (iOS: its view controller's view in the host's
// navigation controller; Android: its fragment's view in the host's container) rather than at a size in the page. The
// native screen reports that view's bounds and safe area as new state at every layout (iOS synchronously; Android
// through the StateWrapper, next commit) and a new screen is seeded with the host's size, so a push's first frame is
// laid out at the real size. On `safeAreaEdges` the node is padded by the safe area in the same commit as the state.
#pragma once

#include "AstryxStackScreenState.h"

#include <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/components/view/ConcreteViewShadowNode.h>
#include <react/renderer/core/ConcreteComponentDescriptor.h>

namespace facebook::react {

extern const char AstryxStackScreenComponentName[];

class AstryxStackScreenShadowNode final : public ConcreteViewShadowNode<
                                              AstryxStackScreenComponentName,
                                              AstryxStackScreenProps,
                                              AstryxStackScreenEventEmitter,
                                              AstryxStackScreenState> {
 public:
  using ConcreteViewShadowNode::ConcreteViewShadowNode;

  static ShadowNodeTraits BaseTraits()
  {
    auto traits = ConcreteViewShadowNode::BaseTraits();
    traits.set(ShadowNodeTraits::Trait::RootNodeKind);
    // A screen below the top is out of the window but stays mounted (UIKit / the FragmentManager shows it again on a pop).
    traits.set(ShadowNodeTraits::Trait::Unstable_uncullableView);
    return traits;
  }

  /** The screen's real window origin (AstryxStackScreenState::contentOffset): JavaScript measures inside it from there. */
  Point getContentOriginOffset(bool /*includeTransform*/) const override
  {
    return getStateData().contentOffset;
  }

  static AstryxStackScreenState initialStateData(
      const Props::Shared &props,
      const ShadowNodeFamily::Shared & /*family*/,
      const ComponentDescriptor & /*componentDescriptor*/)
  {
    const auto &screenProps = static_cast<const AstryxStackScreenProps &>(*props);
    return AstryxStackScreenState{Size{.width = screenProps.estimatedWidth, .height = screenProps.estimatedHeight}, EdgeInsets{}};
  }
};

class AstryxStackScreenComponentDescriptor final : public ConcreteComponentDescriptor<AstryxStackScreenShadowNode> {
 public:
  using ConcreteComponentDescriptor::ConcreteComponentDescriptor;

  void adopt(ShadowNode &shadowNode) const override
  {
    auto &layoutableShadowNode = static_cast<YogaLayoutableShadowNode &>(shadowNode);
    const auto &stateData =
        static_cast<const AstryxStackScreenShadowNode::ConcreteState &>(*shadowNode.getState()).getData();
    layoutableShadowNode.setSize(Size{.width = stateData.size.width, .height = stateData.size.height});
    layoutableShadowNode.setPositionType(YGPositionTypeAbsolute);
    const auto &props = static_cast<const AstryxStackScreenProps &>(*shadowNode.getProps());
    if (!props.safeAreaEdges.empty()) {
      EdgeInsets padding{};
      for (const auto &edge : props.safeAreaEdges) {
        if (edge == "top") padding.top = stateData.insets.top;
        else if (edge == "right") padding.right = stateData.insets.right;
        else if (edge == "bottom") padding.bottom = stateData.insets.bottom;
        else if (edge == "left") padding.left = stateData.insets.left;
      }
      layoutableShadowNode.setPadding(padding);
    }
    ConcreteComponentDescriptor::adopt(shadowNode);
  }
};

} // namespace facebook::react

// Copyright (c) Meta Platforms, Inc. and affiliates.

// The modal host's shadow node: React Native's ModalHostView node under another name. Props, event emitter and state are
// React Native's own C++ types (ModalHostViewProps, ModalHostViewEventEmitter, ModalHostViewState), so the component view
// — a subclass of React Native's RCTModalHostViewComponentView — keeps every cast its superclass makes; the descriptor
// sizes the node to the screen from its state, as ModalHostViewComponentDescriptor does. See AstryxModalHostView.mm.
#pragma once

#include <react/renderer/components/FBReactNativeSpec/EventEmitters.h>
#include <react/renderer/components/FBReactNativeSpec/Props.h>
#include <react/renderer/components/modal/ModalHostViewState.h>
#include <react/renderer/components/view/ConcreteViewShadowNode.h>
#include <react/renderer/core/ConcreteComponentDescriptor.h>

namespace facebook::react {

extern const char AstryxModalHostComponentName[];

class AstryxModalHostShadowNode final : public ConcreteViewShadowNode<
                                            AstryxModalHostComponentName,
                                            ModalHostViewProps,
                                            ModalHostViewEventEmitter,
                                            ModalHostViewState> {
 public:
  using ConcreteViewShadowNode::ConcreteViewShadowNode;

  static ShadowNodeTraits BaseTraits()
  {
    auto traits = ConcreteViewShadowNode::BaseTraits();
    traits.set(ShadowNodeTraits::Trait::RootNodeKind);
    // Showing the window is a side effect: the node must not be culled (as React Native's).
    traits.set(ShadowNodeTraits::Trait::Unstable_uncullableView);
    return traits;
  }
};

class AstryxModalHostComponentDescriptor final : public ConcreteComponentDescriptor<AstryxModalHostShadowNode> {
 public:
  using ConcreteComponentDescriptor::ConcreteComponentDescriptor;

  void adopt(ShadowNode &shadowNode) const override
  {
    auto &layoutableShadowNode = static_cast<YogaLayoutableShadowNode &>(shadowNode);
    const auto &stateData = static_cast<const AstryxModalHostShadowNode::ConcreteState &>(*shadowNode.getState()).getData();
    layoutableShadowNode.setSize(Size{.width = stateData.screenSize.width, .height = stateData.screenSize.height});
    layoutableShadowNode.setPositionType(YGPositionTypeAbsolute);
    ConcreteComponentDescriptor::adopt(shadowNode);
  }
};

} // namespace facebook::react

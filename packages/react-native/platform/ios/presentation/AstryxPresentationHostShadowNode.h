// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The presentation host's shadow node: like React Native's ModalHostView, it is a
// root-kind node whose size is state, so the React subtree lays out at the size of the presented sheet view rather than
// at a size in the page. Shared by every presentation kind. The first layout uses the estimate JavaScript passes
// (estimatedWidth/estimatedHeight); AstryxPresentationHostView then reports the presented view's bounds as new state,
// synchronously, so the first presented frame has the real size.
#pragma once

#include <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/components/view/ConcreteViewShadowNode.h>
#include <react/renderer/core/ConcreteComponentDescriptor.h>
#include <react/renderer/graphics/Size.h>

namespace facebook::react {

extern const char AstryxPresentationHostComponentName[];

class AstryxPresentationHostState final {
 public:
  AstryxPresentationHostState() = default;
  explicit AstryxPresentationHostState(Size size_) : size(size_) {}
  const Size size{};
};

class AstryxPresentationHostShadowNode final : public ConcreteViewShadowNode<
                                            AstryxPresentationHostComponentName,
                                            AstryxPresentationHostProps,
                                            AstryxPresentationHostEventEmitter,
                                            AstryxPresentationHostState> {
 public:
  using ConcreteViewShadowNode::ConcreteViewShadowNode;

  static ShadowNodeTraits BaseTraits()
  {
    auto traits = ConcreteViewShadowNode::BaseTraits();
    traits.set(ShadowNodeTraits::Trait::RootNodeKind);
    // The host presents a surface as a side effect; culling it would lose the presentation.
    traits.set(ShadowNodeTraits::Trait::Unstable_uncullableView);
    return traits;
  }

  static AstryxPresentationHostState initialStateData(
      const Props::Shared &props,
      const ShadowNodeFamily::Shared & /*family*/,
      const ComponentDescriptor & /*componentDescriptor*/)
  {
    const auto &sheetProps = static_cast<const AstryxPresentationHostProps &>(*props);
    return AstryxPresentationHostState{Size{.width = sheetProps.estimatedWidth, .height = sheetProps.estimatedHeight}};
  }
};

class AstryxPresentationHostComponentDescriptor final : public ConcreteComponentDescriptor<AstryxPresentationHostShadowNode> {
 public:
  using ConcreteComponentDescriptor::ConcreteComponentDescriptor;

  void adopt(ShadowNode &shadowNode) const override
  {
    auto &layoutableShadowNode = static_cast<YogaLayoutableShadowNode &>(shadowNode);
    const auto &stateData =
        static_cast<const AstryxPresentationHostShadowNode::ConcreteState &>(*shadowNode.getState()).getData();
    layoutableShadowNode.setSize(Size{.width = stateData.size.width, .height = stateData.size.height});
    layoutableShadowNode.setPositionType(YGPositionTypeAbsolute);
    ConcreteComponentDescriptor::adopt(shadowNode);
  }
};

} // namespace facebook::react

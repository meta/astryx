// Copyright (c) Meta Platforms, Inc. and affiliates.

// The tabs host's sized children, shared by iOS and Android: a stack-less tab screen lays
// out at its tab's content size (iOS: the tab view controller's view; Android: the tabs host's content area), and the
// bottom accessory at its slot's size (iOS: the UITabAccessory content view, or the docked view below 26; Android: the
// docked view above the bar). Like the stack screen's (AstryxStackScreenShadowNode.h) and the presentation host's,
// each is a root-kind node whose size is state, reported by its view at every native layout (iOS synchronously; Android
// through the StateWrapper, next commit); the tab screen is seeded with the tabs host's size when it mounts. A tab screen
// that holds a stack keeps the tabs host's size: its stack's own screens size themselves.
#pragma once

#include <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#include <react/renderer/components/AstryxPlatformSpec/Props.h>
#include <react/renderer/components/view/ConcreteViewShadowNode.h>
#include <react/renderer/core/ConcreteComponentDescriptor.h>
#include <react/renderer/graphics/Size.h>

#ifdef RN_SERIALIZABLE_STATE
#include <folly/dynamic.h>
#endif

namespace facebook::react {

extern const char AstryxTabScreenComponentName[];
extern const char AstryxTabAccessoryComponentName[];

/**
 * A size the native side decides (a tab's content, the accessory's slot). Android sends `{width, height}` (dp) through
 * the StateWrapper (RN_SERIALIZABLE_STATE); a partial or malformed update keeps the previous value of what it omits.
 */
class AstryxTabSizeState final {
 public:
  AstryxTabSizeState() = default;
  explicit AstryxTabSizeState(Size size_) : size(size_) {}

#ifdef RN_SERIALIZABLE_STATE
  AstryxTabSizeState(const AstryxTabSizeState &previousState, folly::dynamic data);
  folly::dynamic getDynamic() const;
#endif

  Size size{};
};

template <const char *concreteComponentName, typename PropsT, typename EventEmitterT>
class AstryxTabSizedShadowNode final
    : public ConcreteViewShadowNode<concreteComponentName, PropsT, EventEmitterT, AstryxTabSizeState> {
  using Base = ConcreteViewShadowNode<concreteComponentName, PropsT, EventEmitterT, AstryxTabSizeState>;

 public:
  using Base::Base;

  static ShadowNodeTraits BaseTraits()
  {
    auto traits = Base::BaseTraits();
    traits.set(ShadowNodeTraits::Trait::RootNodeKind);
    // An unselected tab is out of the window (iOS) or GONE (Android) but stays mounted: it shows again on selection.
    traits.set(ShadowNodeTraits::Trait::Unstable_uncullableView);
    return traits;
  }
};

using AstryxTabScreenShadowNode =
    AstryxTabSizedShadowNode<AstryxTabScreenComponentName, AstryxTabScreenProps, AstryxTabScreenEventEmitter>;
using AstryxTabAccessoryShadowNode =
    AstryxTabSizedShadowNode<AstryxTabAccessoryComponentName, AstryxTabAccessoryProps, AstryxTabAccessoryEventEmitter>;

template <typename ShadowNodeT>
class AstryxTabSizedComponentDescriptor final : public ConcreteComponentDescriptor<ShadowNodeT> {
 public:
  using ConcreteComponentDescriptor<ShadowNodeT>::ConcreteComponentDescriptor;

  void adopt(ShadowNode &shadowNode) const override
  {
    auto &layoutable = static_cast<YogaLayoutableShadowNode &>(shadowNode);
    const auto &data = static_cast<const typename ShadowNodeT::ConcreteState &>(*shadowNode.getState()).getData();
    // Zero until the first native report: Yoga's own size then (the router gives the screen absoluteFill in the host).
    if (data.size.width > 0 && data.size.height > 0) {
      layoutable.setSize(Size{.width = data.size.width, .height = data.size.height});
    }
    layoutable.setPositionType(YGPositionTypeAbsolute);
    ConcreteComponentDescriptor<ShadowNodeT>::adopt(shadowNode);
  }
};

using AstryxTabScreenComponentDescriptor = AstryxTabSizedComponentDescriptor<AstryxTabScreenShadowNode>;
using AstryxTabAccessoryComponentDescriptor = AstryxTabSizedComponentDescriptor<AstryxTabAccessoryShadowNode>;

} // namespace facebook::react

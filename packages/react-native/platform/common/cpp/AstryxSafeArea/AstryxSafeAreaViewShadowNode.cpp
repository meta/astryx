// Copyright (c) Meta Platforms, Inc. and affiliates.

#include "AstryxSafeAreaViewShadowNode.h"
#include "AstryxSafeAreaEdges.h"

#include <yoga/Yoga.h>

namespace facebook::react {

using namespace yoga;
namespace sa = astryx::safearea;

extern const char AstryxSafeAreaViewComponentName[] = "AstryxSafeAreaView";

namespace {

constexpr Edge kEdges[] = {Edge::All, Edge::Horizontal, Edge::Vertical, Edge::Left, Edge::Right, Edge::Top, Edge::Bottom, Edge::Start, Edge::End};

sa::Value toValue(Style::Length length)
{
  if (length.isPoints()) return sa::Value{sa::Value::Kind::Points, length.value().unwrap()};
  if (length.isPercent()) return sa::Value{sa::Value::Kind::Percent, length.value().unwrap()};
  if (length.isAuto()) return sa::Value{sa::Value::Kind::Auto, 0};
  return sa::Value::undefined();
}

Style::Length toLength(const sa::Value &value)
{
  switch (value.kind) {
    case sa::Value::Kind::Points:
      return Style::Length::points(value.value);
    case sa::Value::Kind::Percent:
      return Style::Length::percent(value.value);
    case sa::Value::Kind::Auto:
      return Style::Length::ofAuto();
    case sa::Value::Kind::Undefined:
      break;
  }
  return Style::Length::undefined();
}

} // namespace

void AstryxSafeAreaViewShadowNode::adjustLayoutWithState()
{
  ensureUnsealed();

  const auto &props = getConcreteProps();
  const auto &insets = getStateData().insets;
  const bool padding = props.mode == AstryxSafeAreaViewMode::Padding;

  // The style's own edges, as the props give them (never the node's current Yoga style, which an earlier pass or React
  // Native's RTL swap already rewrote), so the same props and insets always produce the same writes.
  sa::Slots slots{};
  for (std::size_t i = 0; i < std::size(kEdges); i++) {
    slots[i] = toValue(padding ? props.yogaStyle.padding(kEdges[i]) : props.yogaStyle.margin(kEdges[i]));
  }
  const auto mode = [](const std::string &text) { return sa::edgeModeFrom(text.data(), text.size()); };
  const sa::Modes modes{mode(props.edges.top), mode(props.edges.right), mode(props.edges.bottom), mode(props.edges.left)};
  // Right to left: the view's own `direction` when it sets one, else the app's (I18nManager's isRTL, passed as a prop).
  const auto ownDirection = props.yogaStyle.direction();
  const bool rtl = ownDirection == Direction::Inherit ? props.isRTL : ownDirection == Direction::RTL;
  // React Native swaps left and right for the whole tree when the app is right to left and the swap is on.
  const bool swap = props.isRTL && props.swapLeftAndRightInRTL;
  const auto writes = sa::resolveSafeAreaEdges(slots, sa::Insets{static_cast<float>(insets.top), static_cast<float>(insets.right), static_cast<float>(insets.bottom), static_cast<float>(insets.left)}, modes, rtl, swap);

  auto &current = yogaNode_.style();
  bool changed = false;
  for (std::size_t i = 0; i < std::size(kEdges); i++) {
    if (!writes[i].touch) continue;
    const auto next = toLength(writes[i].value);
    const auto now = padding ? current.padding(kEdges[i]) : current.margin(kEdges[i]);
    if (now == next) continue;
    if (padding) {
      current.setPadding(kEdges[i], next);
    } else {
      current.setMargin(kEdges[i], next);
    }
    changed = true;
  }
  if (changed) yogaNode_.setDirty(true);
}

} // namespace facebook::react

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The safe-area view's edge rule as a pure function, with no React Native or Yoga
// dependency, so it is tested as a plain program (tests/AstryxSafeAreaEdgesTests.cpp,
// scripts/safe-area-test-native-cpp.sh) and mirrored by the JavaScript fallback (src/safeArea/SafeAreaView.tsx,
// safeAreaEdgeStyle). AstryxSafeAreaViewShadowNode maps Yoga's padding (or margin) edges onto `Slots`, calls
// `resolveSafeAreaEdges`, and writes back the slots it touches.
//
// The rule, per physical edge whose mode is not `off`:
// - the style's own value is what Yoga would resolve for that physical edge — top: Top, Vertical, All; left: Start (LTR)
//   or End (RTL), Left, Horizontal, All; right: End (LTR) or Start (RTL), Right, Horizontal, All — read as points
//   (a percentage, `auto` or no value is 0);
// - `additive` = inset + own value, `maximum` = the larger of the two;
// - the result is written to the slot Yoga reads first for that physical edge, and the logical slot that would win over
//   it is cleared.
// `off` edges are left exactly as the style has them.
//
// React Native's RTL swap (`swapLeftAndRightInRTL`: the app is right-to-left and I18nManager's doLeftAndRightSwapInRTL
// is on) turns Left into Start and Right into End on every node during layout, after this rule runs, whatever the node's
// own direction; Yoga then resolves Start/End by that direction. So under the swap the rule does the same move first
// (Left → Start, Right → End, Left/Right cleared) and writes the physical left to the logical slot that is left in the
// node's direction (End when right to left, Start when left to right), the right likewise: the swap finds nothing to
// move, a physical inset stays on its physical side, and the written style is a fixed point (an unchanged clone is not
// dirtied again), also for a node whose own `direction` differs from the app's.
//
// `rtl` is the node's own direction when its style sets one, else the app's; an ancestor's `direction` style is not seen
// (the rule runs before layout resolves inherited directions) — set `direction` on the SafeAreaView itself in that case.
#pragma once

#include <algorithm>
#include <array>
#include <cstddef>
#include <initializer_list>

namespace astryx::safearea {

enum class EdgeMode { Off, Additive, Maximum };

/** The Yoga edges of one property (padding or margin), in this order. */
enum class Slot : std::size_t { All, Horizontal, Vertical, Left, Right, Top, Bottom, Start, End, Count };

struct Value {
  enum class Kind { Undefined, Points, Percent, Auto };
  Kind kind = Kind::Undefined;
  float value = 0;

  static Value undefined() { return {}; }
  static Value points(float v) { return {Kind::Points, v}; }
  bool isDefined() const { return kind != Kind::Undefined; }
  bool operator==(const Value &other) const { return kind == other.kind && (kind != Kind::Points && kind != Kind::Percent ? true : value == other.value); }
  bool operator!=(const Value &other) const { return !(*this == other); }
};

using Slots = std::array<Value, static_cast<std::size_t>(Slot::Count)>;

struct Insets {
  float top = 0;
  float right = 0;
  float bottom = 0;
  float left = 0;
};

struct Modes {
  EdgeMode top = EdgeMode::Additive;
  EdgeMode right = EdgeMode::Additive;
  EdgeMode bottom = EdgeMode::Additive;
  EdgeMode left = EdgeMode::Additive;
};

/** One slot's outcome: untouched, or this value (undefined = cleared). */
struct Write {
  bool touch = false;
  Value value{};
};

using Writes = std::array<Write, static_cast<std::size_t>(Slot::Count)>;

inline const Value &at(const Slots &slots, Slot slot) { return slots[static_cast<std::size_t>(slot)]; }

/**
 * The writes that apply `insets` to `style` (see the file comment). `rtl`: the view lays out right to left (its own
 * direction, else the app's); `swap`: React Native's left/right swap applies to the tree (the app is right to left and
 * doLeftAndRightSwapInRTL is on).
 */
inline Writes resolveSafeAreaEdges(const Slots &style, Insets insets, Modes modes, bool rtl, bool swap)
{
  Writes writes{};
  Slots s = style;
  auto set = [&](Slot slot, Value value) {
    writes[static_cast<std::size_t>(slot)] = Write{true, value};
    s[static_cast<std::size_t>(slot)] = value;
  };
  const bool swapApplies = swap;
  if (swapApplies) {
    // React Native's own move, done first (YogaLayoutableShadowNode::swapLeftAndRightInYogaStyleProps).
    if (at(s, Slot::Left).isDefined()) {
      set(Slot::Start, at(s, Slot::Left));
      set(Slot::Left, Value::undefined());
    }
    if (at(s, Slot::Right).isDefined()) {
      set(Slot::End, at(s, Slot::Right));
      set(Slot::Right, Value::undefined());
    }
  }
  auto first = [&](std::initializer_list<Slot> order) {
    for (Slot slot : order) {
      if (at(s, slot).isDefined()) return at(s, slot);
    }
    return Value::undefined();
  };
  auto points = [](const Value &value) { return value.kind == Value::Kind::Points ? value.value : 0.0f; };
  auto apply = [](EdgeMode mode, float inset, float own) { return mode == EdgeMode::Maximum ? std::max(inset, own) : inset + own; };

  const Slot leftLogical = rtl ? Slot::End : Slot::Start;
  const Slot rightLogical = rtl ? Slot::Start : Slot::End;
  // Read every edge's own value before writing any.
  const float ownTop = points(first({Slot::Top, Slot::Vertical, Slot::All}));
  const float ownBottom = points(first({Slot::Bottom, Slot::Vertical, Slot::All}));
  const float ownLeft = points(first({leftLogical, Slot::Left, Slot::Horizontal, Slot::All}));
  const float ownRight = points(first({rightLogical, Slot::Right, Slot::Horizontal, Slot::All}));

  if (modes.top != EdgeMode::Off) set(Slot::Top, Value::points(apply(modes.top, insets.top, ownTop)));
  if (modes.bottom != EdgeMode::Off) set(Slot::Bottom, Value::points(apply(modes.bottom, insets.bottom, ownBottom)));
  if (modes.left != EdgeMode::Off) {
    const Value value = Value::points(apply(modes.left, insets.left, ownLeft));
    if (swapApplies) {
      set(leftLogical, value);
    } else {
      set(Slot::Left, value);
      if (at(s, leftLogical).isDefined()) set(leftLogical, Value::undefined());
    }
  }
  if (modes.right != EdgeMode::Off) {
    const Value value = Value::points(apply(modes.right, insets.right, ownRight));
    if (swapApplies) {
      set(rightLogical, value);
    } else {
      set(Slot::Right, value);
      if (at(s, rightLogical).isDefined()) set(rightLogical, Value::undefined());
    }
  }
  return writes;
}

/** `additive`, `maximum`, anything else `off`. */
inline EdgeMode edgeModeFrom(const char *text, std::size_t length)
{
  auto is = [&](const char *word, std::size_t n) { return length == n && std::equal(text, text + n, word); };
  if (is("additive", 8)) return EdgeMode::Additive;
  if (is("maximum", 7)) return EdgeMode::Maximum;
  return EdgeMode::Off;
}

} // namespace astryx::safearea

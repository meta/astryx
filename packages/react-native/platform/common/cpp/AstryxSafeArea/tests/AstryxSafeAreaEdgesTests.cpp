// Copyright (c) Meta Platforms, Inc. and affiliates.

// Plain-program tests of the safe-area edge rule (../AstryxSafeAreaEdges.h): {LTR, RTL, RTL + swap} × {paddingLeft,
// paddingStart}, `off` edges untouched, percentages and `auto` read as 0, `maximum`, and the swap fixed point. Run by
// scripts/safe-area-test-native-cpp.sh (`npm run platform:test:native-cpp` in packages/react-native); exits non-zero on the first failure.
#include "../AstryxSafeAreaEdges.h"

#include <cstdio>
#include <cstdlib>

using namespace astryx::safearea;

namespace {
int failures = 0;

void expect(bool condition, const char *what)
{
  if (!condition) {
    std::printf("FAIL: %s\n", what);
    failures++;
  }
}

Slots slotsWith(std::initializer_list<std::pair<Slot, Value>> values)
{
  Slots slots{};
  for (const auto &[slot, value] : values) slots[static_cast<std::size_t>(slot)] = value;
  return slots;
}

const Write &w(const Writes &writes, Slot slot) { return writes[static_cast<std::size_t>(slot)]; }
bool setTo(const Writes &writes, Slot slot, float value) { return w(writes, slot).touch && w(writes, slot).value == Value::points(value); }
bool cleared(const Writes &writes, Slot slot) { return w(writes, slot).touch && !w(writes, slot).value.isDefined(); }
bool untouched(const Writes &writes, Slot slot) { return !w(writes, slot).touch; }

/** The style after the writes, then React Native's swap (Left → Start, Right → End) when it applies. */
Slots afterLayout(Slots style, const Writes &writes, bool swapApplies)
{
  for (std::size_t i = 0; i < style.size(); i++) if (writes[i].touch) style[i] = writes[i].value;
  if (swapApplies) {
    auto &left = style[static_cast<std::size_t>(Slot::Left)];
    auto &right = style[static_cast<std::size_t>(Slot::Right)];
    if (left.isDefined()) { style[static_cast<std::size_t>(Slot::Start)] = left; left = Value::undefined(); }
    if (right.isDefined()) { style[static_cast<std::size_t>(Slot::End)] = right; right = Value::undefined(); }
  }
  return style;
}

/** What Yoga resolves for the physical left / right edge of `style` in a direction. */
Value physical(const Slots &style, bool left, bool rtl)
{
  const Slot logical = left == !rtl ? Slot::Start : Slot::End;
  for (Slot slot : {logical, left ? Slot::Left : Slot::Right, Slot::Horizontal, Slot::All}) {
    if (at(style, slot).isDefined()) return at(style, slot);
  }
  return Value::undefined();
}
} // namespace

int main()
{
  const Insets insets{47, 8, 34, 6};
  const Modes all{};

  // LTR, paddingLeft 10: left = 6 + 10 on Left; Start untouched.
  {
    auto style = slotsWith({{Slot::Left, Value::points(10)}});
    auto writes = resolveSafeAreaEdges(style, insets, all, false, false);
    expect(setTo(writes, Slot::Left, 16) && setTo(writes, Slot::Right, 8) && setTo(writes, Slot::Top, 47) && setTo(writes, Slot::Bottom, 34), "LTR paddingLeft");
    expect(untouched(writes, Slot::Start) && untouched(writes, Slot::End), "LTR paddingLeft leaves Start/End");
  }
  // LTR, paddingStart 10: Start wins over Left in LTR, so it is the own value; it is folded into Left and cleared.
  {
    auto style = slotsWith({{Slot::Start, Value::points(10)}, {Slot::Left, Value::points(99)}});
    auto writes = resolveSafeAreaEdges(style, insets, all, false, false);
    expect(setTo(writes, Slot::Left, 16) && cleared(writes, Slot::Start), "LTR paddingStart folds into Left");
    auto laid = afterLayout(style, writes, false);
    expect(physical(laid, true, false) == Value::points(16) && physical(laid, false, false) == Value::points(8), "LTR paddingStart physical edges");
  }
  // RTL without the swap, paddingStart 10: Start is the physical right.
  {
    auto style = slotsWith({{Slot::Start, Value::points(10)}});
    auto writes = resolveSafeAreaEdges(style, insets, all, true, false);
    expect(setTo(writes, Slot::Left, 6) && setTo(writes, Slot::Right, 18) && cleared(writes, Slot::Start), "RTL paddingStart");
    auto laid = afterLayout(style, writes, false);
    expect(physical(laid, true, true) == Value::points(6) && physical(laid, false, true) == Value::points(18), "RTL paddingStart physical edges");
  }
  // RTL + swap, paddingLeft 10: React Native reads Left as Start (the physical right); the inset of the physical left
  // lands on End, the physical left, not on the right.
  {
    auto style = slotsWith({{Slot::Left, Value::points(10)}});
    auto writes = resolveSafeAreaEdges(style, insets, all, true, true);
    expect(cleared(writes, Slot::Left) && setTo(writes, Slot::End, 6) && setTo(writes, Slot::Start, 18), "RTL+swap paddingLeft");
    auto laid = afterLayout(style, writes, true);
    expect(physical(laid, true, true) == Value::points(6) && physical(laid, false, true) == Value::points(18), "RTL+swap paddingLeft physical edges");
    // The node reads its props' style every time, so the writes are the same each pass; the swap must move nothing in
    // what they produce, or every clone would differ from the node's current style and be dirtied again.
    expect(afterLayout(style, writes, true) == afterLayout(style, writes, false), "RTL+swap is a fixed point");
    // Fixed point: after the swap the written style has nothing left to move.
    expect(!at(laid, Slot::Left).isDefined() && !at(laid, Slot::Right).isDefined(), "RTL+swap leaves no Left/Right for the swap");
  }
  // RTL + swap, paddingStart 10: Start is the physical right.
  {
    auto style = slotsWith({{Slot::Start, Value::points(10)}});
    auto writes = resolveSafeAreaEdges(style, insets, all, true, true);
    expect(setTo(writes, Slot::End, 6) && setTo(writes, Slot::Start, 18) && untouched(writes, Slot::Left), "RTL+swap paddingStart");
    auto laid = afterLayout(style, writes, true);
    expect(physical(laid, true, true) == Value::points(6) && physical(laid, false, true) == Value::points(18), "RTL+swap paddingStart physical edges");
  }
  // RTL app with the swap, but the view's own direction is LTR: React Native still swaps every node, then Yoga resolves
  // Start as the left. The physical left goes to Start, and the result is a fixed point (nothing for the swap to move).
  {
    auto style = slotsWith({{Slot::Left, Value::points(10)}});
    auto writes = resolveSafeAreaEdges(style, insets, all, false, true);
    expect(cleared(writes, Slot::Left) && setTo(writes, Slot::Start, 16) && setTo(writes, Slot::End, 8), "RTL app + swap, own LTR");
    auto laid = afterLayout(style, writes, true);
    expect(physical(laid, true, false) == Value::points(16) && physical(laid, false, false) == Value::points(8), "RTL app + swap, own LTR physical edges");
    expect(afterLayout(style, writes, true) == afterLayout(style, writes, false), "RTL app + swap, own LTR is a fixed point");
  }
  // `off` edges are never touched, whatever the style holds (a percentage stays a percentage).
  {
    auto style = slotsWith({{Slot::Top, Value{Value::Kind::Percent, 10}}, {Slot::Horizontal, Value::points(4)}});
    const Modes onlyBottom{EdgeMode::Off, EdgeMode::Off, EdgeMode::Additive, EdgeMode::Off};
    auto writes = resolveSafeAreaEdges(style, insets, onlyBottom, false, false);
    expect(untouched(writes, Slot::Top) && untouched(writes, Slot::Left) && untouched(writes, Slot::Right) && untouched(writes, Slot::Horizontal), "off edges untouched");
    expect(setTo(writes, Slot::Bottom, 34), "bottom alone");
  }
  // Percentages and auto read as 0 on an applied edge; the axis and `all` are the fallbacks.
  {
    auto style = slotsWith({{Slot::Top, Value{Value::Kind::Percent, 10}}, {Slot::Bottom, Value{Value::Kind::Auto, 0}}, {Slot::All, Value::points(3)}});
    auto writes = resolveSafeAreaEdges(style, insets, all, false, false);
    expect(setTo(writes, Slot::Top, 47) && setTo(writes, Slot::Bottom, 34) && setTo(writes, Slot::Left, 9) && setTo(writes, Slot::Right, 11), "percent/auto as 0, all as fallback");
  }
  // maximum takes the larger.
  {
    const Modes max{EdgeMode::Maximum, EdgeMode::Maximum, EdgeMode::Maximum, EdgeMode::Maximum};
    auto style = slotsWith({{Slot::Top, Value::points(60)}, {Slot::Bottom, Value::points(20)}});
    auto writes = resolveSafeAreaEdges(style, insets, max, false, false);
    expect(setTo(writes, Slot::Top, 60) && setTo(writes, Slot::Bottom, 34) && setTo(writes, Slot::Left, 6), "maximum");
  }
  expect(edgeModeFrom("additive", 8) == EdgeMode::Additive && edgeModeFrom("maximum", 7) == EdgeMode::Maximum && edgeModeFrom("", 0) == EdgeMode::Off && edgeModeFrom("bogus", 5) == EdgeMode::Off, "edge modes");

  if (failures == 0) std::printf("safe-area edges: PASS\n");
  return failures == 0 ? EXIT_SUCCESS : EXIT_FAILURE;
}

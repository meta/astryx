// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native slider's accessibility (controls/AstryxNativeSlider.mm): the UISlider is the one element, adjustable, with
// the props' label and value words, and an increment moves by `axStep`; the host view around it is not an element.
// React Native's view answers `isAccessibilityElement` with its content view's, so without the host's own answer the
// host became an "Other" with a borrowed label and no value, hiding the slider from VoiceOver (MediaScrubber's position
// read as 'Other' 'Position').
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#import "AstryxNativeSlider.h"
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

using namespace facebook::react;

@interface AstryxNativeSliderAccessibilityTests : XCTestCase
@end

@implementation AstryxNativeSliderAccessibilityTests

/** A MediaScrubber's slider: 0…180 s at 12 s, "0:12 of 3:00", 15 s per adjustment. */
- (AstryxNativeSlider *)scrubber
{
  AstryxNativeSlider *view = [[AstryxNativeSlider alloc] initWithFrame:CGRectMake(0, 0, 320, 34)];
  auto props = std::make_shared<AstryxNativeSliderProps>();
  props->value = 12;
  props->minimumValue = 0;
  props->maximumValue = 180;
  props->axLabel = "Position";
  props->axValueText = "0:12 of 3:00";
  props->axStep = 15;
  [view updateProps:props oldProps:std::make_shared<const AstryxNativeSliderProps>()];
  return view;
}

- (UISlider *)sliderOf:(UIView *)view
{
  for (UIView *subview in view.subviews) {
    if ([subview isKindOfClass:UISlider.class]) return (UISlider *)subview;
    UISlider *inner = [self sliderOf:subview];
    if (inner != nil) return inner;
  }
  return nil;
}

- (void)testTheHostIsNotAnElementAndBorrowsNoLabel
{
  AstryxNativeSlider *view = [self scrubber];
  XCTAssertFalse(view.isAccessibilityElement, @"the host stays a container, so VoiceOver reaches the slider");
  XCTAssertNil(view.accessibilityLabel, @"no label borrowed from the slider (the old 'Other' 'Position')");
}

- (void)testTheSliderIsTheAdjustableElementWithTheValueWords
{
  UISlider *slider = [self sliderOf:[self scrubber]];
  XCTAssertNotNil(slider);
  XCTAssertTrue(slider.isAccessibilityElement);
  XCTAssertTrue((slider.accessibilityTraits & UIAccessibilityTraitAdjustable) != 0);
  XCTAssertEqualObjects(slider.accessibilityLabel, @"Position");
  XCTAssertEqualObjects(slider.accessibilityValue, @"0:12 of 3:00");
}

- (void)testADisabledSliderStaysTheElementAndSaysNotEnabled
{
  AstryxNativeSlider *view = [self scrubber];
  auto props = std::make_shared<AstryxNativeSliderProps>();
  props->value = 12;
  props->maximumValue = 180;
  props->axStep = 15;
  props->enabled = false;
  [view updateProps:props oldProps:std::make_shared<const AstryxNativeSliderProps>()];
  UISlider *slider = [self sliderOf:view];
  XCTAssertTrue(slider.isAccessibilityElement);
  XCTAssertTrue((slider.accessibilityTraits & UIAccessibilityTraitAdjustable) != 0);
  XCTAssertTrue((slider.accessibilityTraits & UIAccessibilityTraitNotEnabled) != 0);
  [slider accessibilityIncrement];
  XCTAssertEqualWithAccuracy(slider.value * 180.0, 12.0, 1e-3, @"a disabled slider does not move");
}

/**
 * One increment is one step, also through the controlled round trip: the caller's value comes back as props (the echo of
 * the increment's own report) and the next increment starts from it. A double apply (the step applied twice, or the echo
 * taken as another step) lands on 42 or 57 instead of 27, then 72 instead of 42.
 */
- (void)testEachIncrementIsExactlyOneStepThroughTheEcho
{
  AstryxNativeSlider *view = [self scrubber];
  UISlider *slider = [self sliderOf:view];
  [slider accessibilityIncrement];
  XCTAssertEqualWithAccuracy(slider.value * 180.0, 27.0, 1e-3, @"12 s + one 15 s step");
  auto echo = std::make_shared<AstryxNativeSliderProps>();
  echo->value = 27;
  echo->maximumValue = 180;
  echo->axLabel = "Position";
  echo->axValueText = "0:27 of 3:00";
  echo->axStep = 15;
  [view updateProps:echo oldProps:std::make_shared<const AstryxNativeSliderProps>()];
  XCTAssertEqualWithAccuracy(slider.value * 180.0, 27.0, 1e-3, @"the echo moves nothing");
  [slider accessibilityIncrement];
  XCTAssertEqualWithAccuracy(slider.value * 180.0, 42.0, 1e-3, @"27 s + one 15 s step");
}

- (void)testAnIncrementMovesByTheAccessibilityStep
{
  UISlider *slider = [self sliderOf:[self scrubber]];
  [slider accessibilityIncrement];
  XCTAssertEqualWithAccuracy(slider.value * 180.0, 27.0, 1e-3, @"12 s + 15 s");
  [slider accessibilityDecrement];
  [slider accessibilityDecrement];
  XCTAssertEqualWithAccuracy(slider.value * 180.0, 0.0, 1e-3, @"clamped at the start");
}

@end

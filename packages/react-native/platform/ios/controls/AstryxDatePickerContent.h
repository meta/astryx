// Copyright (c) Meta Platforms, Inc. and affiliates.

// The UIKit half of the date picker as Objective-C sees it: the UIDatePicker or the pill. AstryxDatePickerView.swift
// implements every selector here (`@objc(AstryxDatePickerContentView)`); AstryxDatePicker.mm reaches the class by name
// (AstryxDatePickerContentViewClass) instead of importing the generated -Swift.h: the Swift package compiles the Swift
// sources as a target of their own, and an Objective-C++ translation unit cannot import a Swift target's header there.
// The XCTest AstryxSwiftBridgeTests holds the Swift class to this protocol (every selector, every property).
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@protocol AstryxDatePickerContent <NSObject>

@property (nonatomic, copy) NSString *mode;
@property (nonatomic, copy) NSString *pickerStyle;
@property (nonatomic, copy) NSString *value;
@property (nonatomic, copy) NSString *minimumValue;
@property (nonatomic, copy) NSString *maximumValue;
@property (nonatomic, copy) NSString *localeIdentifier;
@property (nonatomic) NSInteger firstWeekday;
@property (nonatomic) NSInteger minuteInterval;
@property (nonatomic, copy) NSString *hourCycle;
@property (nonatomic, copy) NSString *pillTitle;
@property (nonatomic) BOOL pillIsPlaceholder;
@property (nonatomic) BOOL pickerEnabled;
@property (nonatomic, strong, nullable) UIColor *pickerTint;
@property (nonatomic, copy) NSString *colorScheme;
@property (nonatomic, copy) NSString *pickerAccessibilityLabel;
@property (nonatomic, copy) NSString *pickerAccessibilityHint;

@property (nonatomic, copy, nullable) void (^onValueChange)(NSString *value);
@property (nonatomic, copy, nullable) void (^onPillPress)(void);
@property (nonatomic, copy, nullable) void (^onEditingChange)(BOOL isEditing);
@property (nonatomic, copy, nullable) void (^onPickerSize)(CGSize size);

/// Applies the properties set since the last call to the control.
- (void)apply;
/// Back to a fresh state (Fabric recycles component views).
- (void)reset;

@end

/// The Swift class (a UIView), by name; nil when the controls capability's Swift half is not linked.
static inline Class _Nullable AstryxDatePickerContentViewClass(void)
{
  return NSClassFromString(@"AstryxDatePickerContentView");
}

NS_ASSUME_NONNULL_END

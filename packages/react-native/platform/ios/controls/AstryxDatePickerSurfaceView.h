// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDatePickerSurfaceView: the date picker's UIKit half, free of any engine (AstryxDatePicker.mm describes the
// behaviour). It adopts the generated AstryxDatePickerHost: an engine sets the changed props, then calls didUpdateProps
// once per update; the view's events go to `eventSink`. It owns one AstryxDatePickerContentView (the UIDatePicker or the
// pill, AstryxDatePickerView.swift, reached by name) and fills its bounds with it.
#import <UIKit/UIKit.h>

#import "AstryxDatePickerHost.h"

NS_ASSUME_NONNULL_BEGIN

@interface AstryxDatePickerSurfaceView : UIView <AstryxDatePickerHost>

/**
 * `pickerTint` as a UIColor, for an engine whose colours may be dynamic. It replaces what the seam's `pickerTint` set;
 * the seam's 0xRRGGBBAA colour sets a static UIColor.
 */
@property (nonatomic, copy, nullable) UIColor *pickerTintUIColor;
/** `appearance.accent` as a UIColor, likewise: it replaces the accent the seam's `appearance` record set. */
@property (nonatomic, copy, nullable) UIColor *appearanceAccentUIColor;

/** Whether the picker's Swift half is linked (a binary without it shows an empty view rather than crash). */
@property (nonatomic, readonly) BOOL hasContent;

/** Back to a fresh view's state (recycling): the next props rebuild it. */
- (void)prepareForReuse;

@end

NS_ASSUME_NONNULL_END

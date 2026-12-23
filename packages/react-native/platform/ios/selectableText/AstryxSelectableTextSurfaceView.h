// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSelectableTextSurfaceView: the selectable text's UIKit half, free of any engine
// (AstryxSelectableTextSurfaceView.mm describes the behaviour). It adopts the generated AstryxSelectableTextHost: an
// engine sets the changed props, then calls didUpdateProps once per update; the view's events go to `eventSink`.
#import <UIKit/UIKit.h>

#import "AstryxSelectableTextHost.h"

NS_ASSUME_NONNULL_BEGIN

/** A run's face: family (nil: the system's), point size, CSS weight and style, and the Dynamic Type multiplier. */
typedef UIFont *_Nullable (^AstryxSelectableTextFontProvider)(NSString *_Nullable family, CGFloat size, NSString *_Nullable weight, NSString *_Nullable style, CGFloat multiplier);

@interface AstryxSelectableTextSurfaceView : UIView <AstryxSelectableTextHost, UITextViewDelegate>

/** The engine's faces (React Native's RCTFont); nil: AstryxSelectableTextSystemFont. Set before the first props. */
@property (nonatomic, copy, nullable) AstryxSelectableTextFontProvider fontProvider;

/** `selectionColor` as a UIColor, for an engine whose colours may be dynamic (it replaces the seam colour's). */
@property (nonatomic, copy, nullable) UIColor *selectionUIColor;

/** A block's frame in the text view's coordinates (what its accessibility element reads). */
- (CGRect)frameOfBlockAtIndex:(NSUInteger)index;
/** A range's frame in the text view's coordinates (text-input geometry). */
- (CGRect)frameOfRange:(NSRange)range;

@end

/** A run's face from UIKit alone: the system face or the named family, the CSS weight, `italic`, at size × multiplier. */
FOUNDATION_EXPORT UIFont *AstryxSelectableTextSystemFont(NSString *_Nullable family, CGFloat size, NSString *_Nullable weight, NSString *_Nullable style, CGFloat multiplier);

/**
 * The height `text` needs at `width`, as the view measures it: a TextKit 2 stack of its own with the view's container
 * settings (no line fragment padding, no insets). Usable on any thread; the view calls it off the main thread and gets
 * the height UITextView's sizeThatFits would give.
 */
FOUNDATION_EXPORT CGFloat AstryxSelectableTextMeasuredHeight(NSAttributedString *text, CGFloat width);

/**
 * Every block's frame in text-container coordinates from one walk over the TextKit 2 layout fragments: the blocks are
 * the paragraphs at `blockRanges` (UTF-16 ranges in order; the separator after a block belongs to no block), and a
 * block's frame is what a selection of the whole block highlights: the union of its lines' typographic heights (its
 * paragraph spacing left out), one line's own extent across, the container's width when the block wraps. A block
 * without lines gets CGRectZero. Linear in the blocks, whatever their offsets. (iOS 15 has no TextKit 2 text view: the view reads a
 * block's geometry when its element is asked for, one block at a time.)
 */
FOUNDATION_EXPORT NSArray<NSValue *> *AstryxSelectableTextBlockFrames(NSTextLayoutManager *layoutManager, NSArray<NSValue *> *blockRanges);

NS_ASSUME_NONNULL_END

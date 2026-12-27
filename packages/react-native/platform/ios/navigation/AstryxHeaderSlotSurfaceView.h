// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxHeaderSlotSurfaceView: a stack screen's header slot, free of any engine (AstryxHeaderSlotView.mm describes the
// behaviour). It is the view the navigation bar holds — the navigation item's title view (`title`) or a bar button's
// custom view (`left` / `right`) — and adopts the generated AstryxHeaderSlotHost: an engine sets the changed props, then
// calls didUpdateProps once per update.
//
// The engine mounts the slot's content inside this view (at its own frames, relative to this view's origin), gives it
// its laid-out size (-applyLayoutSize:), and hands the slot to its screen (AstryxStackScreenSurfaceView
// -addHeaderSlot:). Where the bar shows the content is the engine's to report to its own layout (press regions): this
// view tells it when that may have moved (`placementDidChange`) and, synchronously, when a touch is about to reach the
// content (`willReceiveTouch`).
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxHeaderSlotHost.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxHeaderSlotSurfaceView;

/** Told when a slot's kind or size changes (the screen's bar chrome rebuilds the title view or custom item). */
@protocol AstryxHeaderSlotOwner <NSObject>
- (void)headerSlotDidChange:(AstryxHeaderSlotSurfaceView *)slot;
@end

typedef NS_ENUM(NSInteger, AstryxHeaderSlotKind) {
  AstryxHeaderSlotKindTitle,
  AstryxHeaderSlotKindLeft,
  AstryxHeaderSlotKindRight,
};

@interface AstryxHeaderSlotSurfaceView : UIView <AstryxHeaderSlotHost>

/** `slot` as the bar's kind of place. */
@property (nonatomic, readonly) AstryxHeaderSlotKind kind;
/** The slot's laid-out size: its intrinsic content size, which the bar's Auto Layout reads. */
@property (nonatomic, readonly) CGSize contentSize;
@property (nonatomic, weak, nullable) id<AstryxHeaderSlotOwner> owner;

/** The slot's content laid out at `size`: YES when the size changed (the owner was told). */
- (BOOL)applyLayoutSize:(CGSize)size;

/** The bar or the screen laid out again: where the bar shows the content may have moved. */
- (void)setNeedsContentOffset;

/** Called when the bar may have moved this view (its frame, centre or window changed; -setNeedsContentOffset). */
@property (nonatomic, copy, nullable) void (^placementDidChange)(void);
/** Called synchronously when a touch is about to reach the content (the bar can move it without moving this view). */
@property (nonatomic, copy, nullable) void (^willReceiveTouch)(void);

@end

NS_ASSUME_NONNULL_END

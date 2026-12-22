// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabsHostSurfaceView: the iOS tabs host (the navigation design §3.4, host contract §3.6), free of any engine
// (AstryxTabsHostSurfaceView.mm describes the behaviour). It owns a UITabBarController and adopts the generated
// AstryxTabsHostHost: an engine sets the changed props, then calls didUpdateProps once per update; the events go to
// `eventSink`.
//
// The engine places this view (the tab bar controller's view fills it), hands it its tabs and its accessory in its own
// child order (-insertScreen:atChildIndex:, -insertAccessory:atChildIndex:, AstryxTabScreenSurfaceView and
// AstryxTabAccessorySurfaceView), brackets each batch of view-tree changes with -beginContentChanges /
// -endContentChanges (the tabs are never rebuilt inside a batch; the end syncs once) and calls -tearDown when it deletes
// the host.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxTabsHostHost.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxTabScreenSurfaceView;
@class AstryxTabAccessorySurfaceView;

@interface AstryxTabsHostSurfaceView : UIView <AstryxTabsHostHost>
/** A tab joined at `index` in the engine's child order (tabs and the accessory, as the engine counts them). */
- (void)insertScreen:(AstryxTabScreenSurfaceView *)screen atChildIndex:(NSInteger)index;
- (void)removeScreen:(AstryxTabScreenSurfaceView *)screen;
/** The accessory joined at `index` in the engine's child order, or left. */
- (void)insertAccessory:(AstryxTabAccessorySurfaceView *)accessory atChildIndex:(NSInteger)index;
- (void)removeAccessory:(AstryxTabAccessorySurfaceView *)accessory;
/** A batch of the engine's view-tree changes begins / ends (the end refreshes the tabs, rebuilds them once and syncs the accessory). */
- (void)beginContentChanges;
- (void)endContentChanges;
/** The engine deleted the host: the containment, the tabs and the accessory go. */
- (void)tearDown;
/** The engine's UIKit colours for the bar's tints, set after the seam's (they may be dynamic); a seam colour replaces them. */
- (void)setActiveTintUIColor:(nullable UIColor *)active inactiveTintUIColor:(nullable UIColor *)inactive;

/** A tab's button data (title, image, badge, accessibility) or its kind of view controller changed. */
- (void)tabScreenDidChange:(AstryxTabScreenSurfaceView *)screen;
/** Runs `block` after the next tabs rebuild (at the end of the current batch, else on the next main-queue turn). */
- (void)afterNextSync:(dispatch_block_t)block;
/** The accessory's content changed size (below iOS 26 the docked accessory's height is the tabs' extra safe area). */
- (void)accessoryDidChange:(AstryxTabAccessorySurfaceView *)accessory;
/** The accessory's `isChromeHidden` changed (iOS 26: the host removes or restores the UITabAccessory around the same view). */
- (void)accessoryChromeDidChange:(AstryxTabAccessorySurfaceView *)accessory;
/** UIKit already holds the screen's current controller (its UITab's provider handed it out, or the classic tab bar holds
 *  it), selected or not: replacing that controller would replace the screen's tab. */
- (BOOL)holdsControllerOf:(AstryxTabScreenSurfaceView *)screen;
@end

NS_ASSUME_NONNULL_END

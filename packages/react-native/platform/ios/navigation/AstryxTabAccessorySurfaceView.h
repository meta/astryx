// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabAccessorySurfaceView: the tabs host's bottom accessory, free of any engine (AstryxTabAccessorySurfaceView.mm
// describes the behaviour). It is the view the tabs host hands to UIKit (iOS 26: a UITabAccessory's content view; below:
// the view docked above the tab bar) and adopts the generated AstryxTabAccessoryHost: an engine sets the changed props,
// then calls didUpdateProps once per update; the placement goes to `eventSink`.
//
// The engine mounts the accessory's content inside this view at (0, 0), lays it out at the size `layoutHandler` reports,
// hands the accessory to the tabs host (AstryxTabsHostSurfaceView -insertAccessory:atChildIndex:) and calls
// -releaseContent when it deletes the accessory.
#import <UIKit/UIKit.h>

#import <AstryxPlatform/AstryxTabAccessoryHost.h>

NS_ASSUME_NONNULL_BEGIN

@class AstryxTabAccessorySurfaceView;
@class AstryxTabsHostSurfaceView;

/** The layout the engine gives the accessory's content. */
@protocol AstryxTabAccessoryLayoutHandler <NSObject>
/** The accessory laid out: its content lays out at `size` (positive). YES when that changed the engine's layout. */
- (BOOL)tabAccessory:(AstryxTabAccessorySurfaceView *)accessory layoutAtSize:(CGSize)size;
@end

@interface AstryxTabAccessorySurfaceView : UIView <AstryxTabAccessoryHost>
@property (nonatomic, weak, nullable) AstryxTabsHostSurfaceView *host;
@property (nonatomic, weak, nullable) id<AstryxTabAccessoryLayoutHandler> layoutHandler;
/** How often this view left its window (a touch or drag in it ends then); tests read it. */
@property (nonatomic, readonly) NSUInteger windowDetachCount;
/** The engine's layout changed (its state arrived): the size is reported again. */
- (void)layoutMayHaveChanged;
/** The placement is read again (the engine can deliver events now, or the trait changed). */
- (void)placementMayHaveChanged;
/** The engine deleted the accessory: its content leaves this view. */
- (void)releaseContent;
@end

NS_ASSUME_NONNULL_END

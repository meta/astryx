// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollOffsetSync: tells Fabric the content offset a reused React Native scroll view really draws.
//
// React Native 0.88's RCTScrollViewComponentView reports its offset to the shadow tree only while it holds a state.
// `prepareForRecycle` drops the state first and then resets the offset and the inset behaviour; a change UIKit makes to
// the offset between that point and the view's next `updateState:` (the reset itself, when the recycled view still sits
// under a navigation bar, or the automatic inset applied when it is reused) reaches no one. `updateState:` restores
// only a non-zero state offset, so the shadow tree keeps 0 while UIKit draws another offset until the person scrolls,
// and every `measure`/`measureInWindow` inside the list is off by the difference.
//
// The stack and tabs hosts call `AstryxReportStaleInsertedScrollOffsets` when a mount transaction ends: for each
// ScrollView the transaction inserted into a window on their surface whose drawn offset differs from the offset its
// inserted state holds, the scroll view reports its offset again through its own `scrollViewDidScroll:`, which writes
// the offset to its state and sends onScroll with the true offset when the scroll view's `scrollEventThrottle` allows
// it. A scroll view whose offset matches is left alone, and one that is in no window when its transaction ends is not
// checked. A host that is itself in no window (behind a full-screen presentation) checks nothing, so a scroll view
// inside a full-screen presentation that holds no stack or tabs host is not checked either. Remove this file and its
// two calls once React Native's `updateState:oldState:` reports a native offset that differs from a fresh state's (the
// upstream fix this works around).
#import <UIKit/UIKit.h>

#ifdef __cplusplus
#include <react/renderer/mounting/MountingTransaction.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * Whether `view` (an RCTScrollViewComponentView) draws a content offset other than `shadowOffset` (more than half a
 * point on either axis) while no touch, deceleration or zoom moves it; if so, it reports its offset again through its
 * own `scrollViewDidScroll:` and this returns YES. Any other view: NO. Main thread only.
 */
BOOL AstryxReportStaleScrollOffset(UIView *view, CGPoint shadowOffset);

/**
 * `AstryxReportStaleScrollOffset` for every ScrollView `transaction` inserted, with the offset its inserted state
 * holds. The scroll view is the one with the inserted tag and the inserted props object, in `host`'s window or another
 * window of its scene, so another runtime's scroll view with the same tag is never reported. Every host on a surface
 * observes the same transaction, so one transaction (address, surface and number) is handled once, by the first host
 * that asks. Returns how many scroll views reported again.
 */
NSInteger AstryxReportStaleInsertedScrollOffsets(const facebook::react::MountingTransaction &transaction, UIView *host);

NS_ASSUME_NONNULL_END
#endif

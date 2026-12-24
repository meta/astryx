// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollOffsetSync: tells Fabric the content offset a React Native scroll view really draws, when React Native's
// own path leaves the shadow tree with another one.
//
// React Native 0.88's RCTScrollViewComponentView reports its offset to the shadow tree only while it holds a state.
// `prepareForRecycle` drops the state first and then resets the offset and the inset behaviour; a change UIKit makes to
// the offset between that point and the view's next `updateState:` (the reset itself, when the recycled view still sits
// under a navigation bar, or the automatic inset applied when it is reused) reaches no one. `updateState:` restores
// only a non-zero state offset, so the shadow tree keeps 0 while UIKit draws another offset until the person scrolls,
// and every `measure`/`measureInWindow` inside the list is off by the difference.
//
// The shadow tree can also lose an offset the scroll view did report. A JavaScript commit that starts before the report
// lands lays out the ScrollView and makes a new state from the older data (ScrollViewShadowNode::updateStateIfNeeded);
// the commit then fails its revision check and runs again with that node, whose state was never the newest one, so
// state reconciliation keeps it. It commits after the report, as a state no newer than the reported one, and its mount
// puts the older offset back while UIKit keeps drawing the reported one. When the report mounted first, the update goes
// to a state that is not newer than the mounted one; when both mount in one transaction, the update goes from the state
// mounted before the report straight to the backed-out one, which keeps that state's offset.
//
// The stack and tabs hosts call `AstryxReportStaleMountedScrollOffsets` when a mount transaction ends: for each
// ScrollView the transaction inserted, and each ScrollView it updated to a state that is not newer than the state it
// replaced or that keeps the replaced state's offset, whose drawn offset differs from the offset that state holds, the
// scroll view reports its offset again through its own `scrollViewDidScroll:`, which writes the offset to its state and
// sends onScroll with the true offset when the scroll view's `scrollEventThrottle` allows it. A scroll view whose
// offset matches is left alone, and so is every update that moves the offset to a newer state (React Native's own
// reports). Whichever host handles the transaction, in a window or not (inside an app extension, only a host in a
// window handles it), the scroll view is looked for in every window of the connected scenes, then in the trees no
// window holds yet that hold a stack or tab screen or the host: a screen its stack puts in the window only at its next
// layout (the root of a stack that mounts inside a full-screen route being presented), a route still waiting to be
// presented, a tab that is not selected, a screen under the top one, a host behind a full-screen presentation. A scroll
// view in no window is compared there, before it reaches one; any move UIKit makes once it is in a window happens while
// it holds a state, so React Native reports it. A surface with no stack or tabs host is not checked, nor is a scroll
// view in a tree no window holds that has no stack or tab screen, nor, inside an app extension, an update while no
// stack or tabs host of its surface is in a window. Remove this file and its calls once React Native's
// `updateState:oldState:` reports a native offset that differs from a fresh state's and a retried commit cannot back
// out a newer state (the upstream fixes this works around).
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
 * holds, and every ScrollView it updated to a state whose revision is not newer than the replaced state's or whose
 * offset equals the replaced state's, with the offset that state holds. The scroll view is the one with the mutation's
 * tag and props object, in `host`'s window, another window of its scene or a window of another connected scene, else in
 * a tree no window holds that holds a tracked screen or `host`, so another runtime's scroll view with the same tag is
 * never reported. Every host on a surface observes the same transaction, so one transaction (address, surface and
 * number) is handled once, by the first host that asks, in a window or not (inside an app extension, which has no
 * shared application to list the scenes, by the first host in a window). Returns how many scroll views reported again.
 */
NSInteger AstryxReportStaleMountedScrollOffsets(const facebook::react::MountingTransaction &transaction, UIView *host);

/**
 * Tracks a stack or tab screen's view (weakly), so a scroll view in it is found while no window holds it. Main thread
 * only.
 */
void AstryxScrollOffsetSyncTrackScreen(UIView *screen);

NS_ASSUME_NONNULL_END
#endif

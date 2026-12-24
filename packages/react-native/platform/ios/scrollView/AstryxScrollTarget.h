// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollTarget: one router-free way for native views to name the scroll view they work with (shared
// with the native stack and tab hosts). A scroll view is named by its React `nativeID` (the library's
// `useChromeScroll()` returns that id to spread on any ScrollView, FlatList or SectionList); without an id, the nearest
// scroll view beside the asking view in the same screen. No navigation library is read. See AstryxScrollTarget.mm.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** Stateless lookups. Main thread only. */
@interface AstryxScrollTargetResolver : NSObject

/**
 * The scroll view a React view stands for: a scroll view component's own scroll view, else the first scroll view down
 * its first-child chain (a View with the nativeID around a list). Text views are never scroll targets.
 */
+ (nullable UIScrollView *)scrollViewOfView:(UIView *)view;

/**
 * Resolves from `view`: with a non-empty `nativeID`, the nearest React view carrying that nativeID that stands for a
 * scroll view; without one, the nearest vertical scroll view (a horizontal-only one only when no vertical one is found).
 * "Nearest": walking up from `view`'s parent to its view controller's root view (the screen), at each ancestor its other
 * branches depth first (never `view`'s own subtree), then the ancestor itself (a sticky header inside a list takes the
 * list). `owner` receives the React view whose nativeID matched (nil without an id). The fallback is best effort (see
 * AstryxScrollTarget); name the scroll view by `nativeID` where it matters.
 */
+ (nullable UIScrollView *)resolveNativeID:(nullable NSString *)nativeID fromView:(UIView *)view owner:(UIView *_Nullable *_Nullable)owner;

/**
 * Whether `scrollView`, found for the React view `owner` (the view that carried `nativeID`: the list itself, or a View
 * with the id around it) when `owner` had the React tag `ownerTag`, is still that target: `owner` still carries the id,
 * still holds `scrollView`, and has the same tag (a view the engine recycled for another list has a new one). No
 * window check (AstryxScrollTarget's `isLive` adds it). A host that resolves its own target uses this to decide whether
 * to look again.
 */
+ (BOOL)isScrollView:(nullable UIScrollView *)scrollView heldForOwner:(nullable UIView *)owner nativeID:(NSString *)nativeID ownerTag:(NSInteger)ownerTag;

/** Whether `found` (its React view's tag `tag`) is a change from the held `held` (`heldTag`): another scroll view, or the
 *  same one recycled for another list. */
+ (BOOL)isChangeFrom:(nullable UIScrollView *)held heldTag:(NSInteger)heldTag to:(UIScrollView *)found tag:(NSInteger)tag;

@end

/**
 * A tracked target for one native view (its host). The host keeps one, sets `nativeID` from its props, and calls:
 * - `setNeedsResolve` when it enters a window or its props change (resolves on the next main-queue turn, so a scroll
 *   view mounted later in the same transaction is found);
 * - `resolveIfNeeded` from `mountingTransactionDidMount:` after a transaction that inserted or removed views (or updated
 *   props while an id is set); it re-walks only while no live target is held: none yet, it left the window, or its view
 *   lost the nativeID (a list that remounted or was removed);
 * - `reset` when it leaves the window or is recycled (detach the host's own state there too: a scroll view that died
 *   first reports no previous).
 * `onChange` runs whenever the target changes (previous, next), so the host detaches from the old scroll view and
 * attaches to the new one.
 *
 * `nativeID` is the reliable route. The nearest-scroll-view fallback is best effort: an enclosing ScrollView that does
 * not scroll counts as vertical, and so does a horizontal list not laid out yet. The case no hook here sees: the TARGET
 * re-entering a window through UIKit alone (a tab switch or a pop that brings its page back, with no React transaction)
 * while the host stays put in its own window, or a target outside the host's screen. A native host that owns such
 * transitions calls `setNeedsResolve` from its own transition callbacks; a host that itself re-enters a window calls it
 * from `didMoveToWindow`.
 */
@interface AstryxScrollTarget : NSObject

- (instancetype)initWithHost:(UIView *)host onChange:(void (^)(UIScrollView *_Nullable previous, UIScrollView *_Nullable next))onChange NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
+ (instancetype)new NS_UNAVAILABLE;

/** The scroll view's nativeID; empty or nil: the nearest scroll view. Setting a different value drops the target and schedules a resolve. */
@property (nonatomic, copy, nullable) NSString *nativeID;
/** The scroll view held now (nil when none). */
@property (nonatomic, readonly, weak, nullable) UIScrollView *scrollView;
/** Whether the held scroll view is still in the host's window and (with an id) is still its target: the view that matched
 *  still carries the nativeID, still holds the scroll view and has the same React tag. */
@property (nonatomic, readonly) BOOL isLive;

- (void)setNeedsResolve;
- (void)resolveIfNeeded;
- (void)reset;

@end

NS_ASSUME_NONNULL_END

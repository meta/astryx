// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxScrollTarget: router-free scroll view resolution for native views (see AstryxScrollTarget.h). Used by
// AstryxScrollEdgeView; the native stack and tab hosts share it for large-title collapse and tab-bar
// minimize, so one `nativeID` names the page's scroll view for every piece of chrome.
//
// Lookup with an id: the nearest React view whose `nativeId` equals it (RCTViewComponentView) and that stands for a
// scroll view (an RCTScrollViewComponentView's own scroll view, else the first scroll view down its first-child chain).
// Without an id: the nearest vertical scroll view (a UIScrollView that is not a UITextView and not horizontal-only, i.e.
// not content wider than its bounds with no taller content; a list not laid out yet counts as vertical). "Nearest": the
// walk goes up from the host; at each ancestor it searches the ancestor's other branches depth first in subview order,
// then the ancestor itself (a bar inside a list's content, such as a sticky header, takes that list). A horizontal-only
// scroll view is taken only when no vertical one is found. The walk stops after the ancestor that is a view controller's
// view (the screen root), so a scroll view in another screen is never taken, and it never searches the host's own
// subtree (a bar's own horizontal scroller is not its target). Main thread only (asserted).
#import "AstryxScrollTarget.h"

#import <React/RCTAssert.h>
#import <React/RCTScrollViewComponentView.h>
#import <React/RCTViewComponentView.h>

static BOOL AstryxIsScrollTarget(UIView *view)
{
  return [view isKindOfClass:UIScrollView.class] && ![view isKindOfClass:UITextView.class];
}

/** Content wider than the bounds and none taller: a horizontal-only scroller (a carousel), not a page's list. */
static BOOL AstryxIsHorizontalOnly(UIScrollView *scrollView)
{
  CGSize content = scrollView.contentSize;
  CGSize bounds = scrollView.bounds.size;
  return content.width > bounds.width && content.height <= bounds.height;
}

static BOOL AstryxCarriesNativeID(UIView *view, NSString *nativeID)
{
  return [view isKindOfClass:RCTViewComponentView.class] && [((RCTViewComponentView *)view).nativeId isEqualToString:nativeID];
}

// BEGIN AstryxScrollTargetRule (pure C: packages/react-native/platform/src/__tests__/scrollTargetRule.test.ts compiles it)
/**
 * Whether a held target is still the target: the React view that matched the id (`owner`: the list itself, or a View
 * with the id around it) still carries the id, still holds the held scroll view, and has the React tag it had when
 * it was found. The engine recycles views: a list's view mounted again for another list keeps the object and gets a new
 * tag. A held target that is still live is never searched for again.
 */
static bool AstryxScrollTargetStillHeld(bool ownerCarriesID, bool ownerStandsForHeld, long foundTag, long ownerTag)
{
  return ownerCarriesID && ownerStandsForHeld && foundTag == ownerTag;
}

/** Whether a scroll view found again is a change from the held one: another view, or the same view under a React view
 *  with another tag (a recycled view, now another list's). */
static bool AstryxScrollTargetChanged(bool sameScrollView, long heldTag, long tag)
{
  return !sameScrollView || heldTag != tag;
}
// END AstryxScrollTargetRule

@implementation AstryxScrollTargetResolver

+ (BOOL)isScrollView:(UIScrollView *)scrollView heldForOwner:(UIView *)owner nativeID:(NSString *)nativeID ownerTag:(NSInteger)ownerTag
{
  if (scrollView == nil || owner == nil || nativeID.length == 0) return NO;
  return AstryxScrollTargetStillHeld(AstryxCarriesNativeID(owner, nativeID), [scrollView isDescendantOfView:owner], (long)ownerTag, (long)owner.tag);
}

+ (BOOL)isChangeFrom:(UIScrollView *)held heldTag:(NSInteger)heldTag to:(UIScrollView *)found tag:(NSInteger)tag
{
  return AstryxScrollTargetChanged(held == found, (long)heldTag, (long)tag);
}

+ (UIScrollView *)scrollViewOfView:(UIView *)view
{
  if ([view isKindOfClass:RCTScrollViewComponentView.class]) return ((RCTScrollViewComponentView *)view).scrollView;
  for (UIView *current = view; current != nil; current = current.subviews.firstObject) {
    if (AstryxIsScrollTarget(current)) return (UIScrollView *)current;
  }
  return nil;
}

/** Depth first under `root` (not `root` itself), skipping `skip` and `host`: the first view `match` accepts. */
+ (UIView *)search:(UIView *)root skipping:(UIView *)skip host:(UIView *)host match:(BOOL (^)(UIView *view))match
{
  NSMutableArray<UIView *> *stack = [NSMutableArray array];
  for (UIView *child in root.subviews.reverseObjectEnumerator) [stack addObject:child];
  while (stack.count > 0) {
    UIView *view = stack.lastObject;
    [stack removeLastObject];
    if (view == skip || view == host) continue;
    if (match(view)) return view;
    for (UIView *child in view.subviews.reverseObjectEnumerator) [stack addObject:child];
  }
  return nil;
}

/** Walks up from the host to the screen root: each ancestor's other branches, then the ancestor itself. */
+ (UIView *)nearestTo:(UIView *)host matching:(BOOL (^)(UIView *view))match
{
  UIView *came = host;
  for (UIView *ancestor = host.superview; ancestor != nil; came = ancestor, ancestor = ancestor.superview) {
    UIView *hit = [self search:ancestor skipping:came host:host match:match];
    if (hit != nil) return hit;
    if (match(ancestor)) return ancestor;
    if ([ancestor.nextResponder isKindOfClass:UIViewController.class]) break;
  }
  return nil;
}

+ (UIScrollView *)resolveNativeID:(NSString *)nativeID fromView:(UIView *)view owner:(UIView *__autoreleasing _Nullable *)owner
{
  RCTAssertMainQueue();
  if (owner != NULL) *owner = nil;
  if (nativeID.length == 0) {
    UIView *vertical = [self nearestTo:view
                              matching:^BOOL(UIView *candidate) {
                                return AstryxIsScrollTarget(candidate) && !AstryxIsHorizontalOnly((UIScrollView *)candidate);
                              }];
    if (vertical != nil) return (UIScrollView *)vertical;
    return (UIScrollView *)[self nearestTo:view matching:^BOOL(UIView *candidate) { return AstryxIsScrollTarget(candidate); }];
  }
  UIView *hit = [self nearestTo:view
                       matching:^BOOL(UIView *candidate) {
                         return AstryxCarriesNativeID(candidate, nativeID) && [AstryxScrollTargetResolver scrollViewOfView:candidate] != nil;
                       }];
  if (hit == nil) return nil;
  if (owner != NULL) *owner = hit;
  return [self scrollViewOfView:hit];
}

@end

@implementation AstryxScrollTarget {
  __weak UIView *_host;
  __weak UIScrollView *_scrollView;
  __weak UIView *_owner;
  NSInteger _ownerTag;
  void (^_onChange)(UIScrollView *_Nullable, UIScrollView *_Nullable);
  BOOL _resolveScheduled;
}

- (instancetype)initWithHost:(UIView *)host onChange:(void (^)(UIScrollView *_Nullable, UIScrollView *_Nullable))onChange
{
  if (self = [super init]) {
    _host = host;
    _onChange = [onChange copy];
    _nativeID = @"";
  }
  return self;
}

- (UIScrollView *)scrollView
{
  return _scrollView;
}

- (void)setNativeID:(NSString *)nativeID
{
  NSString *next = nativeID ?: @"";
  if ([next isEqualToString:_nativeID]) return;
  _nativeID = [next copy];
  [self reset];
  [self setNeedsResolve];
}

- (BOOL)isLive
{
  UIView *host = _host;
  UIScrollView *scrollView = _scrollView;
  if (host == nil || host.window == nil || scrollView == nil || scrollView.window != host.window) return NO;
  if (_nativeID.length > 0) {
    UIView *owner = _owner;
    if (owner == nil || owner.window != host.window) return NO;
    if (![AstryxScrollTargetResolver isScrollView:scrollView heldForOwner:owner nativeID:_nativeID ownerTag:_ownerTag]) return NO;
  }
  return YES;
}

- (void)setNeedsResolve
{
  if (_resolveScheduled) return;
  _resolveScheduled = YES;
  __weak AstryxScrollTarget *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxScrollTarget *strongSelf = weakSelf;
    if (strongSelf == nil) return;
    strongSelf->_resolveScheduled = NO;
    [strongSelf resolveIfNeeded];
  });
}

- (void)resolveIfNeeded
{
  RCTAssertMainQueue();
  UIView *host = _host;
  if (host == nil || host.window == nil || self.isLive) return;
  UIView *owner = nil;
  UIScrollView *found = [AstryxScrollTargetResolver resolveNativeID:_nativeID fromView:host owner:&owner];
  UIScrollView *previous = _scrollView;
  _owner = owner;
  _ownerTag = owner.tag;
  if (found == previous) return;
  _scrollView = found;
  _onChange(previous, found);
}

- (void)reset
{
  RCTAssertMainQueue();
  UIScrollView *previous = _scrollView;
  _scrollView = nil;
  _owner = nil;
  if (previous != nil) _onChange(previous, nil);
}

@end

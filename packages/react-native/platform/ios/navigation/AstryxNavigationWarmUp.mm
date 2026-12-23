// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxNavigationWarmUp: the navigation chrome's launch warm-up (iOS).
//
// At launch the first content mount transaction builds the native chrome — each stack's navigation controller, the
// search controller and its text field — and the commit that first shows the content lays the bars out (large title +
// stacked search); much of that cost is first use (class and Swift metadata, symbol images, files the search field
// reads), not the chrome itself. Before that transaction the main thread is mostly idle while JavaScript renders the
// first screen, but not entirely: until the root's first content the JavaScript thread keeps calling into it — it waits
// there for each main-queue module it creates and their constants, and the navigation root then awaits the launch's
// initial URL (React Native's Linking, a main-queue call) before it renders the screens. A step that runs then delays
// JavaScript by what is left of it (measured: all of the warm-up's ~40 ms main-thread time came back as a ~25 ms later
// first content render from JavaScript). So the warm-up waits for the root's first content (RCTContentDidAppear: the
// providers the root mounts before its screens; the initial-URL call JavaScript makes right after that mount is queued
// by then and goes first) and runs while JavaScript renders the screens, which need nothing from the main thread until
// their content transaction. It runs in short steps, one per main run loop idle pass (before React Native's own
// observers there, so a commit made during a step gets its event beat right after it), so the content transaction, when
// it comes, waits for one step at most; and
// it stops as soon as the first navigation host starts (the content transaction has begun: what is left would only add
// to it). A launch whose first content already holds the navigation hosts (no initial state to wait for) warms nothing.
// The steps: (1) pool what the first hosts take —
// the stacks' navigation controllers with their views loaded, a search controller with its text field — each created
// exactly as the host would create it and never configured beyond that; (2) lay out a throwaway, never-shown navigation
// controller whose page has the large title and the stacked search field, off screen, then let it go. Nothing the user
// sees changes; the first hosts start from objects in their initial state. (A tab bar controller is not warmed: by the
// content transaction the fonts it loads are warm from the text layout, and warming it early cost more than it saved.)
// The bars' first text-style font (UIKit's dynamic-type tables, ~15 ms on first use on the iOS 26.2 simulator) is loaded
// on a background queue as soon as the warm-up is scheduled — UIFont is thread-safe — so no main-queue step pays it.
//
// What to warm is the previous launch's record (what the first hosts and screens of that launch used, counted for a
// few seconds after the scene connects; the shell keeps it in one small file in the app's caches folder, so no navigation
// source reads a file and a purged cache only skips one warm-up): an app whose launch has no tabs or no search
// warms none; the first launch after an install warms nothing. A host that finds no pooled object creates its own.
//
// Two hosts, one process (a namespaced runtime beside the app's runtime): the pool holds controllers in their initial
// state, no host's data, so a project's host that takes one gets what it would have created; the record holds only
// chrome kinds and a count (scripts/host-state.json).
//
// Simulator evidence only; not a device or performance claim.
#import "AstryxNavigationWarmUp.h"

#import <os/log.h>

#import <React/RCTRootView.h>

/** How long after the scene connects the hosts' notes count for the next launch's record. */
static const NSTimeInterval AstryxNavigationLaunchWindow = 3.0;

static os_log_t AstryxWarmUpLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "navigation-warmup");
  });
  return log;
}

NSUInteger AstryxNavigationLaunchRecordEncode(AstryxNavigationLaunchChrome chrome, NSUInteger stacks)
{
  return (chrome & 0xFF) | (MIN(stacks, (NSUInteger)0xFF) << 8);
}

AstryxNavigationLaunchChrome AstryxNavigationLaunchRecordChrome(NSUInteger record)
{
  return (AstryxNavigationLaunchChrome)(record & 0xFF);
}

NSUInteger AstryxNavigationLaunchRecordStacks(NSUInteger record)
{
  return (record >> 8) & 0xFF;
}

/** The launch window is open (the shell scheduled the warm-up and the window has not closed). */
static BOOL gRecording;
static AstryxNavigationLaunchChrome gSeen;
static NSUInteger gSeenStacks;
/** A navigation host or screen has started (the first content transaction is under way): the warm-up stops. */
static BOOL gHostStarted;

void AstryxNavigationLaunchNote(AstryxNavigationLaunchChrome chrome)
{
  gHostStarted = YES;
  if (!gRecording) return;
  gSeen |= chrome;
  if (chrome & AstryxNavigationLaunchChromeStack) gSeenStacks++;
}

static UISearchController *gWarmSearch;

UISearchController *AstryxNavigationTakeWarmSearchController(void)
{
  UISearchController *search = gWarmSearch;
  gWarmSearch = nil;
  return search;
}

void AstryxNavigationWarmUpDrain(void)
{
  gWarmSearch = nil;
  AstryxStackHostDrainWarmControllers();
}

/** The scene's size for the rehearsal (any window scene; the screen's portrait size as a fallback). */
static CGSize AstryxWarmUpSize(void)
{
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if ([scene isKindOfClass:UIWindowScene.class]) {
      CGSize size = ((UIWindowScene *)scene).coordinateSpace.bounds.size;
      if (size.width > 0 && size.height > 0) return size;
    }
  }
  return CGSizeMake(402, 874);
}

/**
 * A never-shown navigation controller with the chrome's page (large title, stacked search) laid out once off screen (no
 * window, so no appearance callbacks, status bar or accessibility), then released: the bar's first layout pays its
 * first-use costs here instead of in the content commit.
 */
static void AstryxRehearseBar(AstryxNavigationLaunchChrome chrome)
{
  @autoreleasepool {
    UIViewController *page = [UIViewController new];
    page.navigationItem.title = @"Astryx";
    page.navigationItem.largeTitleDisplayMode = (chrome & AstryxNavigationLaunchChromeLargeTitle) ? UINavigationItemLargeTitleDisplayModeAlways
                                                                                                   : UINavigationItemLargeTitleDisplayModeNever;
    UISearchController *search = nil;
    if (chrome & AstryxNavigationLaunchChromeSearch) {
      search = [[UISearchController alloc] initWithSearchResultsController:nil];
      search.searchBar.placeholder = @"Search";
      page.navigationItem.searchController = search;
      page.navigationItem.hidesSearchBarWhenScrolling = NO;
      if (@available(iOS 16.0, *)) page.navigationItem.preferredSearchBarPlacement = UINavigationItemSearchBarPlacementStacked;
    }
    UINavigationController *navigation = [[UINavigationController alloc] initWithRootViewController:page];
    navigation.navigationBar.prefersLargeTitles = YES;
    CGSize size = AstryxWarmUpSize();
    navigation.view.frame = CGRectMake(0, 0, size.width, size.height);
    [navigation.view layoutIfNeeded];
    [navigation.navigationBar layoutIfNeeded];
    if (search != nil) [search.searchBar layoutIfNeeded];
    // Let go: the search controller leaves its item first (it belongs to one item at a time).
    page.navigationItem.searchController = nil;
  }
}

/** The warm-up's steps for a launch that used `chrome` with `stacks` stack hosts, in order (each a few ms). */
static NSArray<dispatch_block_t> *AstryxNavigationWarmUpSteps(AstryxNavigationLaunchChrome chrome, NSUInteger stacks)
{
  NSMutableArray<dispatch_block_t> *steps = [NSMutableArray array];
  if (!(chrome & AstryxNavigationLaunchChromeStack)) return steps;
  // (1) The objects the first hosts take, as they would create them: one step per controller.
  for (NSUInteger i = 1; i <= MIN(stacks, (NSUInteger)2); i++) {
    [steps addObject:^{
      AstryxStackHostWarmControllers(i);
    }];
  }
  if (chrome & AstryxNavigationLaunchChromeSearch) {
    [steps addObject:^{
      if (gWarmSearch != nil) return;
      UISearchController *search = [[UISearchController alloc] initWithSearchResultsController:nil];
      (void)search.searchBar.searchTextField;  // UIKit builds the field on first access (its images, its text system)
      gWarmSearch = search;
    }];
  }
  // (2) The bar's first layout, rehearsed off screen.
  [steps addObject:^{
    AstryxRehearseBar(chrome);
  }];
  return steps;
}

void AstryxNavigationWarmUpRun(AstryxNavigationLaunchChrome chrome, NSUInteger stacks)
{
  for (dispatch_block_t step in AstryxNavigationWarmUpSteps(chrome, stacks)) step();
}

void AstryxNavigationWarmUpRunOnIdlePasses(NSArray<dispatch_block_t> *steps, BOOL (^stop)(void))
{
  NSArray<dispatch_block_t> *queue = [steps copy];
  __block NSUInteger index = 0;
  CFAbsoluteTime start = CFAbsoluteTimeGetCurrent();
  // Order -1: before React Native's main run loop observers (order 0: the event beat that hands JavaScript its layout
  // events, the revision merge), so a commit JavaScript makes during a step gets its beat right after that step, before
  // the content transaction it queued (which runs in the same main-queue drain and holds the next idle pass back).
  CFRunLoopObserverRef observer = CFRunLoopObserverCreateWithHandler(
      kCFAllocatorDefault, kCFRunLoopBeforeWaiting, true, -1, ^(CFRunLoopObserverRef me, CFRunLoopActivity activity) {
        if (index >= queue.count || (stop != nil && stop())) {
          os_log_debug(AstryxWarmUpLog(), "warm-up: %lu of %lu steps in %.1f ms", (unsigned long)index, (unsigned long)queue.count,
                       (CFAbsoluteTimeGetCurrent() - start) * 1000.0);
          CFRunLoopObserverInvalidate(me);
          return;
        }
        queue[index++]();
        // One more pass: the next step (after whatever this one let queue up) without waiting for an outside wake.
        CFRunLoopWakeUp(CFRunLoopGetMain());
      });
  CFRunLoopAddObserver(CFRunLoopGetMain(), observer, kCFRunLoopCommonModes);
  CFRelease(observer);
  CFRunLoopWakeUp(CFRunLoopGetMain());
}

@implementation AstryxNavigationWarmUp

+ (void)scheduleLaunchWarmUpWithRecord:(NSUInteger)record save:(void (^)(NSUInteger))save
{
  static BOOL scheduled;
  if (scheduled || !NSThread.isMainThread) return;
  scheduled = YES;
  // This launch's record replaces the previous one when the launch window closes (none used: 0, the shell drops it).
  gRecording = YES;
  void (^keep)(NSUInteger) = [save copy];
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(AstryxNavigationLaunchWindow * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    gRecording = NO;
    NSUInteger next = AstryxNavigationLaunchRecordEncode(gSeen, gSeenStacks);
    if (next != record && keep != nil) keep(next);
  });
  AstryxNavigationLaunchChrome chrome = AstryxNavigationLaunchRecordChrome(record);
  NSUInteger stacks = AstryxNavigationLaunchRecordStacks(record);
  if (chrome == 0) return;
  NSArray<dispatch_block_t> *steps = AstryxNavigationWarmUpSteps(chrome, stacks);
  if (steps.count == 0) return;
  // The bars' text-style fonts, off the main thread, while JavaScript loads (the navigation bar's first one otherwise
  // costs its first step ~15 ms).
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    for (UIFontTextStyle style in @[ UIFontTextStyleLargeTitle, UIFontTextStyleHeadline, UIFontTextStyleBody ]) {
      (void)[UIFont preferredFontForTextStyle:style];
    }
  });
  // From the main thread's first idle pass after the root's first content (React Native posts it on the main queue after
  // that mount; JavaScript's initial-URL call is queued by then and goes first); given up once the first host has started
  // or the launch window has closed.
  static id contentObserver;
  contentObserver = [NSNotificationCenter.defaultCenter addObserverForName:RCTContentDidAppearNotification
                                                                    object:nil
                                                                     queue:nil
                                                                usingBlock:^(NSNotification *note) {
                                                                  [NSNotificationCenter.defaultCenter removeObserver:contentObserver];
                                                                  contentObserver = nil;
                                                                  AstryxNavigationWarmUpRunOnIdlePasses(steps, ^BOOL {
                                                                    return gHostStarted || !gRecording;
                                                                  });
                                                                }];
}

@end

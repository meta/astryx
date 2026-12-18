// Copyright (c) Meta Platforms, Inc. and affiliates.

// A long pull-down opened from a low anchor folds (iOS 26: the menu is taller than the room above the anchor, so UIKit
// lays it out in a scrolling platter and cuts the last visible row at the platter's bottom edge). Every row must stay
// inside the platter, whichever way the system menu host opens it.
//
// Reference: a stock UIKit pull-down button (UIButtonTypeSystem, showsMenuAsPrimaryAction) with the same menu at the
// same anchor. Each test captures the closed page, opens the menu the way the given path does, waits until the menu
// has settled (its views and the screen stop changing) and checks:
//   (1) pixels (authoritative): a band just below the platter shows no row content: no text-coloured pixel there that
//       differs from the closed page. The platter's edge comes from this run (the menu's list container, else the
//       changed region of the screen), never from a fixed number.
//   (2) the view tree: the folded row's visible frame (its frame cut by every clipping ancestor) ends at the platter's
//       bottom edge. This walks UIKit's private menu views, so it is skipped (not failed) when an iOS release no longer
//       has the expected structure, or when the menu does not fold on the run's device.
//
// Context: a report that the Social feed More menu's folded row drew past the platter (iOS
// 26.2) turned out to be the page's own text line, which sat exactly at the platter's bottom edge: its glyph
// bottoms showed just under the edge, butting against the clipped row. Below the edge the open frame's pixels matched
// the closed page's pixel for pixel, and UIKit's menu view and layer trees matched a stock button's. A plain page here
// keeps the band free of page content, so a real overdraw would show; comparing against the closed page keeps windows
// other hosted tests leave in the scene out of the count.
//
// Hosted (the menu needs an app window). Simulator evidence only; iOS 17.4+ (performPrimaryAction opens the pull-down).
#import <XCTest/XCTest.h>
#import <UIKit/UIKit.h>

#include <initializer_list>

#import <AstryxPlatform/AstryxMenuBuilder.h>
#import <AstryxPlatform/AstryxSystemMenu.h>
#import "../menu/AstryxSystemMenuSurfaceView.h"
#import <react/renderer/components/AstryxPlatformSpec/Props.h>

using namespace facebook::react;

@interface AstryxSystemMenuSurfaceView (FoldClipTesting)
- (void)presentMenu;
- (BOOL)prepareButtonMenu;
@end

/** The menu's UIKit half (AstryxSystemMenuSurfaceView), where its menu state, interaction and recognizers live. */
static AstryxSystemMenuSurfaceView *SurfaceOf(AstryxSystemMenu *menu)
{
  return [menu valueForKey:@"_surface"];
}

/** The Social feed More menu (the example app's social-feed PostMenu, place 'more'), as src/menu/toNative.ts sends it. */
static NSString *AstryxFoldMenuJSON(NSString *suffix)
{
  NSDictionary *(^action)(NSString *, NSString *, NSString *) = ^NSDictionary *(NSString *identifier, NSString *title, NSString *symbol) {
    NSMutableDictionary *row = [@{@"t" : @"action", @"id" : identifier, @"title" : title} mutableCopy];
    if (symbol != nil) row[@"image"] = symbol;
    return row;
  };
  NSMutableDictionary *report = [action(@"report", [@"Report Post…" stringByAppendingString:suffix], @"exclamationmark.triangle") mutableCopy];
  report[@"destructive"] = @YES;
  NSDictionary *root = @{
    @"children" : @[
      @{@"t" : @"menu", @"id" : @"react", @"title" : @"React", @"inline" : @YES, @"children" : @[
        action(@"like", @"Like", @"hand.thumbsup.fill"), action(@"love", @"Love", @"heart"), action(@"laugh", @"Laugh", @"face.smiling"),
        action(@"wow", @"Wow", @"sparkles"), action(@"sad", @"Sad", @"cloud.rain"), action(@"angry", @"Angry", @"flame"),
      ]},
      @{@"t" : @"menu", @"id" : @"mid", @"title" : @"", @"inline" : @YES, @"children" : @[
        action(@"save", @"Save Post", @"bookmark"), action(@"share", @"Share…", @"square.and.arrow.up"),
        action(@"copy", @"Copy Link", @"doc.on.doc"), action(@"profile", @"Go to Profile", @"person"),
      ]},
      @{@"t" : @"menu", @"id" : @"tail", @"title" : @"", @"inline" : @YES, @"children" : @[
        action(@"hide", @"Hide Post", @"eye.slash"), report,
      ]},
    ]
  };
  NSData *data = [NSJSONSerialization dataWithJSONObject:root options:0 error:nil];
  return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
}

/** The folded row: the last row a fold cuts (the menu's tail section). */
static NSString *const kFoldedRow = @"Hide Post";

/**
 * The Social feed's More anchor, placed the way the Social feed places it on a 402 × 874 pt screen ({362, 460}, 32 × 32: 40 pt
 * from the right edge, its top at 460/874 of the height), scaled to the run's screen so the menu folds on any device.
 */
static CGRect AstryxAnchorIn(CGRect bounds)
{
  return CGRectMake(CGRectGetMaxX(bounds) - 40, round(CGRectGetHeight(bounds) * 460.0 / 874.0), 32, 32);
}

/**
 * A tap on a pull-down lays the rows out top-down below the platter's top (the Social feed and the stock probe: React first,
 * the fold at the bottom); performPrimaryAction (the only way a test opens one) lets UIKit's automatic order put the
 * rows nearest the anchor first, which folds at the TOP instead (measured). The order is pinned so the fold is
 * where a tap puts it.
 */
static void AstryxPinTapOrder(UIButton *button)
{
  button.preferredMenuElementOrder = UIContextMenuConfigurationElementOrderFixed;
}

#pragma mark - Pixels

/** An RGBA8 copy of an image, for comparing two screens pixel by pixel. */
@interface AstryxFoldPixels : NSObject
@property (nonatomic, readonly) NSData *bytes;
@property (nonatomic, readonly) NSInteger width;
@property (nonatomic, readonly) NSInteger height;
@property (nonatomic, readonly) CGFloat scale;
@property (nonatomic, readonly) UIImage *image;
- (instancetype)initWithImage:(UIImage *)image;
- (const uint8_t *)pixelAtX:(NSInteger)x y:(NSInteger)y;
@end

@implementation AstryxFoldPixels

- (instancetype)initWithImage:(UIImage *)image
{
  if ((self = [super init])) {
    _image = image;
    CGImageRef cg = image.CGImage;
    _width = (NSInteger)CGImageGetWidth(cg);
    _height = (NSInteger)CGImageGetHeight(cg);
    _scale = image.size.width > 0 ? _width / image.size.width : 1;
    NSMutableData *buffer = [NSMutableData dataWithLength:_width * _height * 4];
    CGColorSpaceRef space = CGColorSpaceCreateDeviceRGB();
    CGContextRef context = CGBitmapContextCreate(buffer.mutableBytes, _width, _height, 8, _width * 4, space, kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
    CGContextDrawImage(context, CGRectMake(0, 0, _width, _height), cg);
    CGContextRelease(context);
    CGColorSpaceRelease(space);
    _bytes = buffer;
  }
  return self;
}

- (const uint8_t *)pixelAtX:(NSInteger)x y:(NSInteger)y
{
  return (const uint8_t *)_bytes.bytes + (y * _width + x) * 4;
}

@end

static BOOL AstryxSameSize(AstryxFoldPixels *a, AstryxFoldPixels *b)
{
  return a != nil && b != nil && a.width == b.width && a.height == b.height;
}

static int AstryxChannelDelta(const uint8_t *p, const uint8_t *q)
{
  return MAX(abs(p[0] - q[0]), MAX(abs(p[1] - q[1]), abs(p[2] - q[2])));
}

static void AstryxPixelSpan(AstryxFoldPixels *pixels, CGRect rect, NSInteger *x0, NSInteger *x1, NSInteger *y0, NSInteger *y1)
{
  CGFloat scale = pixels.scale;
  *x0 = MAX(0, (NSInteger)floor(CGRectGetMinX(rect) * scale));
  *x1 = MIN(pixels.width, (NSInteger)ceil(CGRectGetMaxX(rect) * scale));
  *y0 = MAX(0, (NSInteger)floor(CGRectGetMinY(rect) * scale));
  *y1 = MIN(pixels.height, (NSInteger)ceil(CGRectGetMaxY(rect) * scale));
}

/**
 * Pixels in `band` (points) that are text-like for the page's style (dark on light, light on dark) and differ from the
 * closed page: row content the open menu drew there.
 */
static NSUInteger AstryxRowPixels(AstryxFoldPixels *open, AstryxFoldPixels *closed, CGRect band, BOOL dark)
{
  NSInteger x0, x1, y0, y1;
  AstryxPixelSpan(open, band, &x0, &x1, &y0, &y1);
  BOOL compare = AstryxSameSize(open, closed);
  NSUInteger count = 0;
  for (NSInteger y = y0; y < y1; y++) {
    for (NSInteger x = x0; x < x1; x++) {
      const uint8_t *p = [open pixelAtX:x y:y];
      double luminance = (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255.0;
      if (!(dark ? luminance > 0.55 : luminance < 0.45)) continue;
      if (compare && AstryxChannelDelta(p, [closed pixelAtX:x y:y]) <= 8) continue;
      count++;
    }
  }
  return count;
}

/** Whether `rect` (points) is byte-identical in two captures of the same size. */
static BOOL AstryxSameRegion(AstryxFoldPixels *a, AstryxFoldPixels *b, CGRect rect)
{
  if (!AstryxSameSize(a, b)) return NO;
  NSInteger x0, x1, y0, y1;
  AstryxPixelSpan(a, rect, &x0, &x1, &y0, &y1);
  for (NSInteger y = y0; y < y1; y++) {
    if (x1 > x0 && memcmp([a pixelAtX:x0 y:y], [b pixelAtX:x0 y:y], (size_t)(x1 - x0) * 4) != 0) return NO;
  }
  return YES;
}

/**
 * The platter as the screen shows it, when the view tree has no answer: the longest run of rows in which most of the
 * changed region's width differs from the closed page by more than `threshold` (the platter's material covers its whole
 * width; a stray text line changes only a few pixels of a row). CGRectNull when nothing changed.
 */
static CGRect AstryxPixelPlatterAt(AstryxFoldPixels *open, AstryxFoldPixels *closed, int threshold)
{
  if (!AstryxSameSize(open, closed)) return CGRectNull;
  NSInteger width = open.width, height = open.height;
  NSInteger minX = width, maxX = -1;
  for (NSInteger y = 0; y < height; y++) {
    for (NSInteger x = 0; x < width; x++) {
      if (AstryxChannelDelta([open pixelAtX:x y:y], [closed pixelAtX:x y:y]) > threshold) {
        minX = MIN(minX, x);
        maxX = MAX(maxX, x);
      }
    }
  }
  if (maxX < minX) return CGRectNull;
  NSInteger span = maxX - minX + 1, bestStart = -1, bestLength = 0, runStart = -1;
  for (NSInteger y = 0; y <= height; y++) {
    NSInteger changed = 0;
    if (y < height) {
      for (NSInteger x = minX; x <= maxX; x++) {
        if (AstryxChannelDelta([open pixelAtX:x y:y], [closed pixelAtX:x y:y]) > threshold) changed++;
      }
    }
    BOOL platterRow = y < height && changed * 10 >= span * 6;
    if (platterRow && runStart < 0) runStart = y;
    if (!platterRow && runStart >= 0) {
      if (y - runStart > bestLength) {
        bestLength = y - runStart;
        bestStart = runStart;
      }
      runStart = -1;
    }
  }
  if (bestLength == 0) return CGRectNull;
  CGFloat scale = open.scale;
  return CGRectMake(minX / scale, bestStart / scale, span / scale, bestLength / scale);
}

/**
 * The pixel platter at the lowest change threshold that isolates it: an open menu can also shift the whole page by a
 * level or two (a measured run's light cases changed every pixel at > 2), so a region covering most of the screen is no
 * platter and the next threshold is tried. CGRectNull when none isolates one.
 */
static CGRect AstryxPixelPlatter(AstryxFoldPixels *open, AstryxFoldPixels *closed)
{
  CGFloat screenArea = open.width * open.height / (open.scale * open.scale);
  for (int threshold : {2, 8, 16, 32}) {
    CGRect rect = AstryxPixelPlatterAt(open, closed, threshold);
    if (CGRectIsNull(rect)) return CGRectNull;
    if (CGRectGetWidth(rect) * CGRectGetHeight(rect) < screenArea * 0.8) return rect;
  }
  return CGRectNull;
}

#pragma mark - The view tree

static void AstryxCollectViews(UIView *view, NSMutableArray<UIView *> *into)
{
  [into addObject:view];
  for (UIView *child in view.subviews) AstryxCollectViews(child, into);
}

/** `view`'s frame in its window, cut by every clipping ancestor (clipsToBounds or a layer mask). */
static CGRect AstryxVisibleRect(UIView *view)
{
  UIWindow *window = view.window;
  CGRect visible = [view convertRect:view.bounds toView:nil];
  for (UIView *up = view.superview; up != nil && up != window; up = up.superview) {
    if (up.clipsToBounds || up.layer.masksToBounds) visible = CGRectIntersection(visible, [up convertRect:up.bounds toView:nil]);
    if (up.layer.mask != nil) visible = CGRectIntersection(visible, [up convertRect:up.layer.mask.frame toView:nil]);
    if (up.maskView != nil) visible = CGRectIntersection(visible, [up convertRect:up.maskView.frame toView:nil]);
  }
  return visible;
}

/** The menu's list (the collection view holding `cell`), or nil. */
static UICollectionView *AstryxMenuList(UICollectionViewCell *cell)
{
  UIView *list = cell.superview;
  while (list != nil && ![list isKindOfClass:UICollectionView.class]) list = list.superview;
  return (UICollectionView *)list;
}

/** The platter: the list's container (the folded list's visible height; on the Social feed: 250 × 520 at y 62). */
static CGRect AstryxPlatterRect(UICollectionViewCell *cell)
{
  UIView *list = AstryxMenuList(cell);
  if (list.superview == nil) return CGRectNull;
  return [list.superview convertRect:list.superview.bounds toView:nil];
}

/** Whether any layer from `view` up to its window is still animating (the menu's open spring). */
static BOOL AstryxChainAnimating(UIView *view)
{
  for (UIView *up = view; up != nil; up = up.superview) {
    if (up.layer.animationKeys.count > 0) return YES;
  }
  return NO;
}

/** One line per ancestor of `view` (class, frame in window, clipping) for the run log. */
static NSString *AstryxAncestry(UIView *view)
{
  NSMutableString *out = [NSMutableString string];
  for (UIView *up = view; up != nil; up = up.superview) {
    CGRect rect = [up convertRect:up.bounds toView:nil];
    [out appendFormat:@"\n  %@ %@ clips=%d mask=%@ maskView=%@ radius=%.1f alpha=%.2f", NSStringFromClass(up.class), NSStringFromCGRect(rect),
                      up.clipsToBounds, up.layer.mask != nil ? NSStringFromClass(up.layer.mask.class) : @"-",
                      up.maskView != nil ? NSStringFromClass(up.maskView.class) : @"-", up.layer.cornerRadius, up.alpha];
  }
  return out;
}

@interface AstryxSystemMenuFoldClipHostedTests : XCTestCase
@end

@implementation AstryxSystemMenuFoldClipHostedTests {
  UIWindow *_window;
  UIViewController *_root;
  CGRect _anchor;
  NSMutableArray<UIButton *> *_menuButtons; // every button a test opened a menu from, closed in tearDown
}

/** The scene the test app shows: the foreground-active one when other hosted tests left more than one connected. */
static UIWindowScene *AstryxShownScene(void)
{
  UIWindowScene *best = nil;
  for (UIScene *candidate in UIApplication.sharedApplication.connectedScenes) {
    if (![candidate isKindOfClass:UIWindowScene.class]) continue;
    // ForegroundActive (0) < ForegroundInactive (1) < Background (2); Unattached (-1) last.
    NSInteger rank = candidate.activationState == UISceneActivationStateUnattached ? 99 : (NSInteger)candidate.activationState;
    NSInteger bestRank = best == nil ? 100 : (best.activationState == UISceneActivationStateUnattached ? 99 : (NSInteger)best.activationState);
    if (rank < bestRank) best = (UIWindowScene *)candidate;
  }
  return best;
}

- (void)setUp
{
  [super setUp];
  _menuButtons = [NSMutableArray array];
  UIWindowScene *scene = AstryxShownScene();
  NSLog(@"[fold-clip] scene=%@ state=%ld screen=%@ windows=%lu", scene, scene != nil ? (long)scene.activationState : -1L,
        NSStringFromCGRect(UIScreen.mainScreen.bounds), (unsigned long)scene.windows.count);
  _window = scene != nil ? [[UIWindow alloc] initWithWindowScene:scene] : [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
  _root = [UIViewController new];
  _root.view.backgroundColor = UIColor.systemBackgroundColor; // a plain page: any text-coloured pixel below the platter is a row
  _window.rootViewController = _root;
  [_window makeKeyAndVisible];
  [_window layoutIfNeeded];
  _anchor = AstryxAnchorIn(_window.bounds);
  // A menu an earlier test (or class) left open would answer for this one: wait for none.
  XCTAssertTrue([self waitFor:@"no menu from an earlier test" timeout:5 until:^BOOL {
    return [self menuCellTitled:kFoldedRow] == nil;
  }]);
}

- (void)tearDown
{
  for (UIButton *button in _menuButtons) [button.contextMenuInteraction dismissMenu];
  [self waitFor:@"menu closed" timeout:5 until:^BOOL {
    return [self menuCellTitled:kFoldedRow] == nil;
  }];
  _menuButtons = nil;
  _window.hidden = YES;
  [self waitFor:@"menu gone with its window" timeout:5 until:^BOOL {
    return [self menuCellTitled:kFoldedRow] == nil;
  }];
  _window = nil;
  [super tearDown];
}

/**
 * Runs the main run loop until `condition` holds (checked every 50 ms), through an expectation so XCTest reports the
 * wait; NO on timeout.
 */
- (BOOL)waitFor:(NSString *)what timeout:(NSTimeInterval)timeout until:(BOOL (^)(void))condition
{
  if (condition()) return YES;
  XCTestExpectation *met = [[XCTestExpectation alloc] initWithDescription:what];
  NSTimer *timer = [NSTimer scheduledTimerWithTimeInterval:0.05 repeats:YES block:^(NSTimer *t) {
    if (condition()) {
      [t invalidate];
      [met fulfill];
    }
  }];
  XCTWaiterResult result = [XCTWaiter waitForExpectations:@[ met ] timeout:timeout];
  [timer invalidate];
  return result == XCTWaiterResultCompleted;
}

/** Every view of every window in the scene (the menu lives in a window UIKit adds, or in the presenting one). */
- (NSArray<UIView *> *)allViews
{
  NSMutableArray<UIView *> *views = [NSMutableArray array];
  NSArray<UIWindow *> *windows = _window.windowScene.windows ?: @[ _window ];
  for (UIWindow *window in windows) AstryxCollectViews(window, views);
  return views;
}

/** The menu row cell whose label reads `title`, or nil. */
- (nullable UICollectionViewCell *)menuCellTitled:(NSString *)title
{
  for (UIView *view in [self allViews]) {
    if (![view isKindOfClass:UILabel.class] || ![((UILabel *)view).text isEqualToString:title]) continue;
    for (UIView *up = view.superview; up != nil; up = up.superview) {
      if ([up isKindOfClass:UICollectionViewCell.class]) return (UICollectionViewCell *)up;
    }
  }
  return nil;
}

/** Whether XCUIScreen captures work in this process (NO after one refusal: a simulator with no UI-testing grant). */
static BOOL gAstryxScreenCaptureRefused = NO;

/**
 * The whole screen as drawn: XCUIScreen when the simulator grants UI-testing actions, else every scene window
 * composited in level order. A simulator without the grant answers XCUIScreen with "Failed to get screenshot: Not
 * authorized for performing UI testing actions", which XCTest records as a failure of the test and then interrupts it
 * (a freshly created simulator does this: all seven cases failed there). That refusal is
 * an environment fact, not a menu result, so it is expected (non-strict) and the composite answers instead.
 */
- (AstryxFoldPixels *)screen
{
  __block UIImage *image = nil;
  Class screenClass = NSClassFromString(@"XCUIScreen");
  if (screenClass != Nil && !gAstryxScreenCaptureRefused) {
    XCTExpectedFailureOptions *options = [XCTExpectedFailureOptions nonStrictOptions];
    options.issueMatcher = ^BOOL(XCTIssue *issue) {
      NSString *text = issue.compactDescription;
      return [text rangeOfString:@"screenshot" options:NSCaseInsensitiveSearch].location != NSNotFound ||
          [text rangeOfString:@"UI testing" options:NSCaseInsensitiveSearch].location != NSNotFound;
    };
    XCTExpectFailureWithOptionsInBlock(@"this simulator grants no UI-testing screen capture; the window composite answers", options, ^{
      @try {
        id screen = [screenClass valueForKey:@"mainScreen"];
        id shot = [screen valueForKey:@"screenshot"];
        image = [shot valueForKey:@"image"];
      } @catch (NSException *exception) {
        NSLog(@"[fold-clip] XCUIScreen unavailable: %@", exception.reason);
      }
    });
    if (image == nil) {
      gAstryxScreenCaptureRefused = YES;
      NSLog(@"[fold-clip] screen capture: XCUIScreen refused; using the window composite from here on");
    }
  }
  if (image == nil) {
    NSArray<UIWindow *> *windows = [_window.windowScene.windows sortedArrayUsingComparator:^NSComparisonResult(UIWindow *a, UIWindow *b) {
      return a.windowLevel < b.windowLevel ? NSOrderedAscending : (a.windowLevel > b.windowLevel ? NSOrderedDescending : NSOrderedSame);
    }];
    UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithBounds:_window.bounds];
    image = [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) {
      for (UIWindow *window in windows) {
        if (!window.hidden) [window drawViewHierarchyInRect:window.bounds afterScreenUpdates:YES];
      }
    }];
  }
  return [[AstryxFoldPixels alloc] initWithImage:image];
}

- (void)attach:(UIImage *)image name:(NSString *)name
{
  XCTAttachment *attachment = [XCTAttachment attachmentWithImage:image];
  attachment.name = name;
  attachment.lifetime = XCTAttachmentLifetimeKeepAlways;
  [self addAttachment:attachment];
}

#pragma mark - Settling

/** The menu's geometry for one sample: the folded row's frame and the platter, in window points. */
- (NSString *)menuSample
{
  UICollectionViewCell *cell = [self menuCellTitled:kFoldedRow];
  if (cell == nil || cell.window == nil) return nil;
  if (AstryxChainAnimating(cell)) return nil;
  return [NSString stringWithFormat:@"%@ %@", NSStringFromCGRect([cell convertRect:cell.bounds toView:nil]), NSStringFromCGRect(AstryxPlatterRect(cell))];
}

/**
 * Waits until the open menu has settled: its row and platter hold the same frames with no layer animating for 300 ms,
 * then two screen captures in a row match (the material and shadow done fading in). Returns the settled screen.
 */
- (AstryxFoldPixels *)settledScreen:(NSString *)name
{
  __block NSString *last = nil;
  __block NSInteger steady = 0;
  BOOL treeSettled = [self waitFor:[name stringByAppendingString:@": menu views settled"] timeout:10 until:^BOOL {
    NSString *sample = [self menuSample];
    steady = (sample != nil && [sample isEqualToString:last]) ? steady + 1 : 0;
    last = sample;
    return steady >= 6;
  }];
  if (!treeSettled) NSLog(@"[fold-clip] %@ menu views never settled (last %@); settling on the screen alone", name, last);
  AstryxFoldPixels *previous = [self screen];
  CGRect whole = _window.bounds;
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:10];
  while (deadline.timeIntervalSinceNow > 0) {
    [self waitFor:@"next frame" timeout:0.25 until:^BOOL {
      return NO;
    }];
    AstryxFoldPixels *current = [self screen];
    if (AstryxSameRegion(previous, current, whole)) return current;
    previous = current;
  }
  NSLog(@"[fold-clip] %@ the screen kept changing for 10 s; checking the last capture", name);
  return previous;
}

#pragma mark - Checking

/**
 * Opens the menu with `open` from a captured closed page, waits until it has settled, and checks the folded row is
 * clipped inside the platter: on pixels (always), then in the view tree (skipped when the structure is not found).
 */
- (void)checkFold:(NSString *)name dark:(BOOL)dark open:(void (^)(void))open
{
  AstryxFoldPixels *closed = [self screen];
  open();
  BOOL opened = [self waitFor:[name stringByAppendingString:@": menu open"] timeout:10 until:^BOOL {
    return [self menuCellTitled:kFoldedRow] != nil;
  }];
  AstryxFoldPixels *shown = [self settledScreen:name];
  [self attach:closed.image name:[name stringByAppendingString:@"-closed"]];
  [self attach:shown.image name:name];

  UICollectionViewCell *cell = opened ? [self menuCellTitled:kFoldedRow] : nil;
  CGRect treePlatter = cell != nil ? AstryxPlatterRect(cell) : CGRectNull;
  CGRect pixelPlatter = AstryxPixelPlatter(shown, closed);
  NSLog(@"[fold-clip] %@ anchor=%@ tree-platter=%@ pixel-platter=%@", name, NSStringFromCGRect(_anchor), NSStringFromCGRect(treePlatter),
        NSStringFromCGRect(pixelPlatter));

  // (1) Pixels: the band under the platter, inset from its rounded corners, below its edge's antialiasing.
  CGRect platter = !CGRectIsNull(treePlatter) ? treePlatter : pixelPlatter;
  if (CGRectIsNull(platter)) {
    XCTFail(@"%@: the menu opened (no row in the view tree, no changed region on screen)", name);
    return;
  }
  CGRect band = CGRectMake(CGRectGetMinX(platter) + 24, CGRectGetMaxY(platter) + 2, CGRectGetWidth(platter) - 48, 18);
  if (!CGRectContainsRect(_window.bounds, band) || CGRectGetWidth(band) < 40) {
    XCTFail(@"%@: no band to check under the platter %@ (band %@ is off the screen)", name, NSStringFromCGRect(platter), NSStringFromCGRect(band));
    return;
  }
  NSUInteger bleed = AstryxRowPixels(shown, closed, band, dark);
  NSLog(@"[fold-clip] %@ band=%@ row-pixels=%lu (compared with the closed page: %d)", name, NSStringFromCGRect(band), (unsigned long)bleed,
        AstryxSameSize(shown, closed));
  XCTAssertEqual(bleed, 0u, @"%@: no row content draws below the platter (band %@)", name, NSStringFromCGRect(band));

  // (2) The view tree: UIKit's private menu views. Skipped when they are not what this test expects.
  if (cell == nil || AstryxMenuList(cell) == nil || CGRectIsNull(treePlatter)) {
    XCTSkip(@"%@: view-tree check skipped: no '%@' row cell inside a collection view in this iOS's menu (pixels checked above)", name, kFoldedRow);
  }
  CGRect frame = [cell convertRect:cell.bounds toView:nil];
  CGRect visible = AstryxVisibleRect(cell);
  NSLog(@"[fold-clip] %@ platter=%@ row=%@ visible=%@%@", name, NSStringFromCGRect(treePlatter), NSStringFromCGRect(frame), NSStringFromCGRect(visible),
        AstryxAncestry(cell));
  if (CGRectGetMaxY(frame) <= CGRectGetMaxY(treePlatter)) {
    XCTSkip(@"%@: view-tree check skipped: the menu does not fold on this device (row %@, platter %@)", name, NSStringFromCGRect(frame),
            NSStringFromCGRect(treePlatter));
  }
  XCTAssertLessThanOrEqual(CGRectGetMaxY(visible), CGRectGetMaxY(treePlatter) + 0.5, @"%@: the row's visible frame ends at the platter's edge", name);
}

- (void)setDark:(BOOL)dark
{
  _window.overrideUserInterfaceStyle = dark ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
  [_window layoutIfNeeded];
  [self waitFor:@"appearance applied" timeout:2 until:^BOOL {
    return self->_root.traitCollection.userInterfaceStyle == (dark ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight);
  }];
}

- (void)waitForButtonInWindow:(UIView *)view
{
  [view layoutIfNeeded];
  XCTAssertTrue([self waitFor:@"anchor in the window" timeout:3 until:^BOOL {
    return view.window != nil && !view.window.hidden && CGRectGetWidth(view.bounds) > 0;
  }]);
}

- (void)updateMenu:(AstryxSystemMenu *)view json:(NSString *)json previous:(Props::Shared &)previous
{
  auto props = std::make_shared<AstryxSystemMenuProps>();
  props->menu = std::string(json.UTF8String);
  props->trigger = AstryxSystemMenuTrigger::Tap;
  [view updateProps:props oldProps:previous];
  previous = props;
}

/** The host on the page at the anchor, as the library mounts it (a trigger child inside, the menu JSON set). */
- (AstryxSystemMenu *)astryxMenuWith:(Props::Shared &)previous
{
  AstryxSystemMenu *view = [[AstryxSystemMenu alloc] initWithFrame:_anchor];
  [_root.view addSubview:view];
  [self updateMenu:view json:AstryxFoldMenuJSON(@"") previous:previous];
  UIButton *button = [SurfaceOf(view) valueForKey:@"_button"];
  AstryxPinTapOrder(button);
  if (button != nil) [_menuButtons addObject:button];
  [self waitForButtonInWindow:view];
  return view;
}

#pragma mark - Reference: stock UIKit

- (UIButton *)stockButton:(UIButtonType)type on:(UIView *)page
{
  UIButton *button = [UIButton buttonWithType:type];
  button.frame = _anchor;
  if (type == UIButtonTypeSystem) [button setImage:[UIImage systemImageNamed:@"ellipsis"] forState:UIControlStateNormal];
  button.menu = AstryxMenuFromJSON(AstryxFoldMenuJSON(@""), nil);
  button.showsMenuAsPrimaryAction = YES;
  AstryxPinTapOrder(button);
  [page addSubview:button];
  [_menuButtons addObject:button];
  [self waitForButtonInWindow:button];
  return button;
}

- (void)runStockDark:(BOOL)dark
{
  if (@available(iOS 17.4, *)) {
    [self setDark:dark];
    UIButton *button = [self stockButton:UIButtonTypeSystem on:_root.view];
    [self checkFold:dark ? @"stock-dark" : @"stock-light" dark:dark open:^{
      [button performPrimaryAction];
    }];
  }
}

- (void)testStockPullDownClipsTheFoldedRowLight { [self runStockDark:NO]; }
- (void)testStockPullDownClipsTheFoldedRowDark { [self runStockDark:YES]; }

#pragma mark - The system menu host

- (void)runAstryxDark:(BOOL)dark
{
  if (@available(iOS 17.4, *)) {
    [self setDark:dark];
    Props::Shared previous;
    AstryxSystemMenu *view = [self astryxMenuWith:previous];
    [self checkFold:dark ? @"astryx-dark" : @"astryx-light" dark:dark open:^{
      [SurfaceOf(view) presentMenu];
    }];
  }
}

- (void)testSystemMenuClipsTheFoldedRowLight { [self runAstryxDark:NO]; }
- (void)testSystemMenuClipsTheFoldedRowDark { [self runAstryxDark:YES]; }

/** (a) A new `menu` while the folded menu is shown (updateVisibleMenuWithBlock:) keeps the row clipped. */
- (void)testAnUpdateWhileShownKeepsTheFoldedRowClipped
{
  if (@available(iOS 17.4, *)) {
    [self setDark:NO];
    __block Props::Shared previous; // the update below runs in the opening block
    AstryxSystemMenu *view = [self astryxMenuWith:previous];
    [self checkFold:@"astryx-update-while-shown" dark:NO open:^{
      [SurfaceOf(view) presentMenu];
      XCTAssertTrue([self waitFor:@"menu open before the update" timeout:10 until:^BOOL {
        return [self menuCellTitled:kFoldedRow] != nil;
      }]);
      [self settledScreen:@"astryx-update-while-shown (before the update)"];
      [self updateMenu:view json:AstryxFoldMenuJSON(@" ") previous:previous]; // a different JSON, the same rows
    }];
  }
}

/** (b) The real menu installed before the first opening (no placeholder swap) — the A/B arm for the swap. */
- (void)testAPrebuiltMenuClipsTheFoldedRow
{
  if (@available(iOS 17.4, *)) {
    [self setDark:NO];
    Props::Shared previous;
    AstryxSystemMenu *view = [self astryxMenuWith:previous];
    XCTAssertTrue([SurfaceOf(view) prepareButtonMenu]);
    UIButton *button = [SurfaceOf(view) valueForKey:@"_button"];
    [self checkFold:@"astryx-prebuilt" dark:NO open:^{
      [button performPrimaryAction];
    }];
  }
}

/** A stock button inside a full-screen presented controller (the Showcase apps' route) — the environment arm. */
- (void)testStockPullDownInAFullScreenPresentationClipsTheFoldedRow
{
  if (@available(iOS 17.4, *)) {
    [self setDark:NO];
    UIViewController *page = [UIViewController new];
    page.view.backgroundColor = UIColor.systemBackgroundColor;
    page.modalPresentationStyle = UIModalPresentationFullScreen;
    XCTestExpectation *shown = [self expectationWithDescription:@"presented"];
    [_root presentViewController:page animated:NO completion:^{
      [shown fulfill];
    }];
    [self waitForExpectations:@[ shown ] timeout:3];
    UIButton *button = [self stockButton:UIButtonTypeCustom on:page.view];
    [self checkFold:@"stock-custom-fullscreen" dark:NO open:^{
      [button performPrimaryAction];
    }];
    [button.contextMenuInteraction dismissMenu];
    [self waitFor:@"menu closed" timeout:5 until:^BOOL {
      return [self menuCellTitled:kFoldedRow] == nil;
    }];
    XCTestExpectation *gone = [self expectationWithDescription:@"dismissed"];
    [_root dismissViewControllerAnimated:NO completion:^{
      [gone fulfill];
    }];
    [self waitForExpectations:@[ gone ] timeout:5];
  }
}

@end

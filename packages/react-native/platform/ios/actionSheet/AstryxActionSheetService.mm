// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxActionSheet: the system action sheet (UIAlertController, UIAlertControllerStyleActionSheet) for the library's
// ActionSheet (HIG › Action sheets; rules R16 and R21). Words in, the chosen index out: each action is a
// UIAlertActionStyleDefault or, when its index is listed, UIAlertActionStyleDestructive row; Cancel is a
// UIAlertActionStyleCancel row, which UIKit draws apart at the bottom (on iPad, where the sheet is a popover, a tap
// outside cancels). The sheet is presented from the top-most presented view controller, so it appears above a native
// sheet (UISheetPresentationController) that asked for it. On iPad the popover anchors at the bottom centre of the
// presenting view (no source view is known). The promise settles once: the index, or -1 for Cancel. One sheet at a time
// across the process: a second `present` while one is up answers `busy` (no new revision: an answer
// where UIKit refused the second presentation and the promise never settled).
// Simulator Release build only; not captured.
#import "AstryxActionSheet.h"
#import "AstryxStorageNamespace.h"
#import "AstryxViewControllerBoundary.h"

#import <UIKit/UIKit.h>

static const double kModuleVersion = 1;

@implementation AstryxActionSheetService {
  NSString * (^_namespaceProvider)(void);
  AstryxSurfacePresenterProvider _presenterProvider;
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider presenterProvider:(AstryxSurfacePresenterProvider)presenterProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
    _presenterProvider = [presenterProvider copy];
  }
  return self;
}

- (BOOL)isSupported
{
  return YES;
}

- (void)show:(NSString *)title
         message:(NSString *)message
         actions:(NSArray<NSString *> *)actions
     destructive:(NSArray<NSNumber *> *)destructive
     cancelLabel:(NSString *)cancelLabel
         resolve:(void (^)(double value))resolve
          reject:(AstryxSeamReject)reject
{
  // Version 1: the top-most controller of the key window — for the app's runtime only; a project's request (no root
  // tag to find its surface by) is refused rather than presented over whatever is on top (the Preview boundary).
  UIViewController *owner = nil;
  UIViewController *presenter = _presenterProvider(nil, _namespaceProvider(), &owner);
  [self presentTitle:title
             message:message
             actions:actions
         destructive:destructive
         cancelLabel:cancelLabel
                from:presenter
               owner:owner
          completion:^(NSInteger index, NSString *reason) {
            resolve((double)index);
          }];
}

- (void)present:(AstryxActionSheetSeamRequest *)request resolve:(void (^)(AstryxActionSheetSeamResult *value))resolve reject:(AstryxSeamReject)reject
{
  // Version 2: the calling surface's controller (its root tag), so a second host presents over itself.
  NSMutableArray<NSNumber *> *destructive = [NSMutableArray new];
  for (NSNumber *index in request.destructive) {
    [destructive addObject:@((NSInteger)index.doubleValue)];
  }
  UIViewController *owner = nil;
  UIViewController *presenter = _presenterProvider(request.rootTag, _namespaceProvider(), &owner);
  [self presentTitle:request.title
             message:request.message
             actions:request.actions
         destructive:destructive
         cancelLabel:request.cancelLabel
                from:presenter
               owner:owner
          completion:^(NSInteger index, NSString *reason) {
            resolve([[AstryxActionSheetSeamResult alloc] initWithIndex:(double)index reason:reason message:@""]);
          }];
}

/** The sheet on screen (main thread), so a second one answers `busy`. */
static __weak UIAlertController *sOpenSheet;

/** Shows the sheet from `presenter` for `owner` (a project's boundary, nil: the app) and calls `completion` once: the chosen index ('' reason), or -1 and why. */
- (void)presentTitle:(NSString *)title
             message:(NSString *)message
             actions:(NSArray *)actions
         destructive:(NSArray *)destructive
         cancelLabel:(NSString *)cancelLabel
                from:(UIViewController *)presenter
               owner:(UIViewController *)owner
          completion:(void (^)(NSInteger index, NSString *reason))completion
{
  if (presenter == nil) {
    completion(-1, @"no-window");
    return;
  }
  UIAlertController *open = sOpenSheet;
  if (open != nil && open.presentingViewController != nil && !open.isBeingDismissed) {
    completion(-1, @"busy");
    return;
  }
  UIAlertController *sheet = [UIAlertController alertControllerWithTitle:title.length > 0 ? title : nil
                                                                 message:message.length > 0 ? message : nil
                                                          preferredStyle:UIAlertControllerStyleActionSheet];
  NSMutableSet<NSNumber *> *red = [NSMutableSet set];
  for (id index in destructive) {
    if ([index isKindOfClass:[NSNumber class]]) [red addObject:@([index integerValue])];
  }
  __block BOOL settled = NO;
  void (^settle)(NSInteger) = ^(NSInteger chosen) {
    if (settled) return;
    settled = YES;
    completion(chosen, chosen < 0 ? @"cancelled" : @"");
  };
  [actions enumerateObjectsUsingBlock:^(id label, NSUInteger index, BOOL *stop) {
    if (![label isKindOfClass:[NSString class]]) return;
    UIAlertActionStyle style = [red containsObject:@(index)] ? UIAlertActionStyleDestructive : UIAlertActionStyleDefault;
    [sheet addAction:[UIAlertAction actionWithTitle:label style:style handler:^(UIAlertAction *action) {
             settle((NSInteger)index);
           }]];
  }];
  [sheet addAction:[UIAlertAction actionWithTitle:cancelLabel style:UIAlertActionStyleCancel handler:^(UIAlertAction *action) {
           settle(-1);
         }]];
  UIPopoverPresentationController *popover = sheet.popoverPresentationController;
  if (popover != nil) {
    CGRect bounds = presenter.view.bounds;
    popover.sourceView = presenter.view;
    popover.sourceRect = CGRectMake(CGRectGetMidX(bounds), CGRectGetMaxY(bounds) - 1, 1, 1);
    popover.permittedArrowDirections = UIPopoverArrowDirectionDown;
  }
  sOpenSheet = sheet;
  // It cannot present (its presenter or owner left while a transition ran there): settles as cancelled.
  AstryxPresentForOwnerOrFail(presenter, sheet, owner, YES, nil, ^{
    if (sOpenSheet == sheet) sOpenSheet = nil;
    settle(-1);
  });
}

// The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxActionSheet.ts).
- (AstryxActionSheetSeamConstants *)constants
{
  return [[AstryxActionSheetSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end

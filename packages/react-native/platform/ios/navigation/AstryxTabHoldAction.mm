// Copyright (c) Meta Platforms, Inc. and affiliates.

#import "AstryxTabHoldAction.h"

#import <UIKit/UIKit.h>

NSString *AstryxTabLongPressActionName(void)
{
  return NSLocalizedString(@"Hold", @"Tab bar: the long press as a VoiceOver action");
}

/** Our action, told apart from any action UIKit (or anyone else) put on the same element by its class alone. */
@interface AstryxTabHoldCustomAction : UIAccessibilityCustomAction
@end

@implementation AstryxTabHoldCustomAction
@end

/** `actions` without ours (nil when nothing is left, so an element with no foreign action is back to its default). */
static NSArray<UIAccessibilityCustomAction *> *AstryxWithoutHoldAction(NSArray<UIAccessibilityCustomAction *> *actions)
{
  NSMutableArray<UIAccessibilityCustomAction *> *kept = [NSMutableArray array];
  for (UIAccessibilityCustomAction *action in actions) {
    if (![action isKindOfClass:AstryxTabHoldCustomAction.class]) [kept addObject:action];
  }
  return kept.count > 0 ? [kept copy] : nil;
}

void AstryxSetTabHoldAction(id element, BOOL (^handler)(void))
{
  if (element == nil || ![element respondsToSelector:@selector(setAccessibilityCustomActions:)]) return;
  NSArray<UIAccessibilityCustomAction *> *foreign = AstryxWithoutHoldAction([element accessibilityCustomActions]);
  if (handler == nil) {
    [element setAccessibilityCustomActions:foreign];
    return;
  }
  BOOL (^run)(void) = [handler copy];
  AstryxTabHoldCustomAction *action = [[AstryxTabHoldCustomAction alloc] initWithName:AstryxTabLongPressActionName()
                                                                         actionHandler:^BOOL(UIAccessibilityCustomAction *performed) {
                                                                           return run();
                                                                         }];
  [element setAccessibilityCustomActions:[(foreign ?: @[]) arrayByAddingObject:action]];
}

BOOL AstryxIsTabHoldAction(UIAccessibilityCustomAction *action)
{
  return [action isKindOfClass:AstryxTabHoldCustomAction.class];
}

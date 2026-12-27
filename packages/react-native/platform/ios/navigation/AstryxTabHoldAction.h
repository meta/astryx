// Copyright (c) Meta Platforms, Inc. and affiliates.

// The tabs host's long press without the gesture: one VoiceOver custom action per tab button element that reports the
// same onTabLongPress (docs/architecture/gesture-accessibility.md). See AstryxTabsHostView.mm ("Long press").
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** The action's spoken name ("Hold": what the hold does, as the library's drawn bar names it). */
FOUNDATION_EXPORT NSString *AstryxTabLongPressActionName(void);

/** Gives `element` (a UIKit tab button view or accessibility element) exactly one Hold action, named
 *  AstryxTabLongPressActionName, whose activation runs `handler`, appended after whatever custom actions the element
 *  already carries (UIKit's own on a search, accessory, "More" or sidebar button are kept); a nil handler removes only
 *  the Hold action. Setting again replaces ours (never accumulates). */
FOUNDATION_EXPORT void AstryxSetTabHoldAction(id element, BOOL (^_Nullable handler)(void));

/** Whether `action` is the Hold action this file installs (and not a foreign one). */
FOUNDATION_EXPORT BOOL AstryxIsTabHoldAction(UIAccessibilityCustomAction *action);

NS_ASSUME_NONNULL_END

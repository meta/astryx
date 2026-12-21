// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The system paste control (UIPasteControl, iOS 16+) for the library's PasteButton. See
// AstryxPasteControl.mm.
#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@interface AstryxPasteControl : RCTViewComponentView
@end

#if ASTRYX_TEST_SEAMS
@interface AstryxPasteControl (Testing)
/**
 * Tests: observes each paste a paste control would send (`type`, `text`) and each fitting-size report, emitter or not.
 * A class method, so the observers live with the one AstryxPasteControl class the runtime uses (a test bundle linking
 * its own copy of the pod's code would otherwise set another copy's state).
 */
+ (void)setTestPasteObserverForTesting:(void (^_Nullable)(AstryxPasteControl *view, NSString *type, NSString *text))onPaste
                    sizeObserver:(void (^_Nullable)(AstryxPasteControl *view, CGSize size))onIntrinsicSize;
@end
#endif

NS_ASSUME_NONNULL_END

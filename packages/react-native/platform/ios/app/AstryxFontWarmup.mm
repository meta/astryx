// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxFontWarmup.h.
#import "AstryxFontWarmup.h"

#import <UIKit/UIKit.h>
#import <os/signpost.h>

NSString *const AstryxLaunchFontsInfoKey = @"AstryxLaunchFonts";

/** The sizes warmed: React Native's default text size and the library themes' body sizes. */
static const CGFloat AstryxWarmSizes[] = {14, 16, 17};

NSArray<NSString *> *AstryxLaunchFontNames(NSDictionary *info)
{
  id value = info[AstryxLaunchFontsInfoKey];
  if (![value isKindOfClass:[NSArray class]]) return @[];
  NSMutableOrderedSet<NSString *> *names = [NSMutableOrderedSet orderedSet];
  for (id name in (NSArray *)value) {
    if ([name isKindOfClass:[NSString class]] && [(NSString *)name length] > 0) [names addObject:name];
  }
  return names.array;
}

/** Lays out one short string in `font` (what a measure does after resolving the font: glyphs, metrics, a line). */
static void AstryxWarmMeasure(UIFont *font)
{
  NSAttributedString *text = [[NSAttributedString alloc] initWithString:@"Astryx 0123" attributes:@{NSFontAttributeName : font}];
  (void)[text boundingRectWithSize:CGSizeMake(CGFLOAT_MAX, CGFLOAT_MAX) options:NSStringDrawingUsesLineFragmentOrigin context:nil];
}

/** Reads the traits React Native reads of every face it compares (RCTGetFontStyle, RCTGetFontWeight). */
static void AstryxWarmTraits(UIFont *font)
{
  (void)[font.fontDescriptor objectForKey:UIFontDescriptorTraitsAttribute];
}

NSUInteger AstryxFontWarmupRun(NSArray<NSString *> *postScriptNames)
{
  // The system font, the way React Native's default font properties first ask for it (RCTFontUtils.mm: the default
  // family is +[UIFont systemFontOfSize:] at size 0), then at the default and body sizes, at the weights the themes use.
  (void)[UIFont systemFontOfSize:0].familyName;
  const UIFontWeight weights[] = {UIFontWeightRegular, UIFontWeightMedium, UIFontWeightSemibold, UIFontWeightBold, UIFontWeightHeavy};
  for (CGFloat size : AstryxWarmSizes) {
    for (UIFontWeight weight : weights) (void)[UIFont systemFontOfSize:size weight:weight];
  }
  AstryxWarmMeasure([UIFont systemFontOfSize:AstryxWarmSizes[0] weight:UIFontWeightRegular]);

  // The launch faces: a theme names a face by PostScript name, which React Native resolves with +fontWithName:size:,
  // then lists the face's family and creates and compares each face.
  NSUInteger resolved = 0;
  NSMutableSet<NSString *> *families = [NSMutableSet set];
  for (NSString *name in postScriptNames) {
    UIFont *face = [UIFont fontWithName:name size:AstryxWarmSizes[0]];
    if (face == nil) continue;
    resolved += 1;
    AstryxWarmTraits(face);
    AstryxWarmMeasure(face);
    for (CGFloat size : AstryxWarmSizes) (void)[UIFont fontWithName:name size:size];
    if (face.familyName.length > 0 && ![families containsObject:face.familyName]) {
      [families addObject:face.familyName];
      for (NSString *member in [UIFont fontNamesForFamilyName:face.familyName]) {
        UIFont *other = [UIFont fontWithName:member size:AstryxWarmSizes[0]];
        if (other != nil) AstryxWarmTraits(other);
      }
    }
  }
  return resolved;
}

void AstryxFontWarmupStart(NSDictionary *info)
{
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSArray<NSString *> *names = AstryxLaunchFontNames(info);
    // User-initiated: the launch is waiting on what follows, but this runs beside the main thread, never on it.
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
      @autoreleasepool {
        // A signpost interval, so a launch trace shows whether the warm-up finished before the first measure.
        os_log_t log = os_log_create("org.astryx.platform", "launch");
        os_signpost_id_t interval = os_signpost_id_generate(log);
        os_signpost_interval_begin(log, interval, "AstryxFontWarmup");
        NSUInteger resolved = AstryxFontWarmupRun(names);
        os_signpost_interval_end(log, interval, "AstryxFontWarmup", "faces=%lu of %lu", (unsigned long)resolved, (unsigned long)names.count);
      }
    });
  });
}

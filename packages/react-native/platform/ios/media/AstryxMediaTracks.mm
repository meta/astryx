// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxMediaTracks.h.
#import "AstryxMediaTracks.h"

NSDictionary *AstryxMediaTrackRow(AVMediaSelectionOption *option, NSUInteger index, BOOL selected)
{
  NSString *language = option.extendedLanguageTag ?: option.locale.languageCode ?: @"";
  NSString *label = [option displayNameWithLocale:NSLocale.currentLocale] ?: option.displayName ?: language;
  return @{@"id" : [NSString stringWithFormat:@"%lu", (unsigned long)index], @"label" : label, @"language" : language, @"selected" : @(selected)};
}

@implementation AstryxMediaTracks {
  __weak AVPlayerItem *_item;
  void (^_changed)(void);
  AVMediaSelectionGroup *_text;
  AVMediaSelectionGroup *_audio;
}

- (instancetype)initWithItem:(AVPlayerItem *)item changed:(void (^)(void))changed
{
  if (self = [super init]) {
    _item = item;
    _changed = [changed copy];
    __weak AstryxMediaTracks *weakSelf = self;
    AVAsset *asset = item.asset;
    [asset loadMediaSelectionGroupForMediaCharacteristic:AVMediaCharacteristicLegible
                                       completionHandler:^(AVMediaSelectionGroup *group, NSError *error) {
                                         dispatch_async(dispatch_get_main_queue(), ^{
                                           [weakSelf setGroup:group legible:YES];
                                         });
                                       }];
    [asset loadMediaSelectionGroupForMediaCharacteristic:AVMediaCharacteristicAudible
                                       completionHandler:^(AVMediaSelectionGroup *group, NSError *error) {
                                         dispatch_async(dispatch_get_main_queue(), ^{
                                           [weakSelf setGroup:group legible:NO];
                                         });
                                       }];
  }
  return self;
}

- (void)setGroup:(nullable AVMediaSelectionGroup *)group legible:(BOOL)legible
{
  if (legible) _text = group;
  else _audio = group;
  if (group != nil) _changed();
}

/** The options a person can pick: playable, and for captions not the forced-only ones (those show by themselves). */
- (NSArray<AVMediaSelectionOption *> *)optionsOf:(nullable AVMediaSelectionGroup *)group legible:(BOOL)legible
{
  if (group == nil) return @[];
  NSArray<AVMediaSelectionOption *> *playable = [AVMediaSelectionGroup playableMediaSelectionOptionsFromArray:group.options];
  if (!legible) return playable;
  return [AVMediaSelectionGroup mediaSelectionOptionsFromArray:playable withoutMediaCharacteristics:@[ AVMediaCharacteristicContainsOnlyForcedSubtitles ]];
}

- (NSArray<NSDictionary *> *)rowsOf:(nullable AVMediaSelectionGroup *)group legible:(BOOL)legible
{
  AVMediaSelectionOption *current = group != nil ? [_item.currentMediaSelection selectedMediaOptionInMediaSelectionGroup:group] : nil;
  NSArray<AVMediaSelectionOption *> *options = [self optionsOf:group legible:legible];
  NSMutableArray<NSDictionary *> *rows = [NSMutableArray arrayWithCapacity:options.count];
  [options enumerateObjectsUsingBlock:^(AVMediaSelectionOption *option, NSUInteger index, BOOL *stop) {
    [rows addObject:AstryxMediaTrackRow(option, index, [option isEqual:current])];
  }];
  return rows;
}

- (NSDictionary<NSString *, NSArray<NSDictionary *> *> *)payload
{
  return @{@"text" : [self rowsOf:_text legible:YES], @"audio" : [self rowsOf:_audio legible:NO]};
}

- (BOOL)selectKind:(NSString *)kind trackId:(NSString *)trackId
{
  BOOL legible = [kind isEqualToString:@"text"];
  if (!legible && ![kind isEqualToString:@"audio"]) return NO;
  AVMediaSelectionGroup *group = legible ? _text : _audio;
  AVPlayerItem *item = _item;
  if (group == nil || item == nil) return NO;
  AVMediaSelectionOption *option = nil;
  if (trackId.length > 0) {
    NSArray<AVMediaSelectionOption *> *options = [self optionsOf:group legible:legible];
    NSInteger index = trackId.integerValue;
    if (index < 0 || (NSUInteger)index >= options.count || ![[NSString stringWithFormat:@"%ld", (long)index] isEqualToString:trackId]) return NO;
    option = options[(NSUInteger)index];
  } else if (!legible || !group.allowsEmptySelection) {
    return NO;
  }
  [item selectMediaOption:option inMediaSelectionGroup:group];
  _changed();
  return YES;
}

@end

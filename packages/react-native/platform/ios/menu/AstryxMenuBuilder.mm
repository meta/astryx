// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxMenuBuilder: JSON → UIMenu, shared by the system menu host and the navigation hosts (they reuse the system
// menu's builder for bar item and title menus).
//
// System tree nodes (src/menu/toNative.ts): action → UIAction (subtitle, SF Symbol image, state on/off, destructive,
// disabled, keepsMenuPresented on iOS 16+; a `glyph` — an emoji or short text — rendered to an image when there is no
// symbol); menu → UIMenu (inline → displayInline, singleSelection on iOS 15+, `size` small/medium →
// preferredElementSize on iOS 16+; nested otherwise; a disabled sub-menu becomes a disabled action, since UIMenu has no
// disabled attribute); loading → an uncached UIDeferredMenuElement whose provider never completes (the system's loading
// row) until a menu without it replaces it.
//
// AstryxMenuSpec v1 rows (the navigation options' NavigationMenu): `icon.sf` → the SF Symbol; else `icon.glyph` as an SF
// Symbol name when the catalog has it (the router already resolved Astryx glyph names to symbols where one exists), else
// no image (a menu row never draws a glyph name as text); `checked` → state on; `items` → a nested menu.
#import "AstryxMenuBuilder.h"

static NSString *AstryxMenuString(NSDictionary *node, NSString *key)
{
  id value = node[key];
  return [value isKindOfClass:[NSString class]] ? value : nil;
}

static BOOL AstryxMenuFlag(NSDictionary *node, NSString *key)
{
  id value = node[key];
  return [value isKindOfClass:[NSNumber class]] && [value boolValue];
}

/**
 * Characters drawn at Title 2 (22 pt at the default size, about a menu symbol's size, and it follows Dynamic Type), once
 * per interface style with the label colour resolved for it, into one image asset, so a text glyph stays legible in
 * dark mode; emoji keep their own colours. Original rendering mode: the menu does not tint it.
 */
UIImage *AstryxMenuGlyphImage(NSString *glyph)
{
  if (glyph.length == 0) return nil;
  UIImageAsset *asset = [UIImageAsset new];
  UIImage *first = nil;
  for (NSNumber *style in @[@(UIUserInterfaceStyleLight), @(UIUserInterfaceStyleDark)]) {
    UITraitCollection *traits = [UITraitCollection traitCollectionWithUserInterfaceStyle:(UIUserInterfaceStyle)style.integerValue];
    UIFont *font = [UIFont preferredFontForTextStyle:UIFontTextStyleTitle2 compatibleWithTraitCollection:traits];
    NSDictionary *attributes = @{NSFontAttributeName: font, NSForegroundColorAttributeName: [UIColor.labelColor resolvedColorWithTraitCollection:traits]};
    CGSize measured = [glyph sizeWithAttributes:attributes];
    CGSize size = CGSizeMake(ceil(measured.width), ceil(measured.height));
    if (size.width <= 0 || size.height <= 0) return nil;
    UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat formatForTraitCollection:traits];
    UIImage *image = [[[UIGraphicsImageRenderer alloc] initWithSize:size format:format] imageWithActions:^(UIGraphicsImageRendererContext *context) {
      [glyph drawAtPoint:CGPointZero withAttributes:attributes];
    }];
    image = [image imageWithRenderingMode:UIImageRenderingModeAlwaysOriginal];
    [asset registerImage:image withTraitCollection:traits];
    if (first == nil) first = image;
  }
  return [asset imageWithTraitCollection:UITraitCollection.currentTraitCollection] ?: first;
}

static UIMenuElement *AstryxMenuElement(NSDictionary *node, AstryxMenuSelectHandler handler);

NSArray<UIMenuElement *> *AstryxMenuElements(NSArray *nodes, AstryxMenuSelectHandler handler)
{
  NSMutableArray<UIMenuElement *> *elements = [NSMutableArray arrayWithCapacity:nodes.count];
  for (id node in nodes) {
    if (![node isKindOfClass:[NSDictionary class]]) continue;
    UIMenuElement *element = AstryxMenuElement(node, handler);
    if (element) [elements addObject:element];
  }
  return elements;
}

/** A spec row's image: its SF Symbol, else its glyph name when the symbol catalog has it. */
static UIImage *AstryxMenuSpecImage(NSDictionary *node)
{
  NSDictionary *icon = [node[@"icon"] isKindOfClass:[NSDictionary class]] ? node[@"icon"] : nil;
  if (icon == nil) return nil;
  NSString *sf = AstryxMenuString(icon, @"sf");
  UIImage *image = sf.length > 0 ? [UIImage systemImageNamed:sf] : nil;
  NSString *glyph = AstryxMenuString(icon, @"glyph");
  if (image == nil && glyph.length > 0) image = [UIImage systemImageNamed:glyph];
  return image;
}

/** A spec row (no `t`) as the system tree's node. */
static NSDictionary *AstryxMenuNodeFromSpecRow(NSDictionary *row)
{
  NSMutableDictionary *node = [NSMutableDictionary dictionary];
  NSArray *items = [row[@"items"] isKindOfClass:[NSArray class]] ? row[@"items"] : nil;
  node[@"t"] = items != nil ? @"menu" : @"action";
  for (NSString *key in @[@"id", @"title", @"subtitle"]) {
    NSString *value = AstryxMenuString(row, key);
    if (value != nil) node[key] = value;
  }
  if (AstryxMenuFlag(row, @"destructive")) node[@"destructive"] = @YES;
  if (AstryxMenuFlag(row, @"disabled")) node[@"disabled"] = @YES;
  if (AstryxMenuFlag(row, @"checked")) node[@"state"] = @"on";
  if (AstryxMenuFlag(row, @"inline")) node[@"inline"] = @YES;
  if (items != nil) node[@"children"] = items;
  return node;
}

static UIMenuElement *AstryxMenuElement(NSDictionary *source, AstryxMenuSelectHandler handler)
{
  BOOL specRow = AstryxMenuString(source, @"t") == nil;
  NSDictionary *node = specRow ? AstryxMenuNodeFromSpecRow(source) : source;
  NSString *type = AstryxMenuString(node, @"t");
  NSString *identifier = AstryxMenuString(node, @"id") ?: @"";
  NSString *title = AstryxMenuString(node, @"title") ?: @"";
  NSString *subtitle = AstryxMenuString(node, @"subtitle");
  UIImage *image = nil;
  if (specRow) {
    image = AstryxMenuSpecImage(source);
  } else {
    NSString *symbol = AstryxMenuString(node, @"image");
    // A name the system catalog lacks yields nil here, so the row draws no image (never an empty template image).
    image = symbol.length > 0 ? [UIImage systemImageNamed:symbol] : nil;
    if (image == nil) image = AstryxMenuGlyphImage(AstryxMenuString(node, @"glyph"));
  }

  if ([type isEqualToString:@"loading"]) {
    return [UIDeferredMenuElement elementWithUncachedProvider:^(void (^completion)(NSArray<UIMenuElement *> *)) {
      // Never completes: the system keeps its loading row until a menu without the placeholder replaces it.
    }];
  }

  if ([type isEqualToString:@"menu"]) {
    NSArray *children = node[@"children"];
    BOOL isInline = AstryxMenuFlag(node, @"inline");
    if (!isInline && AstryxMenuFlag(node, @"disabled")) {
      UIAction *closed = [UIAction actionWithTitle:title image:image identifier:nil handler:^(__kindof UIAction *action) {}];
      closed.attributes = UIMenuElementAttributesDisabled;
      closed.subtitle = subtitle;
      return closed;
    }
    UIMenuOptions options = 0;
    if (isInline) options |= UIMenuOptionsDisplayInline;
    if (AstryxMenuFlag(node, @"singleSelection")) options |= UIMenuOptionsSingleSelection;
    UIMenu *menu = [UIMenu menuWithTitle:title
                                   image:image
                              identifier:nil
                                 options:options
                                children:[children isKindOfClass:[NSArray class]] ? AstryxMenuElements(children, handler) : @[]];
    menu.subtitle = subtitle;
    if (isInline) {
      NSString *size = AstryxMenuString(node, @"size");
      if (@available(iOS 16.0, *)) {
        if ([size isEqualToString:@"small"]) menu.preferredElementSize = UIMenuElementSizeSmall;
        else if ([size isEqualToString:@"medium"]) menu.preferredElementSize = UIMenuElementSizeMedium;
      }
    }
    return menu;
  }

  AstryxMenuSelectHandler chosen = [handler copy];
  UIAction *action = [UIAction actionWithTitle:title
                                         image:image
                                    identifier:nil
                                       handler:^(__kindof UIAction *ignored) {
                                         if (chosen) chosen(identifier);
                                       }];
  action.subtitle = subtitle;
  if ([AstryxMenuString(node, @"state") isEqualToString:@"on"]) action.state = UIMenuElementStateOn;
  UIMenuElementAttributes attributes = 0;
  if (AstryxMenuFlag(node, @"destructive")) attributes |= UIMenuElementAttributesDestructive;
  if (AstryxMenuFlag(node, @"disabled")) attributes |= UIMenuElementAttributesDisabled;
  if (AstryxMenuFlag(node, @"keepsMenuPresented")) {
    if (@available(iOS 16.0, *)) attributes |= UIMenuElementAttributesKeepsMenuPresented;
  }
  action.attributes = attributes;
  return action;
}

UIMenu *AstryxMenuFromJSON(NSString *json, AstryxMenuSelectHandler handler)
{
  NSData *data = [json dataUsingEncoding:NSUTF8StringEncoding];
  if (data.length == 0) return nil;
  id root = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
  if (![root isKindOfClass:[NSDictionary class]]) return nil;
  NSDictionary *dictionary = root;
  id version = dictionary[@"version"];
  if (version != nil) {
    // AstryxMenuSpec: only version 1 is known to this binary.
    if (![version isKindOfClass:[NSNumber class]] || [version integerValue] != 1) return nil;
    NSArray *items = dictionary[@"items"];
    if (![items isKindOfClass:[NSArray class]] || items.count == 0) return nil;
    return [UIMenu menuWithTitle:AstryxMenuString(dictionary, @"title") ?: @"" children:AstryxMenuElements(items, handler)];
  }
  NSArray *children = dictionary[@"children"];
  if (![children isKindOfClass:[NSArray class]]) return nil;
  return [UIMenu menuWithTitle:AstryxMenuString(dictionary, @"heading") ?: @"" children:AstryxMenuElements(children, handler)];
}

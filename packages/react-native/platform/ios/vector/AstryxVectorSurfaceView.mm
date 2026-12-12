// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxVectorSurfaceView: draws one vector scene with CoreGraphics (the native component AstryxVectorView, spec
// src/specs/AstryxVectorViewNativeComponent.ts). It knows no engine: props arrive through the generated seam
// (AstryxVectorViewHost), changed ones only, then didUpdateProps; React Native's component view (AstryxVectorView.mm)
// is one engine that hosts it. The scene format and its rules are src/vector/types.ts; the shared
// cases are src/vector/conformance.json (read the same way here as by the Android reader).
//
// - Reading never crashes on any input: every number goes through numberAt/num (an NSNumber, finite), and a node with a
//   non-number where one belongs is skipped. Before parsing, an iterative scan refuses JSON nested deeper than
//   VECTOR_MAX_NESTING (100); the readers below recurse only as deep as the JSON. Unreadable text, a version other than
//   the integers 1 and 2, a bad viewBox or too deep a scene draw nothing and are reported once per scene through
//   the event sink's onVectorError (queued until a sink is set: an engine may apply the first props before it).
// - Paths are built once per scene in user space, the shape's and the enclosing groups' transforms applied. Each draw
//   maps them to the view with the viewBox transform first, so a stroke's width is `strokeWidth · sqrt(|sx·sy|)` of the
//   viewBox mapping only (transforms never scale strokes), or `strokeWidth` points with `nonScalingStroke`.
// - Opacity below 1 on a shape with both a fill and a stroke is drawn in a transparency layer (SVG's group opacity).
// - Gradients draw inside the shape's clip (strokes: the stroked outline), with the viewBox transform and, for box units,
//   the paint's `bbox` (the writer's tight curve bounds; without one, CGPathGetPathBoundingBox). A box of zero width
//   or height draws no paint.
// - Version 2 groups: the clip is a path in the group's coordinates (mapped to the view when drawn); a faded or
//   alpha-masked group is a transparency layer; an alpha mask is drawn in a nested layer composited destination-in; a
//   luminance mask is drawn over black into an sRGB bitmap at the view's pixel size, turned into gray with the same
//   luminance coefficients as Android and Skia (per pixel, after compositing) and applied with CGContextClipToMask.
// - The view takes no touches and is hidden from VoiceOver: the library's Vector names the drawing on its own root.
// - The scene's bytes: `scene` (an NSString) or setSceneData: (the UTF-8 an engine holds, read byte for byte).
// - Large Content Viewer image (revision 2, `isLargeContentImage`): the view draws its scene once more, offscreen, into a
//   template image (AstryxVectorImageFromScene, the bar items' drawer) of AstryxLargeContentImageSide points on the
//   scene box's long side, and sets it as `largeContentImage` with `scalesLargeContentImage = YES` on the control the
//   engine's `largeContentTargetFinder` names — the control the glyph belongs to; the system HUD tints it. The engine
//   decides which of its views may be written to and where the walk stops, so a view never writes past its own surface
//   (a Preview project's runtime cannot reach the app's chrome); with no finder the image goes nowhere. A new scene (play to pause)
//   replaces the image on the same control; a mirrored view (RTL) flips it; leaving the window, recycling or turning
//   the prop off clears the image only where it is still this view's (another glyph may have taken the control). A new
//   display scale or a mirroring applied later (the owner's layer transform: `ownerView`, else this view) draws it again. One image view per control: with two under the same
//   control the last to sync wins, and when it goes the control shows the title alone (the library marks one glyph).
// Not built: text, filters, shadows, images, path animation.
#import "AstryxVectorSurfaceView.h"
#import "AstryxVectorImage.h"

#include <algorithm>
#include <cmath>
#include <string>
#include <vector>

namespace {

/** The deepest JSON nesting a reader accepts (src/vector/types.ts VECTOR_MAX_NESTING). */
constexpr int kMaxNesting = 100;

struct AstryxVectorStop {
  CGFloat offset;
  CGColorRef color;  // retained
};

struct AstryxVectorPaint {
  enum Kind { None, Color, Linear, Radial } kind = None;
  CGColorRef color = nullptr;  // retained (Color)
  CGFloat a = 0, b = 0, c = 0, d = 0, r = 0;  // linear x1 y1 x2 y2; radial cx cy (a, b) and r
  bool userUnits = false;
  bool hasBox = false;
  CGRect box = CGRectZero;
  std::vector<AstryxVectorStop> stops;
};

struct AstryxVectorNode {
  // A shape: path non-null. A group: group true.
  CGPathRef path = nullptr;  // retained, user space
  AstryxVectorPaint fill;
  AstryxVectorPaint stroke;
  bool evenOdd = false;
  CGFloat width = 1;
  CGLineCap cap = kCGLineCapButt;
  CGLineJoin join = kCGLineJoinMiter;
  CGFloat miter = 4;
  std::vector<CGFloat> dash;
  CGFloat dashOffset = 0;
  CGFloat opacity = 1;
  bool nonScaling = false;
  bool group = false;
  std::vector<AstryxVectorNode> children;
  CGPathRef clip = nullptr;  // retained, user space
  bool clipEvenOdd = false;
  bool hasMask = false;
  bool luminance = false;
  std::vector<AstryxVectorNode> mask;
};

void releasePaint(AstryxVectorPaint &p)
{
  if (p.color) CGColorRelease(p.color);
  for (auto &s : p.stops) CGColorRelease(s.color);
  p.color = nullptr;
  p.stops.clear();
  p.kind = AstryxVectorPaint::None;
}

void releaseNode(AstryxVectorNode &s)
{
  if (s.path) CGPathRelease(s.path);
  if (s.clip) CGPathRelease(s.clip);
  releasePaint(s.fill);
  releasePaint(s.stroke);
  for (auto &c : s.children) releaseNode(c);
  for (auto &c : s.mask) releaseNode(c);
  s.path = nullptr;
  s.clip = nullptr;
  s.children.clear();
  s.mask.clear();
}

/** The deepest [ / { nesting of the JSON text, scanned iteratively (strings skipped). */
int jsonNesting(const std::string &text)
{
  int depth = 0, max = 0;
  bool inString = false, escaped = false;
  for (char ch : text) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch == '\\') escaped = true;
      else if (ch == '"') inString = false;
    } else if (ch == '"') {
      inString = true;
    } else if (ch == '[' || ch == '{') {
      max = std::max(max, ++depth);
    } else if (ch == ']' || ch == '}') {
      depth--;
    }
  }
  return max;
}

/** A finite number, or nil. */
bool finiteNumber(id value, CGFloat *out)
{
  // JSON true/false arrive as NSNumber too (CFBoolean): not numbers here, as in the Kotlin reader.
  if (![value isKindOfClass:NSNumber.class] || CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID()) return false;
  double v = [value doubleValue];
  if (!std::isfinite(v)) return false;
  if (out) *out = v;
  return true;
}

/** A dictionary value: a finite number, else the fallback (optional scalars). */
CGFloat num(NSDictionary *d, NSString *key, CGFloat fallback)
{
  CGFloat v;
  return finiteNumber(d[key], &v) ? v : fallback;
}

/** An array of finite numbers (all of it), or false. */
bool numbers(id value, std::vector<CGFloat> &out)
{
  if (![value isKindOfClass:NSArray.class]) return false;
  out.clear();
  out.reserve([value count]);
  for (id item in (NSArray *)value) {
    CGFloat v;
    if (!finiteNumber(item, &v)) return false;
    out.push_back(v);
  }
  return true;
}

/** An optional numeric array field: absent is fine (true, empty); present must be all numbers of `count` (0: any). */
bool optionalNumbers(NSDictionary *d, NSString *key, size_t count, std::vector<CGFloat> &out)
{
  out.clear();
  id value = d[key];
  if (value == nil) return true;
  return numbers(value, out) && (count == 0 || out.size() == count);
}

CGColorRef createColor(id value)
{
  if (![value isKindOfClass:NSString.class]) return nullptr;
  NSString *hex = value;
  if (hex.length != 9 || [hex characterAtIndex:0] != '#') return nullptr;
  unsigned int rgba = 0;
  NSScanner *scanner = [NSScanner scannerWithString:[hex substringFromIndex:1]];
  if (![scanner scanHexInt:&rgba] || !scanner.isAtEnd) return nullptr;
  static CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  const CGFloat comps[4] = {((rgba >> 24) & 0xff) / 255.0, ((rgba >> 16) & 0xff) / 255.0, ((rgba >> 8) & 0xff) / 255.0, (rgba & 0xff) / 255.0};
  return CGColorCreate(space, comps);
}

/** Reads a paint; false means the node is unreadable (a non-number where a number belongs). */
bool readPaint(id value, AstryxVectorPaint &p)
{
  if (value == nil || value == NSNull.null) return true;
  if ([value isKindOfClass:NSString.class]) {
    p.color = createColor(value);
    if (p.color) p.kind = AstryxVectorPaint::Color;
    return true;
  }
  if (![value isKindOfClass:NSDictionary.class]) return true;
  NSDictionary *g = value;
  NSString *k = [g[@"type"] isKindOfClass:NSString.class] ? g[@"type"] : nil;
  BOOL linear = [k isEqualToString:@"linear"];
  BOOL radial = [k isEqualToString:@"radial"];
  if (!linear && !radial) return true;
  NSArray<NSString *> *coords = linear ? @[ @"x1", @"y1", @"x2", @"y2" ] : @[ @"cx", @"cy", @"r" ];
  for (NSString *key in coords) {
    if (g[key] != nil && !finiteNumber(g[key], nullptr)) return false;
  }
  std::vector<CGFloat> box;
  if (!optionalNumbers(g, @"bbox", 4, box)) return false;
  if ([g[@"stops"] isKindOfClass:NSArray.class]) {
    for (id item in (NSArray *)g[@"stops"]) {
      if (![item isKindOfClass:NSDictionary.class]) continue;
      CGFloat offset;
      if (!finiteNumber(item[@"offset"], &offset)) continue;
      CGColorRef c = createColor(item[@"color"]);
      if (!c) continue;
      p.stops.push_back({(CGFloat)fmin(1, fmax(0, offset)), c});
    }
  }
  std::stable_sort(p.stops.begin(), p.stops.end(), [](const AstryxVectorStop &x, const AstryxVectorStop &y) { return x.offset < y.offset; });
  if (p.stops.empty()) return true;
  p.userUnits = [g[@"units"] isEqual:@"user"];
  if (box.size() == 4) {
    p.hasBox = true;
    p.box = CGRectMake(box[0], box[1], box[2], box[3]);
  }
  if (linear) {
    p.kind = AstryxVectorPaint::Linear;
    p.a = num(g, @"x1", 0);
    p.b = num(g, @"y1", 0);
    p.c = num(g, @"x2", 1);
    p.d = num(g, @"y2", 0);
  } else {
    p.kind = AstryxVectorPaint::Radial;
    p.a = num(g, @"cx", 0.5);
    p.b = num(g, @"cy", 0.5);
    p.r = num(g, @"r", 0.5);
  }
  return true;
}

CGPathRef createPath(const std::vector<CGFloat> &c, CGAffineTransform m)
{
  CGMutablePathRef path = CGPathCreateMutable();
  size_t n = c.size();
  auto at = [&](size_t i) -> CGFloat { return i < n ? c[i] : 0; };
  for (size_t i = 0; i < n;) {
    int cmd = (int)c[i];
    switch (cmd) {
      case 0:
        CGPathMoveToPoint(path, &m, at(i + 1), at(i + 2));
        i += 3;
        break;
      case 1:
        if (CGPathIsEmpty(path)) CGPathMoveToPoint(path, &m, at(i + 1), at(i + 2));
        else CGPathAddLineToPoint(path, &m, at(i + 1), at(i + 2));
        i += 3;
        break;
      case 2:
        if (CGPathIsEmpty(path)) CGPathMoveToPoint(path, &m, 0, 0);
        CGPathAddCurveToPoint(path, &m, at(i + 1), at(i + 2), at(i + 3), at(i + 4), at(i + 5), at(i + 6));
        i += 7;
        break;
      case 3:
        if (CGPathIsEmpty(path)) CGPathMoveToPoint(path, &m, 0, 0);
        CGPathAddQuadCurveToPoint(path, &m, at(i + 1), at(i + 2), at(i + 3), at(i + 4));
        i += 5;
        break;
      case 4:
        if (!CGPathIsEmpty(path)) CGPathCloseSubpath(path);
        i += 1;
        break;
      default:
        i = n;  // an unknown command ends the path
        break;
    }
  }
  return path;
}

CGAffineTransform affine(const std::vector<CGFloat> &t)
{
  return t.size() == 6 ? CGAffineTransformMake(t[0], t[1], t[2], t[3], t[4], t[5]) : CGAffineTransformIdentity;
}

void readNodes(id list, CGAffineTransform base, std::vector<AstryxVectorNode> &out);

/** One node; false: skip it (unreadable, or a type this reader does not know). */
bool readNode(NSDictionary *item, CGAffineTransform base, AstryxVectorNode &s)
{
  id type = item[@"type"];
  std::vector<CGFloat> t;
  if (!optionalNumbers(item, @"transform", 6, t)) return false;
  CGAffineTransform m = CGAffineTransformConcat(affine(t), base);
  if ([type isEqual:@"group"]) {
    if (![item[@"children"] isKindOfClass:NSArray.class]) return false;
    s.group = true;
    id clip = item[@"clip"];
    if (clip != nil) {
      std::vector<CGFloat> cp;
      if (![clip isKindOfClass:NSDictionary.class] || !numbers(clip[@"path"], cp)) return false;
      s.clip = createPath(cp, m);
      s.clipEvenOdd = [clip[@"fillRule"] isEqual:@"evenodd"];
    }
    readNodes(item[@"children"], m, s.children);
    NSDictionary *mask = item[@"mask"];
    if ([mask isKindOfClass:NSDictionary.class] && [mask[@"children"] isKindOfClass:NSArray.class]) {
      s.hasMask = true;
      s.luminance = [mask[@"mode"] isEqual:@"luminance"];
      readNodes(mask[@"children"], m, s.mask);
    }
    s.opacity = fmin(1, fmax(0, num(item, @"opacity", 1)));
    return true;
  }
  if (type != nil && ![type isEqual:@"shape"]) return false;
  std::vector<CGFloat> p, dash;
  if (!numbers(item[@"path"], p)) return false;
  if (!optionalNumbers(item, @"dash", 0, dash)) return false;
  if (!readPaint(item[@"fill"], s.fill) || !readPaint(item[@"stroke"], s.stroke)) return false;
  s.path = createPath(p, m);
  s.evenOdd = [item[@"fillRule"] isEqual:@"evenodd"];
  s.width = fmax(0, num(item, @"strokeWidth", 1));
  id cap = item[@"strokeCap"];
  s.cap = [cap isEqual:@"round"] ? kCGLineCapRound : [cap isEqual:@"square"] ? kCGLineCapSquare : kCGLineCapButt;
  id join = item[@"strokeJoin"];
  s.join = [join isEqual:@"round"] ? kCGLineJoinRound : [join isEqual:@"bevel"] ? kCGLineJoinBevel : kCGLineJoinMiter;
  s.miter = num(item, @"strokeMiterLimit", 4);
  bool any = false;
  for (CGFloat v : dash) {
    s.dash.push_back(fmax(0, v));
    any = any || v > 0;
  }
  if (!any) s.dash.clear();
  s.dashOffset = num(item, @"dashOffset", 0);
  s.opacity = fmin(1, fmax(0, num(item, @"opacity", 1)));
  s.nonScaling = [item[@"nonScalingStroke"] isKindOfClass:NSNumber.class] && [item[@"nonScalingStroke"] boolValue];
  return true;
}

void readNodes(id list, CGAffineTransform base, std::vector<AstryxVectorNode> &out)
{
  if (![list isKindOfClass:NSArray.class]) return;
  for (id item in (NSArray *)list) {
    if (![item isKindOfClass:NSDictionary.class]) continue;
    AstryxVectorNode s;
    if (readNode(item, base, s)) out.push_back(std::move(s));
    else releaseNode(s);
  }
}

/**
 * What a scene reads to: its nodes (retained CGPaths and colours — released by whoever takes them: the canvas, or
 * releaseNode on a path that draws nothing) and placement, or a reason it draws nothing. Move-only: a copy would release
 * the nodes twice.
 */
struct AstryxVectorRead {
  std::vector<AstryxVectorNode> nodes;
  CGRect box = CGRectZero;
  BOOL hasBox = NO;
  NSString *fit = @"meet";
  CGFloat ax = 0.5, ay = 0.5;
  NSString *reason = nil;  // nil: readable (an empty scene is readable and draws nothing)
  NSString *message = nil;

  AstryxVectorRead() = default;
  AstryxVectorRead(const AstryxVectorRead &) = delete;
  AstryxVectorRead &operator=(const AstryxVectorRead &) = delete;
  AstryxVectorRead(AstryxVectorRead &&) = default;
  AstryxVectorRead &operator=(AstryxVectorRead &&) = default;
};

/** Reads a scene's JSON by the rules above (the view's -load and the image renderer share it). */
AstryxVectorRead readScene(const std::string &scene)
{
  AstryxVectorRead read;
  if (scene.empty()) return read;
  if (jsonNesting(scene) > kMaxNesting) {
    read.reason = @"too-deep";
    read.message = [NSString stringWithFormat:@"The scene nests deeper than %d levels", kMaxNesting];
    return read;
  }
  NSData *data = [NSData dataWithBytes:scene.data() length:scene.size()];
  id root = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
  if (![root isKindOfClass:NSDictionary.class]) {
    read.reason = @"unreadable";
  } else {
    NSDictionary *dictionary = root;
    CGFloat version;
    if (!finiteNumber(dictionary[@"version"], &version) || (version != 1 && version != 2)) {
      read.reason = @"unsupported-version";
    } else {
      id b = dictionary[@"viewBox"];
      std::vector<CGFloat> vb;
      if (b != nil && b != NSNull.null && !(numbers(b, vb) && vb.size() == 4)) {
        read.reason = @"unreadable";
      } else {
        if (vb.size() == 4) {
          read.box = CGRectMake(vb[0], vb[1], vb[2], vb[3]);
          read.hasBox = YES;
        }
        id f = dictionary[@"fit"];
        if ([f isEqual:@"slice"] || [f isEqual:@"none"]) read.fit = f;
        read.ax = num(dictionary, @"alignX", 0.5);
        read.ay = num(dictionary, @"alignY", 0.5);
        readNodes(dictionary[@"shapes"], CGAffineTransformIdentity, read.nodes);
      }
    }
  }
  if (read.reason != nil) read.message = [read.reason isEqualToString:@"unsupported-version"] ? @"The scene's version is not one this binary reads (1 or 2)" : @"The scene is not readable JSON";
  return read;
}

}  // namespace

/** The drawing surface: a plain view with drawRect, so the engine's own layers (background, borders) stay untouched. */
@interface AstryxVectorCanvas : UIView
- (void)setNodes:(std::vector<AstryxVectorNode>)nodes box:(CGRect)box hasBox:(BOOL)hasBox fit:(NSString *)fit alignX:(CGFloat)ax alignY:(CGFloat)ay;
/** Draws the scene into `ctx` over the view's bounds at `scale` pixels per point (drawRect, and an offscreen image). */
- (void)drawInContext:(CGContextRef)ctx scale:(CGFloat)scale;
@end

@implementation AstryxVectorCanvas {
  std::vector<AstryxVectorNode> _nodes;
  CGRect _box;
  BOOL _hasBox;
  NSString *_fit;
  CGFloat _ax;
  CGFloat _ay;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    self.opaque = NO;
    self.backgroundColor = UIColor.clearColor;
    self.contentMode = UIViewContentModeRedraw;
    self.userInteractionEnabled = NO;
    self.isAccessibilityElement = NO;
    _fit = @"meet";
    _ax = 0.5;
    _ay = 0.5;
  }
  return self;
}

- (void)dealloc
{
  [self clear];
}

- (void)clear
{
  for (auto &s : _nodes) releaseNode(s);
  _nodes.clear();
}

- (void)setNodes:(std::vector<AstryxVectorNode>)nodes box:(CGRect)box hasBox:(BOOL)hasBox fit:(NSString *)fit alignX:(CGFloat)ax alignY:(CGFloat)ay
{
  [self clear];
  _nodes = std::move(nodes);
  _box = box;
  _hasBox = hasBox;
  _fit = fit ?: @"meet";
  _ax = ax;
  _ay = ay;
  [self setNeedsDisplay];
}

/** The user box → view transform (SVG preserveAspectRatio). */
- (CGAffineTransform)boxTransform
{
  CGSize size = self.bounds.size;
  if (!_hasBox || _box.size.width <= 0 || _box.size.height <= 0) return CGAffineTransformIdentity;
  CGFloat sx = size.width / _box.size.width;
  CGFloat sy = size.height / _box.size.height;
  if ([_fit isEqualToString:@"meet"]) sx = sy = fmin(sx, sy);
  else if ([_fit isEqualToString:@"slice"]) sx = sy = fmax(sx, sy);
  CGFloat tx = (size.width - _box.size.width * sx) * _ax - _box.origin.x * sx;
  CGFloat ty = (size.height - _box.size.height * sy) * _ay - _box.origin.y * sy;
  return CGAffineTransformMake(sx, 0, 0, sy, tx, ty);
}

static CGGradientRef createGradient(const AstryxVectorPaint &p)
{
  NSMutableArray *colors = [NSMutableArray arrayWithCapacity:p.stops.size()];
  std::vector<CGFloat> locations;
  for (auto &s : p.stops) {
    [colors addObject:(__bridge id)s.color];
    locations.push_back(s.offset);
  }
  static CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  return CGGradientCreateWithColors(space, (__bridge CFArrayRef)colors, locations.data());
}

/** The box a box-unit paint maps to: the writer's bbox, else the path's own tight bounds. */
static CGRect paintBox(const AstryxVectorPaint &p, CGPathRef path)
{
  return p.hasBox ? p.box : CGPathGetPathBoundingBox(path);
}

/** Whether the paint draws at all: a gradient in box units over a box of zero width or height does not (SVG). */
static bool paints(const AstryxVectorPaint &p, CGPathRef path)
{
  if (p.kind == AstryxVectorPaint::None) return false;
  if (p.kind == AstryxVectorPaint::Color || p.userUnits) return true;
  CGRect b = paintBox(p, path);
  return b.size.width > 0 && b.size.height > 0;
}

/** Fills the current clip with the gradient, in user space mapped by `m` (and the box for box units). */
static void drawGradient(CGContextRef ctx, const AstryxVectorPaint &p, CGAffineTransform m, CGPathRef path)
{
  CGGradientRef gradient = createGradient(p);
  if (!gradient) return;
  CGContextSaveGState(ctx);
  CGContextConcatCTM(ctx, m);
  if (!p.userUnits) {
    CGRect b = paintBox(p, path);
    CGContextConcatCTM(ctx, CGAffineTransformMake(b.size.width, 0, 0, b.size.height, b.origin.x, b.origin.y));
  }
  const CGGradientDrawingOptions pad = kCGGradientDrawsBeforeStartLocation | kCGGradientDrawsAfterEndLocation;
  if (p.kind == AstryxVectorPaint::Linear) {
    CGContextDrawLinearGradient(ctx, gradient, CGPointMake(p.a, p.b), CGPointMake(p.c, p.d), pad);
  } else if (p.r > 0) {
    CGContextDrawRadialGradient(ctx, gradient, CGPointMake(p.a, p.b), 0, CGPointMake(p.a, p.b), p.r, pad);
  } else {
    CGContextSetFillColorWithColor(ctx, p.stops.back().color);
    CGContextFillRect(ctx, CGContextGetClipBoundingBox(ctx));
  }
  CGContextRestoreGState(ctx);
  CGGradientRelease(gradient);
}

static void drawNodes(CGContextRef ctx, const std::vector<AstryxVectorNode> &nodes, CGAffineTransform m, CGFloat k, CGRect bounds, CGFloat scale);

static void drawShape(CGContextRef ctx, const AstryxVectorNode &s, CGAffineTransform m, CGFloat k)
{
  bool fill = paints(s.fill, s.path);
  bool stroke = paints(s.stroke, s.path) && s.width > 0;
  if (!fill && !stroke) return;
  CGPathRef viewPath = CGPathCreateCopyByTransformingPath(s.path, &m);
  bool both = fill && stroke;
  CGContextSaveGState(ctx);
  if (s.opacity < 1) {
    CGContextSetAlpha(ctx, fmax(0, s.opacity));
    if (both) CGContextBeginTransparencyLayer(ctx, nullptr);
  }
  if (fill && s.fill.kind == AstryxVectorPaint::Color) {
    CGContextAddPath(ctx, viewPath);
    CGContextSetFillColorWithColor(ctx, s.fill.color);
    if (s.evenOdd) CGContextEOFillPath(ctx);
    else CGContextFillPath(ctx);
  } else if (fill) {
    CGContextSaveGState(ctx);
    CGContextAddPath(ctx, viewPath);
    if (s.evenOdd) CGContextEOClip(ctx);
    else CGContextClip(ctx);
    drawGradient(ctx, s.fill, m, s.path);
    CGContextRestoreGState(ctx);
  }
  if (stroke) {
    CGFloat scale = s.nonScaling ? 1 : k;
    CGContextSaveGState(ctx);
    CGContextSetLineWidth(ctx, s.width * scale);
    CGContextSetLineCap(ctx, s.cap);
    CGContextSetLineJoin(ctx, s.join);
    CGContextSetMiterLimit(ctx, s.miter);
    if (!s.dash.empty()) {
      std::vector<CGFloat> lengths;
      for (CGFloat v : s.dash) lengths.push_back(v * scale);
      if (lengths.size() % 2 == 1) lengths.insert(lengths.end(), lengths.begin(), lengths.end());
      CGContextSetLineDash(ctx, s.dashOffset * scale, lengths.data(), lengths.size());
    }
    CGContextAddPath(ctx, viewPath);
    if (s.stroke.kind == AstryxVectorPaint::Color) {
      CGContextSetStrokeColorWithColor(ctx, s.stroke.color);
      CGContextStrokePath(ctx);
    } else {
      CGContextReplacePathWithStrokedPath(ctx);
      CGContextClip(ctx);
      drawGradient(ctx, s.stroke, m, s.path);
    }
    CGContextRestoreGState(ctx);
  }
  if (s.opacity < 1 && both) CGContextEndTransparencyLayer(ctx);
  CGContextRestoreGState(ctx);
  CGPathRelease(viewPath);
}

/**
 * A luminance mask as an image: the mask content drawn over opaque black into an sRGB bitmap at the view's pixel size,
 * then each pixel's luminance (0.2125 R + 0.7154 G + 0.0721 B on the encoded values, the coefficients Android's color
 * matrix and Skia's luma filter use) written to a gray image; over black, that is luminance × alpha after compositing.
 * The bitmap is not flipped: user y = 0 is its bottom row, which clip-to-mask puts at user y = 0 of the drawing context.
 */
static CGImageRef createLuminanceMask(const std::vector<AstryxVectorNode> &mask, CGAffineTransform m, CGFloat k, CGRect bounds, CGFloat scale)
{
  size_t w = (size_t)ceil(bounds.size.width * scale), h = (size_t)ceil(bounds.size.height * scale);
  if (w == 0 || h == 0) return nullptr;
  static CGColorSpaceRef srgb = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef bitmap = CGBitmapContextCreate(nullptr, w, h, 8, w * 4, srgb, (CGBitmapInfo)kCGImageAlphaNoneSkipLast | kCGBitmapByteOrder32Big);
  if (!bitmap) return nullptr;
  CGContextSetRGBFillColor(bitmap, 0, 0, 0, 1);
  CGContextFillRect(bitmap, CGRectMake(0, 0, w, h));
  CGContextScaleCTM(bitmap, scale, scale);
  drawNodes(bitmap, mask, m, k, bounds, scale);
  const uint8_t *rgb = (const uint8_t *)CGBitmapContextGetData(bitmap);
  NSMutableData *luma = [NSMutableData dataWithLength:w * h];
  uint8_t *out = (uint8_t *)luma.mutableBytes;
  for (size_t i = 0; i < w * h; i++) {
    const uint8_t *px = rgb + i * 4;
    out[i] = (uint8_t)fmin(255, 0.2125 * px[0] + 0.7154 * px[1] + 0.0721 * px[2] + 0.5);
  }
  CGContextRelease(bitmap);
  CGColorSpaceRef gray = CGColorSpaceCreateDeviceGray();
  CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)luma);
  CGImageRef image = CGImageCreate(w, h, 8, 8, w, gray, (CGBitmapInfo)kCGImageAlphaNone, provider, nullptr, false, kCGRenderingIntentDefault);
  CGDataProviderRelease(provider);
  CGColorSpaceRelease(gray);
  return image;
}

static void drawGroup(CGContextRef ctx, const AstryxVectorNode &g, CGAffineTransform m, CGFloat k, CGRect bounds, CGFloat scale)
{
  CGContextSaveGState(ctx);
  if (g.clip) {
    CGPathRef clip = CGPathCreateCopyByTransformingPath(g.clip, &m);
    CGContextAddPath(ctx, clip);
    if (g.clipEvenOdd) CGContextEOClip(ctx);
    else CGContextClip(ctx);
    CGPathRelease(clip);
  }
  if (g.hasMask && g.luminance) {
    CGImageRef image = createLuminanceMask(g.mask, m, k, bounds, scale);
    if (!image) {
      CGContextRestoreGState(ctx);
      return;
    }
    // Clip-to-mask places the image's bottom row at the rect's origin in user space. The mask was drawn in the same
    // user coordinates as this context (the view's: UIKit's flipped context, or a mask bitmap's unflipped one), with
    // user y = 0 on its bottom row, so it lands where it was drawn in both; no flip either way.
    CGContextClipToMask(ctx, bounds, image);
    CGImageRelease(image);
  }
  bool alphaMask = g.hasMask && !g.luminance;
  bool layer = g.opacity < 1 || alphaMask;
  if (g.opacity < 1) CGContextSetAlpha(ctx, fmax(0, g.opacity));
  if (layer) CGContextBeginTransparencyLayer(ctx, nullptr);
  drawNodes(ctx, g.children, m, k, bounds, scale);
  if (alphaMask) {
    // Inside a transparency layer the blend mode starts at normal; the nested layer is composited destination-in when
    // it ends, so the children keep only where the mask has alpha.
    CGContextSetBlendMode(ctx, kCGBlendModeDestinationIn);
    CGContextBeginTransparencyLayer(ctx, nullptr);
    drawNodes(ctx, g.mask, m, k, bounds, scale);
    CGContextEndTransparencyLayer(ctx);
  }
  if (layer) CGContextEndTransparencyLayer(ctx);
  CGContextRestoreGState(ctx);
}

static void drawNodes(CGContextRef ctx, const std::vector<AstryxVectorNode> &nodes, CGAffineTransform m, CGFloat k, CGRect bounds, CGFloat scale)
{
  for (const auto &s : nodes) {
    if (s.group) drawGroup(ctx, s, m, k, bounds, scale);
    else if (s.path) drawShape(ctx, s, m, k);
  }
}

- (void)drawRect:(CGRect)rect
{
  CGContextRef ctx = UIGraphicsGetCurrentContext();
  if (!ctx) return;
  [self drawInContext:ctx scale:self.window.screen.scale ?: self.traitCollection.displayScale ?: 2];
}

- (void)drawInContext:(CGContextRef)ctx scale:(CGFloat)scale
{
  if (!ctx || _nodes.empty()) return;
  CGAffineTransform m = [self boxTransform];
  CGFloat k = sqrt(fabs(m.a * m.d - m.b * m.c));
  drawNodes(ctx, _nodes, m, k, self.bounds, scale);
}

@end

UIImage *AstryxVectorImageFromScene(NSString *json, CGSize size, CGFloat scale)
{
  if (json.length == 0 || !(size.width > 0) || !(size.height > 0)) return nil;
  AstryxVectorRead read = readScene(std::string(json.UTF8String));
  if (read.reason != nil || read.nodes.empty()) {
    for (auto &node : read.nodes) releaseNode(node);
    return nil;
  }
  // The canvas owns the nodes (released with it) and places the scene's box in `size` as the view would.
  AstryxVectorCanvas *canvas = [[AstryxVectorCanvas alloc] initWithFrame:CGRectMake(0, 0, size.width, size.height)];
  [canvas setNodes:std::move(read.nodes) box:read.box hasBox:read.hasBox fit:read.fit alignX:read.ax alignY:read.ay];
  UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat preferredFormat];
  format.opaque = NO;
  if (scale > 0) format.scale = scale;
  CGFloat pixelScale = format.scale;
  UIImage *image = [[[UIGraphicsImageRenderer alloc] initWithSize:size format:format] imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [canvas drawInContext:context.CGContext scale:pixelScale];
  }];
  return [image imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate];
}

@implementation AstryxVectorSurfaceView {
  AstryxVectorCanvas *_canvas;
  std::string _scene;
  NSString *_pendingReason;
  NSString *_pendingMessage;
  // Large Content Viewer image (revision 2).
  BOOL _isLargeContentImage;
  BOOL _largeContentDirty;
  CGRect _box;
  BOOL _hasBox;
  UIImage *_largeContentImage;
  BOOL _largeContentMirrored;
  __weak UIView *_largeContentTarget;
  BOOL _sceneChanged;
  __weak id<AstryxVectorViewEvents> _eventSink;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _canvas = [[AstryxVectorCanvas alloc] initWithFrame:self.bounds];
    _canvas.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_canvas];
    self.userInteractionEnabled = NO;
  }
  return self;
}

#pragma mark AstryxVectorViewHost

- (NSString *)scene
{
  return _scene.empty() ? nil : [[NSString alloc] initWithBytes:_scene.data() length:_scene.size() encoding:NSUTF8StringEncoding];
}

- (void)setScene:(NSString *)scene
{
  const char *bytes = scene.UTF8String;
  [self setSceneBytes:bytes != nullptr ? std::string(bytes) : std::string()];
}

- (void)setSceneData:(NSData *)sceneData
{
  [self setSceneBytes:sceneData.length > 0 ? std::string((const char *)sceneData.bytes, sceneData.length) : std::string()];
}

- (void)setSceneBytes:(std::string)scene
{
  if (scene == _scene) return;
  _scene = std::move(scene);
  _sceneChanged = YES;
}

- (BOOL)isLargeContentImage
{
  return _isLargeContentImage;
}

- (void)setIsLargeContentImage:(BOOL)isLargeContentImage
{
  _isLargeContentImage = isLargeContentImage;
}

- (id<AstryxVectorViewEvents>)eventSink
{
  return _eventSink;
}

- (void)setEventSink:(id<AstryxVectorViewEvents>)eventSink
{
  _eventSink = eventSink;
  [self flushError];
}

/** A changed scene is read once (an error report waits for a sink); then the image follows the props. */
- (void)didUpdateProps
{
  if (_sceneChanged) {
    _sceneChanged = NO;
    [self load];
    _largeContentDirty = YES;
  }
  [self syncLargeContentImage];
}

#pragma mark Engine extras

- (void)prepareForReuse
{
  [self releaseLargeContentTarget];
  _isLargeContentImage = NO;
  _largeContentImage = nil;
  _largeContentDirty = NO;
  _box = CGRectZero;
  _hasBox = NO;
  _scene.clear();
  _sceneChanged = NO;
  _pendingReason = nil;
  _pendingMessage = nil;
  [_canvas setNodes:std::vector<AstryxVectorNode>() box:CGRectZero hasBox:NO fit:@"meet" alignX:0.5 alignY:0.5];
}

- (void)ancestorsDidChange
{
  [self syncLargeContentImage];
}

- (void)ownerTransformDidChange
{
  // A mirroring transform applied after the first drawing (an engine sets the owner's layer transform) flips it.
  if (_largeContentImage != nil && [self ownerIsMirrored] != _largeContentMirrored) {
    _largeContentDirty = YES;
    [self syncLargeContentImage];
  }
}

#pragma mark Large Content image

/** Whether the owner's layer (else this view's) is flipped horizontally: right-to-left mirroring. */
- (BOOL)ownerIsMirrored
{
  return (_ownerView ?: self).layer.transform.m11 < 0;
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self syncLargeContentImage];
}

- (void)willMoveToWindow:(UIWindow *)newWindow
{
  if (newWindow == nil) [self releaseLargeContentTarget];
  [super willMoveToWindow:newWindow];
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  // The image is drawn at the display's scale: a new scale (another display) draws it again.
  if (_largeContentImage != nil && previousTraitCollection.displayScale != self.traitCollection.displayScale) {
    _largeContentDirty = YES;
    [self syncLargeContentImage];
  }
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self ownerTransformDidChange];
}

- (void)didMoveToSuperview
{
  [super didMoveToSuperview];
  [self syncLargeContentImage];
}

/** The scene as the HUD's template image: AstryxLargeContentImageSide points on the box's long side, flipped when mirrored. */
- (nullable UIImage *)renderLargeContentImage
{
  CGFloat side = AstryxLargeContentImageSide;
  CGSize size = CGSizeMake(side, side);
  CGRect box = _hasBox ? _box : self.bounds;
  if (box.size.width > 0 && box.size.height > 0) {
    CGFloat w = box.size.width, h = box.size.height;
    size = w >= h ? CGSizeMake(side, side * h / w) : CGSizeMake(side * w / h, side);
  }
  CGFloat scale = self.traitCollection.displayScale > 0 ? self.traitCollection.displayScale : 0;
  _largeContentMirrored = [self ownerIsMirrored];
  UIImage *image = AstryxVectorImageFromScene([NSString stringWithUTF8String:_scene.c_str()], size, scale);
  if (image != nil && _largeContentMirrored) {
    image = [[image imageWithHorizontallyFlippedOrientation] imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate];
  }
  return image;
}

/** Puts this view's image on its control (or takes it off): after props, and whenever the view moves. */
- (void)syncLargeContentImage
{
  AstryxVectorLargeContentTargetFinder finder = _largeContentTargetFinder;
  UIView *target = _isLargeContentImage && self.window != nil && !_scene.empty() && finder != nil ? finder(self) : nil;
  if (target != _largeContentTarget) [self releaseLargeContentTarget];
  if (target == nil) return;
  if (_largeContentDirty || _largeContentImage == nil) {
    _largeContentImage = [self renderLargeContentImage];
    _largeContentDirty = NO;
  }
  if (_largeContentImage == nil) return;
  target.largeContentImage = _largeContentImage;
  target.scalesLargeContentImage = YES;
  _largeContentTarget = target;
}

/** Takes this view's image off its control, only where it is still this view's. */
- (void)releaseLargeContentTarget
{
  UIView *target = _largeContentTarget;
  _largeContentTarget = nil;
  if (target == nil || _largeContentImage == nil || target.largeContentImage != _largeContentImage) return;
  target.largeContentImage = nil;
  target.scalesLargeContentImage = NO;
}

/** Reports a scene that was not drawn; held until a sink is set (an engine may apply the first props before it). */
- (void)reportReason:(NSString *)reason message:(NSString *)message
{
  _pendingReason = reason;
  _pendingMessage = message;
  [self flushError];
}

- (void)flushError
{
  id<AstryxVectorViewEvents> sink = _eventSink;
  if (!_pendingReason || sink == nil) return;
  NSString *reason = _pendingReason;
  NSString *message = _pendingMessage;
  _pendingReason = nil;
  _pendingMessage = nil;
  [sink onVectorError:reason message:message];
}

- (void)load
{
  _pendingReason = nil;
  AstryxVectorRead read = readScene(_scene);
  _box = read.box;
  _hasBox = read.hasBox;
  [_canvas setNodes:std::move(read.nodes) box:read.box hasBox:read.hasBox fit:read.fit alignX:read.ax alignY:read.ay];
  if (read.reason != nil) [self reportReason:read.reason message:read.message];
}

@end

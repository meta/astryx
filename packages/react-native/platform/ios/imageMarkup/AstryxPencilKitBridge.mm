// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPencilKitBridge: PencilKit for the markup screen (AstryxImageMarkupPresenter.swift), loaded at the first markup
// instead of at launch. Core does not link PencilKit: it added ~10 ms and 119 images to every app's launch (dyld, iOS 26.2
// simulator) for a screen few apps open. A Swift `import PencilKit` would link it back in (Swift autolinks the frameworks
// it imports), and so would this file importing PencilKit's header under Clang modules, so the framework is loaded with
// dlopen and its classes are reached by name; the declarations below are the members used, as the iOS SDK declares
// them. The Swift screen reaches this class by name too (NSClassFromString) through the @objc protocol it declares with
// the same selectors (AstryxPencilKitBridging), the module's pattern for crossing between the Swift and Objective-C++
// halves (AstryxImageMarkupPresenting.h goes the other way).
#import <UIKit/UIKit.h>
#import <dlfcn.h>
#import <objc/runtime.h>

NS_ASSUME_NONNULL_BEGIN

@protocol AstryxPKCanvasView <NSObject>
@property (nonatomic, copy) id drawing;
@property (nonatomic, copy) id tool;
@property (nonatomic, assign) NSUInteger drawingPolicy;
@property (nonatomic, weak, nullable) id delegate;
@end

@protocol AstryxPKDrawing <NSObject>
- (instancetype)initWithStrokes:(NSArray *)strokes;
@property (nonatomic, readonly) NSArray *strokes;
- (UIImage *)imageFromRect:(CGRect)rect scale:(CGFloat)scale;
@end

@protocol AstryxPKInkingTool <NSObject>
- (instancetype)initWithInkType:(NSString *)type color:(UIColor *)color width:(CGFloat)width;
@property (nonatomic, readonly) id ink;
@end

@protocol AstryxPKInk <NSObject>
- (instancetype)initWithInkType:(NSString *)type color:(UIColor *)color;
@end

@protocol AstryxPKToolPicker <NSObject>
@property (nonatomic, strong) id selectedTool;
- (void)addObserver:(id)observer;
- (void)removeObserver:(id)observer;
- (void)setVisible:(BOOL)visible forFirstResponder:(UIResponder *)responder;
@end

@protocol AstryxPKStrokePoint <NSObject>
- (instancetype)initWithLocation:(CGPoint)location
                      timeOffset:(NSTimeInterval)timeOffset
                            size:(CGSize)size
                         opacity:(CGFloat)opacity
                           force:(CGFloat)force
                         azimuth:(CGFloat)azimuth
                        altitude:(CGFloat)altitude;
@end

@protocol AstryxPKStrokePath <NSObject>
- (instancetype)initWithControlPoints:(NSArray *)controlPoints creationDate:(NSDate *)creationDate;
@end

@protocol AstryxPKStroke <NSObject>
- (instancetype)initWithInk:(id)ink strokePath:(id)strokePath;
@end

// PKCanvasViewDrawingPolicyAnyInput (PKCanvasView.h).
static const NSUInteger kAstryxPKDrawingPolicyAnyInput = 1;

/** The bridge's members (AstryxPencilKitBridging in AstryxImageMarkupPresenter.swift declares the same selectors). */
@interface AstryxPencilKitBridge : NSObject
@end

/** PencilKit, loaded once per process; NO when it cannot be loaded. */
static BOOL AstryxPencilKitLoaded(void)
{
  static BOOL loaded = NO;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    loaded = NSClassFromString(@"PKCanvasView") != nil ||
        (dlopen("/System/Library/Frameworks/PencilKit.framework/PencilKit", RTLD_NOW | RTLD_GLOBAL) != NULL &&
         NSClassFromString(@"PKCanvasView") != nil);
  });
  return loaded;
}

/** PKInkTypePen, read from the loaded framework (its value as a fallback). */
static NSString *AstryxPKInkTypePen(void)
{
  void *symbol = dlsym(RTLD_DEFAULT, "PKInkTypePen");
  NSString *pen = symbol != NULL ? *(NSString *const *)symbol : nil;
  return pen.length > 0 ? pen : @"com.apple.ink.pen";
}

/** `[class alloc]` by name, returned +1 (the caller's init consumes it; nothing uninitialized waits in an autorelease pool). */
static id AstryxPKAlloc(NSString *className) NS_RETURNS_RETAINED;
static id AstryxPKAlloc(NSString *className)
{
  return [NSClassFromString(className) alloc];
}

@implementation AstryxPencilKitBridge

- (BOOL)isAvailable
{
  return AstryxPencilKitLoaded();
}

/** A canvas any input draws on (finger and Pencil), transparent; nil when PencilKit is not available. */
- (nullable UIView *)canvasView
{
  if (!AstryxPencilKitLoaded()) return nil;
  UIView<AstryxPKCanvasView> *canvas = [(UIView<AstryxPKCanvasView> *)AstryxPKAlloc(@"PKCanvasView") initWithFrame:CGRectZero];
  canvas.drawingPolicy = kAstryxPKDrawingPolicyAnyInput;
  return canvas;
}

/** The system tool picker; nil when PencilKit is not available. */
- (nullable NSObject *)toolPicker
{
  if (!AstryxPencilKitLoaded()) return nil;
  return [AstryxPKAlloc(@"PKToolPicker") init];
}

/** A pen of that colour and width. */
- (nullable NSObject *)penWithColor:(UIColor *)color width:(CGFloat)width
{
  if (!AstryxPencilKitLoaded()) return nil;
  return [(id<AstryxPKInkingTool>)AstryxPKAlloc(@"PKInkingTool") initWithInkType:AstryxPKInkTypePen() color:color width:width];
}

- (void)setTool:(NSObject *)tool onCanvas:(UIView *)canvas
{
  ((UIView<AstryxPKCanvasView> *)canvas).tool = tool;
}

/** The canvas's delegate, declared as conforming to PKCanvasViewDelegate (its selectors are the delegate's own). */
- (void)setCanvasDelegate:(NSObject *)delegate onCanvas:(UIView *)canvas
{
  Protocol *protocol = objc_getProtocol("PKCanvasViewDelegate");
  if (protocol != nil && ![delegate.class conformsToProtocol:protocol]) class_addProtocol(delegate.class, protocol);
  ((UIView<AstryxPKCanvasView> *)canvas).delegate = delegate;
}

/** The picker shows with `tool` selected while the canvas is first responder, and hands its tools to the canvas. */
- (void)showToolPicker:(NSObject *)picker forCanvas:(UIView *)canvas selectedTool:(NSObject *)tool
{
  id<AstryxPKToolPicker> toolPicker = (id<AstryxPKToolPicker>)picker;
  toolPicker.selectedTool = tool;
  [toolPicker addObserver:canvas];
  [toolPicker setVisible:YES forFirstResponder:canvas];
}

- (void)hideToolPicker:(NSObject *)picker forCanvas:(UIView *)canvas
{
  id<AstryxPKToolPicker> toolPicker = (id<AstryxPKToolPicker>)picker;
  [toolPicker setVisible:NO forFirstResponder:canvas];
  [toolPicker removeObserver:canvas];
}

/** The canvas's drawing (a value: later strokes do not change it). */
- (NSObject *)drawingOfCanvas:(UIView *)canvas
{
  return ((UIView<AstryxPKCanvasView> *)canvas).drawing;
}

- (NSInteger)strokeCountOfDrawing:(NSObject *)drawing
{
  return (NSInteger)((id<AstryxPKDrawing>)drawing).strokes.count;
}

/** The drawing's strokes in `rect` (canvas points) at `scale`, in the current trait collection's appearance. */
- (UIImage *)imageOfDrawing:(NSObject *)drawing rect:(CGRect)rect scale:(CGFloat)scale
{
  return [(id<AstryxPKDrawing>)drawing imageFromRect:rect scale:scale];
}

/**
 * One stroke on the canvas through `points` (canvas points), `width` points wide over `duration` seconds, in the
 * canvas's current inking tool's ink (a red pen when its tool is not an inking tool).
 */
- (void)appendStrokeOnCanvas:(UIView *)canvas points:(NSArray<NSValue *> *)points width:(CGFloat)width duration:(NSTimeInterval)duration
{
  UIView<AstryxPKCanvasView> *view = (UIView<AstryxPKCanvasView> *)canvas;
  id tool = view.tool;
  Class inkingTool = NSClassFromString(@"PKInkingTool");
  id ink = (inkingTool != nil && [tool isKindOfClass:inkingTool]) ? ((id<AstryxPKInkingTool>)tool).ink : nil;
  if (ink == nil) ink = [(id<AstryxPKInk>)AstryxPKAlloc(@"PKInk") initWithInkType:AstryxPKInkTypePen() color:UIColor.systemRedColor];
  NSMutableArray *controlPoints = [NSMutableArray arrayWithCapacity:points.count];
  NSUInteger last = points.count > 1 ? points.count - 1 : 1;
  for (NSUInteger index = 0; index < points.count; index++) {
    [controlPoints addObject:[(id<AstryxPKStrokePoint>)AstryxPKAlloc(@"PKStrokePoint") initWithLocation:points[index].CGPointValue
                                                                                              timeOffset:duration * (NSTimeInterval)index / (NSTimeInterval)last
                                                                                                    size:CGSizeMake(width, width)
                                                                                                 opacity:1
                                                                                                   force:1
                                                                                                 azimuth:0
                                                                                                altitude:M_PI_2]];
  }
  id path = [(id<AstryxPKStrokePath>)AstryxPKAlloc(@"PKStrokePath") initWithControlPoints:controlPoints creationDate:[NSDate date]];
  id stroke = [(id<AstryxPKStroke>)AstryxPKAlloc(@"PKStroke") initWithInk:ink strokePath:path];
  NSArray *strokes = [((id<AstryxPKDrawing>)view.drawing).strokes arrayByAddingObject:stroke];
  view.drawing = [(id<AstryxPKDrawing>)AstryxPKAlloc(@"PKDrawing") initWithStrokes:strokes];
}

@end

NS_ASSUME_NONNULL_END

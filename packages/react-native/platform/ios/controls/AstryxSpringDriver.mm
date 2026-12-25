// Copyright (c) Meta Platforms, Inc. and affiliates.

#import "AstryxSpringDriver.h"

#include <algorithm>

#import <AstryxPlatform/AstryxDisplayLinkPolicy.h>

#import "AstryxSpring.h"

@implementation AstryxSpringDriver {
  __weak id _owner;
  AstryxSpringFrameHandler _handler;
  CADisplayLink *_link;
  CFTimeInterval _last;
}

- (instancetype)initWithOwner:(id)owner frameHandler:(AstryxSpringFrameHandler)handler
{
  if (self = [super init]) {
    _owner = owner;
    _handler = [handler copy];
  }
  return self;
}

- (BOOL)isRunning
{
  return _link != nil;
}

- (void)start
{
  if (_link != nil || _owner == nil) return;
  _last = CACurrentMediaTime();
  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];
  // A settle runs on its own: the animating phase of the shared frame-rate policy (Low Power Mode caps it).
  AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseAnimating);
  [_link addToRunLoop:[NSRunLoop mainRunLoop] forMode:NSRunLoopCommonModes];
}

- (void)stop
{
  [_link invalidate];
  _link = nil;
}

- (void)tick:(CADisplayLink *)link
{
  // Keeps this driver alive to the end of the frame: invalidating the link below releases the link's hold on it.
  AstryxSpringDriver *keepAlive __attribute__((objc_precise_lifetime)) = self;
  (void)keepAlive;
  // The owner went away mid-motion (deallocated without leaving a window): nothing to drive; the link stops here, which
  // also releases this driver.
  id owner = _owner;
  if (owner == nil) {
    [self stop];
    return;
  }
  CFTimeInterval now = CACurrentMediaTime();
  CFTimeInterval dt = std::min(astryx::motion::kMaxFrame, now - _last);
  _last = now;
  _handler(owner, dt);
}

- (void)dealloc
{
  [_link invalidate];
}

@end

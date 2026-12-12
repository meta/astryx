// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. See AstryxEngineHooks.h.
#import "AstryxEngineHooks.h"

static AstryxMainQueueSyncRunner sMainQueueSyncRunner;
static AstryxKeyWindowProvider sKeyWindowProvider;

static BOOL AstryxRunningInAppExtension(void)
{
  return [[[[NSBundle mainBundle] bundlePath] pathExtension] isEqualToString:@"appex"];
}

void AstryxSetMainQueueSyncRunner(AstryxMainQueueSyncRunner runner)
{
  @synchronized([NSBundle class]) {
    sMainQueueSyncRunner = [runner copy];
  }
}

void AstryxRunOnMainQueueSync(dispatch_block_t block)
{
  AstryxMainQueueSyncRunner runner;
  @synchronized([NSBundle class]) {
    runner = sMainQueueSyncRunner;
  }
  if (runner != nil) {
    runner(block);
  } else if (NSThread.isMainThread) {
    block();
  } else {
    dispatch_sync(dispatch_get_main_queue(), block);
  }
}

void AstryxSetKeyWindowProvider(AstryxKeyWindowProvider provider)
{
  @synchronized([NSBundle class]) {
    sKeyWindowProvider = [provider copy];
  }
}

UIWindow *AstryxHostKeyWindow(void)
{
  AstryxKeyWindowProvider provider;
  @synchronized([NSBundle class]) {
    provider = sKeyWindowProvider;
  }
  if (provider != nil) return provider();
  UIApplication *application = AstryxSharedApplication();
  for (UIScene *scene in application.connectedScenes) {
    if ([scene isKindOfClass:UIWindowScene.class] && scene.activationState == UISceneActivationStateForegroundActive) {
      return ((UIWindowScene *)scene).keyWindow;
    }
  }
  return nil;
}

UIApplication *AstryxSharedApplication(void)
{
  if (AstryxRunningInAppExtension()) return nil;
  return [[UIApplication class] performSelector:@selector(sharedApplication)];
}

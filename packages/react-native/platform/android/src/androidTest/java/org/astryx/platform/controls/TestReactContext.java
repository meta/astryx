// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented tests only: a React context with no React instance whose event dispatcher drops every event, so a native
// view created outside a surface (DetachedTextChangeTest) can dispatch its events. Java because React Native declares
// EventDispatcherProvider and BlackHoleEventDispatcher Kotlin-internal (public in bytecode).
package org.astryx.platform.controls;

import android.content.Context;
import com.facebook.react.bridge.BridgeReactContext;
import com.facebook.react.uimanager.events.BlackHoleEventDispatcher;
import com.facebook.react.uimanager.events.EventDispatcher;
import com.facebook.react.uimanager.events.EventDispatcherProvider;

final class TestReactContext extends BridgeReactContext implements EventDispatcherProvider {
  public TestReactContext(Context context) {
    super(context);
  }

  @Override
  public EventDispatcher getEventDispatcher() {
    return BlackHoleEventDispatcher.INSTANCE;
  }
}

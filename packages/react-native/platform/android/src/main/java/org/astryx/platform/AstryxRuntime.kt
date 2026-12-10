// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxRuntime: which React Native host a context belongs to. Two hosts share one process when a host app runs a
// Preview project (its own runtime beside the app's), so a table one module or view of every runtime reads — players by
// id, views by player, sessions by id — is keyed by host, never by a JavaScript-chosen id alone. The host of a
// ThemedReactContext (a view's) is its ReactApplicationContext; a ReactApplicationContext is its own host. Identity,
// not equality: one host, one context object.
package org.astryx.platform

import com.facebook.react.bridge.ReactContext
import com.facebook.react.uimanager.ThemedReactContext

internal object AstryxRuntime {
  /** The host context `context` belongs to: a view's ThemedReactContext resolves to its ReactApplicationContext. */
  fun hostOf(context: ReactContext): ReactContext = if (context is ThemedReactContext) context.reactApplicationContext else context

  /** Whether `a` and `b` belong to the same host (the same ReactApplicationContext object). */
  fun sameHost(a: ReactContext, b: ReactContext): Boolean = hostOf(a) === hostOf(b)
}

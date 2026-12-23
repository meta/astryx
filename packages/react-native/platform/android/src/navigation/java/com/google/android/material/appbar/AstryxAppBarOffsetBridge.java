// Copyright (c) Meta Platforms, Inc. and affiliates.

package com.google.android.material.appbar;

import androidx.annotation.NonNull;

/**
 * Lab code: not a support claim. Drives an AppBarLayout's collapse from a scroll offset the Astryx stack host reads on
 * the UI thread
 * (React Native's scroll views do not nested-scroll reliably, so the CoordinatorLayout behaviour never runs): the host
 * moves the bar up by the offset itself and tells the AppBarLayout here, which updates its listeners —
 * CollapsingToolbarLayout's pins the toolbar, scales the title between its expanded and collapsed positions and shows its
 * scrim, exactly as under a CoordinatorLayout. {@code onOffsetChanged} is package-private, hence this package.
 *
 * <p>Built against Material 1.14.0 (platform/android/build.gradle declares it as a normal dependency, so an app may
 * resolve a newer one). If a newer Material lacks the member, the first call's {@link LinkageError} disables the bridge
 * for the process ({@link #isUsable()} turns false): the bar still moves up with the content, but the large title no
 * longer scales into the toolbar. AstryxAppBarOffsetBridgeTest checks the member against the resolved version.
 */
public final class AstryxAppBarOffsetBridge {
  private AstryxAppBarOffsetBridge() {}

  private static volatile boolean sUsable = true;
  private static volatile LinkageError sFailure; // null until a LinkageError disables the bridge
  private static volatile boolean sFailureLogged;

  /** Whether the bridge still works in this process (false after the first LinkageError). */
  public static boolean isUsable() {
    return sUsable;
  }

  /**
   * The bar is collapsed by {@code -offset} px (0 = expanded; {@code -getTotalScrollRange()} = collapsed). Answers false
   * (and does nothing) once the bridge is unusable.
   */
  public static boolean dispatchOffset(@NonNull AppBarLayout appBarLayout, int offset) {
    if (!sUsable) return false;
    try {
      appBarLayout.onOffsetChanged(offset);
      return true;
    } catch (LinkageError error) {
      if (sFailure == null) sFailure = error;
      sUsable = false;
      return false;
    }
  }

  /** The LinkageError that disabled the bridge, if one did. */
  public static LinkageError failure() {
    return sFailure;
  }

  /** True once per process after the bridge failed: the caller logs the failure then (one line, never per scroll). */
  public static synchronized boolean claimFailureLog() {
    if (sUsable || sFailureLogged) return false;
    sFailureLogged = true;
    return true;
  }

  /** Test seam (JVM tests only). */
  static void setUsableForTesting(boolean usable) {
    sUsable = usable;
    sFailure = null;
    sFailureLogged = false;
  }
}

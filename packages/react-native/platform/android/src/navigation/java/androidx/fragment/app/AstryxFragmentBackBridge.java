// Copyright (c) Meta Platforms, Inc. and affiliates.

package androidx.fragment.app;

import androidx.activity.BackEventCompat;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Set;

/**
 * Lab code: not a support claim. Lets the Astryx stack host drive a child FragmentManager's predictive
 * back from its own {@link androidx.activity.OnBackPressedCallback}.
 *
 * <p>Why: FragmentManager registers its own back callback with the activity's dispatcher, tied to its parent fragment's
 * lifecycle, and the dispatcher asks the most recently added callback first. React Native's ReactActivity adds its
 * always-enabled callback (JavaScript's BackHandler) with the activity's lifecycle, and both are re-added on every
 * ON_START — the activity's after its fragments' — so after the app returns from the background React Native's callback
 * would come first and the stack's predictive back would never run. The stack host therefore keeps a callback of its own
 * that it re-adds after the host fragment resumes, and forwards the gesture to the FragmentManager through this class:
 * the same calls FragmentManager's own callback makes (fragment 1.8.x), which are package-private, hence this package.
 * The host also makes its host fragment the primary navigation fragment while it takes back, so the FragmentManager's
 * own enabled state (which {@code handleOnBackPressed} reads) agrees.
 *
 * <p>Built against androidx.fragment 1.8.9 (platform/android/build.gradle declares it as a normal dependency, so an app
 * may resolve a newer one). These members are not public API: a newer fragment can rename or remove them, which shows
 * up as a {@link LinkageError} (NoSuchFieldError, NoSuchMethodError, IllegalAccessError) on the first call. Every call
 * here catches it, answers {@code false}, and marks the bridge unusable for the process; the host then pops without the
 * predictive scrub (a plain {@code popBackStack()} with the screen transitions) and logs the cause once
 * ({@link #failure()}). AstryxFragmentBackBridgeTest checks the members against the resolved fragment version.
 */
public final class AstryxFragmentBackBridge {
  private AstryxFragmentBackBridge() {}

  private static volatile boolean sUsable = true;
  private static volatile LinkageError sFailure; // null until a LinkageError disables the bridge

  /** Whether the bridge still works in this process (false after the first LinkageError). */
  public static boolean isUsable() {
    return sUsable;
  }

  /** The LinkageError that disabled the bridge, if one did. */
  @Nullable
  public static LinkageError failure() {
    return sFailure;
  }

  private static boolean disable(@NonNull LinkageError error) {
    if (sFailure == null) sFailure = error;
    sUsable = false;
    return false;
  }

  /** The predictive back gesture started: seek the pop of the top back stack entry (its transitions). */
  public static boolean started(@NonNull FragmentManager fragmentManager) {
    if (!sUsable) return false;
    try {
      fragmentManager.prepareBackStackTransition();
      return true;
    } catch (LinkageError error) {
      return disable(error);
    }
  }

  /** The gesture moved: scrub the prepared pop. */
  public static boolean progressed(@NonNull FragmentManager fragmentManager, @NonNull BackEventCompat backEvent) {
    if (!sUsable) return false;
    try {
      BackStackRecord transitioning = fragmentManager.mTransitioningOp;
      if (transitioning == null) return true;
      Set<SpecialEffectsController> controllers =
          fragmentManager.collectChangedControllers(new ArrayList<>(Collections.singletonList(transitioning)), 0, 1);
      for (SpecialEffectsController controller : controllers) controller.processProgress(backEvent);
      for (FragmentManager.OnBackStackChangedListener listener : fragmentManager.mBackStackChangeListeners) {
        listener.onBackStackChangeProgressed(backEvent);
      }
      return true;
    } catch (LinkageError error) {
      return disable(error);
    }
  }

  /** The gesture completed (or a non-predictive back press after {@link #started}): commit the pop. */
  public static boolean completed(@NonNull FragmentManager fragmentManager) {
    if (!sUsable) return false;
    try {
      fragmentManager.handleOnBackPressed();
      return true;
    } catch (LinkageError error) {
      return disable(error);
    }
  }

  /** The gesture was cancelled: put the prepared pop back. */
  public static boolean cancelled(@NonNull FragmentManager fragmentManager) {
    if (!sUsable) return false;
    try {
      fragmentManager.cancelBackStackTransition();
      return true;
    } catch (LinkageError error) {
      return disable(error);
    }
  }

  /** Test seam: put the bridge back to usable (JVM tests only). */
  static void resetForTesting() {
    sUsable = true;
    sFailure = null;
  }

  /** Test seam: disable the bridge as a LinkageError would (JVM tests only). */
  static void disableForTesting(@NonNull LinkageError error) {
    disable(error);
  }
}

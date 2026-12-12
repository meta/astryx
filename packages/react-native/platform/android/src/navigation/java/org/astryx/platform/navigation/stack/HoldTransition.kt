// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The screen a `backPreview: 'shrink'` pop reveals stays still, but it still carries a
// transition: the FragmentManager seeks a pop with the predictive back only when every fragment in it has a seekable
// transition, so a null here made it run the shrink on commit instead of with the gesture. A Visibility whose animator
// changes nothing.
package org.astryx.platform.navigation.stack

import android.animation.Animator
import android.animation.ValueAnimator
import android.view.View
import android.view.ViewGroup
import androidx.transition.TransitionValues
import androidx.transition.Visibility

internal class HoldTransition : Visibility() {
  init {
    duration = SHRINK_REVEAL_MS
  }

  override fun isSeekingSupported(): Boolean = true

  override fun onAppear(sceneRoot: ViewGroup, view: View, startValues: TransitionValues?, endValues: TransitionValues?): Animator =
      ValueAnimator.ofFloat(0f, 1f)

  override fun onDisappear(sceneRoot: ViewGroup, view: View, startValues: TransitionValues?, endValues: TransitionValues?): Animator =
      ValueAnimator.ofFloat(0f, 1f)
}

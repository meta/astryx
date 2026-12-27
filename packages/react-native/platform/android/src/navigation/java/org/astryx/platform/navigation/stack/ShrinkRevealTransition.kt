// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The stack host's `backPreview: 'shrink'` transition: the leaving top of a pop shrinks
// toward the trailing side with rounded corners over the screen it reveals, then fades out (BackPreview's curves,
// JVM-tested). It is a seekable Visibility (androidx.transition 1.5+), so FragmentManager's predictive back scrubs it
// with the gesture (the fraction is the gesture's progress), a cancel returns it to rest and a commit plays the rest. A
// back without a gesture plays it whole with Material's standard easing. Everything it changes on the view is put back
// at the end.
package org.astryx.platform.navigation.stack

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.graphics.Outline
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.view.animation.LinearInterpolator
import androidx.interpolator.view.animation.FastOutSlowInInterpolator
import androidx.transition.TransitionValues
import androidx.transition.Visibility

/** [seeking]: the predictive back drives it (linear: the gesture's progress is the fraction); else played whole, eased. */
/** The shrink's length; HoldTransition matches it so a seek, a cancel or a reverse spans one duration. */
internal const val SHRINK_REVEAL_MS = 300L

internal class ShrinkRevealTransition(private val cornerPx: Float, private val rtl: Boolean, val seeking: Boolean = false) : Visibility() {
  init {
    mode = MODE_OUT
    duration = SHRINK_REVEAL_MS
    // Played whole (a back without the gesture): Material's standard easing. The predictive back's copy (the host swaps it
    // in when the gesture starts) stays linear: the gesture's progress is the fraction, and BackPreview shapes it.
    interpolator = if (seeking) LinearInterpolator() else FastOutSlowInInterpolator()
  }

  override fun isSeekingSupported(): Boolean = true

  override fun onDisappear(sceneRoot: ViewGroup, view: View, startValues: TransitionValues?, endValues: TransitionValues?): Animator {
    val savedProvider = view.outlineProvider
    val savedClip = view.clipToOutline
    var radius = 0f
    view.outlineProvider =
        object : ViewOutlineProvider() {
          override fun getOutline(target: View, outline: Outline) {
            outline.setRoundRect(0, 0, target.width, target.height, radius)
          }
        }
    view.clipToOutline = true
    val direction = if (rtl) -1f else 1f
    fun apply(f: Float) {
      val scale = BackPreview.scale(f)
      view.scaleX = scale
      view.scaleY = scale
      view.translationX = direction * BackPreview.shift(f) * view.width
      view.alpha = BackPreview.alpha(f)
      radius = BackPreview.corner(f) * cornerPx
      view.invalidateOutline()
    }
    return ValueAnimator.ofFloat(0f, 1f).apply {
      addUpdateListener { apply(it.animatedValue as Float) }
      addListener(
          object : AnimatorListenerAdapter() {
            override fun onAnimationEnd(animation: Animator) {
              view.scaleX = 1f
              view.scaleY = 1f
              view.translationX = 0f
              view.alpha = 1f
              view.outlineProvider = savedProvider
              view.clipToOutline = savedClip
            }
          })
    }
  }
}

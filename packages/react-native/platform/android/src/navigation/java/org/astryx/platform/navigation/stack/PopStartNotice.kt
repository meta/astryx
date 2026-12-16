// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation.stack

/**
 * AstryxStackHost's onPopStart order, kept apart from the host view so a JVM test can check it: the notice on
 * the leaving top screen goes out BEFORE the step that starts the pop's fragment transaction (the bridge's seekable
 * preparation for a gesture, popBackStack for a key press or the back arrow), exactly once per pop, and a gesture that is
 * cancelled is followed by gestureCancel — reported here only when no transaction began (the bridge unusable), since the
 * FragmentManager's onBackStackChangeCancelled reports the others.
 *
 * Sources: `gesture` (handleOnBackStarted of an edge swipe), `key` (a back press without a swipe: three-button
 * navigation, a hardware key, TalkBack — whether or not the system animates it: on Android 16 with predictive back for
 * three-button navigation a key press also starts with handleOnBackStarted, its swipe edge then neither left nor right;
 * [startSource] tells them apart), `button` (the app bar's back arrow).
 */
internal class PopStartNotice<S : Any>(private val emit: (S, String) -> Unit, private val emitCancel: (S) -> Unit) {
  /** The screen the running gesture announced, until its press or cancel. */
  private var announced: S? = null

  /**
   * A predictive back starts on [top] (handleOnBackStarted; [source] from [startSource]): the notice, then [prepare]
   * (which may start the transaction).
   */
  fun started(top: S?, source: String, prepare: () -> Unit) {
    announced = top
    top?.let { emit(it, source) }
    prepare()
  }

  /**
   * A back press: the end of a gesture (already announced, whether or not its transaction began) or a press without one,
   * announced here before [pop] starts the transaction.
   */
  fun pressed(top: S?, pop: () -> Unit) {
    val wasAnnounced = announced != null
    announced = null
    if (!wasAnnounced) top?.let { emit(it, SOURCE_KEY) }
    pop()
  }

  /**
   * The gesture is cancelled. [transactionBegan]: the bridge started a seekable pop (the FragmentManager reports the
   * cancel); otherwise the cancel is reported here, so popStart is never left without its pop or gestureCancel.
   */
  fun cancelled(transactionBegan: Boolean, cancel: () -> Unit) {
    val screen = announced
    announced = null
    if (transactionBegan) cancel() else screen?.let(emitCancel)
  }

  /** The app bar's back arrow on [screen]: the notice, then [pop]. */
  fun button(screen: S, pop: () -> Unit) {
    emit(screen, SOURCE_BUTTON)
    pop()
  }

  /** The state was saved mid-gesture: nothing pops, nothing more to report. */
  fun reset() {
    announced = null
  }

  companion object {
    const val SOURCE_GESTURE = "gesture"
    const val SOURCE_KEY = "key"
    const val SOURCE_BUTTON = "button"

    /** BackEventCompat's swipe edges: an edge swipe is a gesture; any other edge (Android 16's EDGE_NONE, 2) a key press. */
    private const val EDGE_LEFT = 0
    private const val EDGE_RIGHT = 1

    /** The source of a predictive back that started with this swipe edge. */
    fun startSource(swipeEdge: Int): String = if (swipeEdge == EDGE_LEFT || swipeEdge == EDGE_RIGHT) SOURCE_GESTURE else SOURCE_KEY
  }
}

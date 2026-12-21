// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackHostView: Astryx's Android stack (the navigation host contract) — the twin of
// ios/navigation/AstryxStackHostView.mm.
//
// Fragments mirrored onto a FragmentManager back stack. When the host reaches a window it adds a host fragment
// (AstryxStackHostFragment, headless) to the nearest FragmentManager above it — the enclosing stack screen fragment's
// child manager when it is nested in another stack, else its runtime's own fragment host (a namespaced runtime's: the
// Embedder's fragment, core AstryxFragmentHosts), otherwise the React activity's (any FragmentActivity: apps need no
// MainActivity change) — and puts that fragment's view, a FragmentContainerView, inside itself. Each React child is an
// AstryxStackScreenView; the host does not add it as a child: it keeps it in `screens` (React's order) and each screen
// enters the host fragment's child FragmentManager as an AstryxStackScreenFragment showing the screen's container.
//
// The router owns the list. After every Fabric mount batch the host reconciles the back stack with its active, not
// natively popped screens (StackPlan.classify, the iOS rule): one more on top is a push (replace + addToBackStack,
// setReorderingAllowed), a prefix is a pop to its top, a new top at the same depth a replace (pop + push together), and
// anything else rebuilds from the common prefix without animation. While a transition runs (a JavaScript change
// animating, or a predictive back gesture) the reconcile waits for its end — committed or cancelled — then re-diffs
// against the ACTUAL back stack, never a queued diff.
//
// Events: onWillShow when a change starts (a predictive back gesture's when it commits, with its chrome, as UIKit's for an
// interactive pop; none for a cancelled one; an animated pop that is not a gesture reports it on its first frame that
// visibly moves a page, not at its fragment transaction, which comes frames before the motion: the system bars follow
// the pop from that frame too),
// onDidShow when the incoming screen's fragment resumes (after its enter transition); onGestureCancel when a predictive
// back gesture is cancelled (no pop is reported); when the stack settles, the screens the FragmentManager removed that
// the router still lists (system back, predictive back, the app bar's back arrow) are marked natively popped and
// reported together in one onNativePop; every inactive screen out of the stack is reported once with onScreenDismissed
// (after its exit transition: its content stays drawn while it leaves). onBackPrevented {source: 'button'}: the back
// arrow while `canPop` is false. onPopStart on the leaving top screen BEFORE the pop's fragment transaction
// begins: {source: 'gesture'} from handleOnBackStarted of an edge swipe (before the bridge prepares the seekable pop),
// 'key' from a back press without a swipe (three-button navigation, a key, TalkBack; also when Android 16 animates it
// through handleOnBackStarted with no swipe edge), 'button' from the app bar's back arrow; a gesture
// that is cancelled is followed by onGestureCancel (also when the bridge is unusable and no transaction ever began).
//
// Back: the host takes system back — the back button, the predictive back gesture (Android 14+), TalkBack's
// back — only while StackPlan.hostTakesBack (depth > 1, the router's `backEnabled`, the top screen's `gestureEnabled`,
// on screen, no transition); then the FragmentManager's predictive back seeks the pop's transitions (Material shared axis
// X, seekable on androidx.transition 1.5+). Otherwise React Native's back callback runs JavaScript's BackHandler, so
// sheets, menus, Modal and the keyboard keep priority and the router pops (without the gesture) or the app goes to the
// background. See AstryxFragmentBackBridge for why the host keeps its own back callback.
//
// Focus: out of touch mode (a keyboard, D-pad, switch access) the screen a push, a replace or a reset brings on top holds
// the window's offers of focus to its views until it takes its initial focus from its own top: when its change settles,
// or when a control first appears in it (focusNewTop). A pop leaves the revealed screen the focus the platform gives it; touch mode is unchanged.
//
// Process death: the host fragment is never restored (StackRestore): a re-created one removes itself and its back stack;
// the remounted JavaScript tree builds the stack again.
//
// Emulator evidence only; not a device, accessibility or support claim.
package org.astryx.platform.navigation.stack

import org.astryx.platform.seam.AstryxStackHostEvents
import org.astryx.platform.seam.AstryxStackHostHost
import org.astryx.platform.seam.AstryxStackHostSeamColorScheme
import org.astryx.platform.seam.AstryxStackHostSeamStackBackPreventedEventSource
import org.astryx.platform.seam.AstryxStackHostSeamStackPopStartEventSource
import android.content.Context
import android.graphics.RectF
import android.util.Log
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import androidx.activity.BackEventCompat
import androidx.activity.OnBackPressedCallback
import androidx.activity.findViewTreeOnBackPressedDispatcherOwner
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.fragment.app.AstryxFragmentBackBridge
import androidx.fragment.app.Fragment
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentManager
import androidx.fragment.app.FragmentTransaction
import androidx.transition.Fade
import androidx.transition.Transition
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ReactOverflowView
import com.facebook.react.uimanager.ViewProps
import com.google.android.material.transition.MaterialSharedAxis
import org.astryx.platform.appearance.AstryxNightMode
import org.astryx.platform.appearance.AstryxWindowStatusBars
import org.astryx.platform.R
import org.astryx.platform.navigation.AstryxNavigationEngine
import org.astryx.platform.navigation.AstryxTabReselectTarget
import org.astryx.platform.navigation.BarModeTracker
import org.astryx.platform.navigation.NavigationTheme
import org.astryx.platform.navigation.tabs.AstryxTabScreenView

public class AstryxStackHostView(context: Context, internal val engine: AstryxNavigationEngine) : ViewGroup(context), AstryxStackHostHost {
  // Props (AstryxStackHostHost: the manager writes each changed prop here, then calls didUpdateProps).
  private var navKey = ""
  override var navigatorKey: String?
    get() = navKey
    set(value) {
      navKey = value ?: ""
    }
  override var canPop: Boolean = false
    set(value) {
      if (field == value) return
      field = value
      updateBackGate()
    }
  /** iOS's pop recognizers; on Android back follows `backEnabled` (system back and predictive back are one input). */
  override var swipeEnabled: Boolean = false
  override var backEnabled: Boolean = false
    set(value) {
      if (field == value) return
      field = value
      updateBackGate()
    }
  internal var popToRootAllowed = false
  override var popToRootEnabled: Boolean
    get() = popToRootAllowed
    set(value) {
      popToRootAllowed = value
    }
  /** `unspecified` | `light` | `dark`: the screens' app bars take it (NavigationTheme). */
  override var colorScheme: AstryxStackHostSeamColorScheme = AstryxStackHostSeamColorScheme.UNSPECIFIED
    set(value) {
      field = value
      schemeName = value.wire
    }
  /** The scheme's name, as the screens' app bars take it (NavigationTheme). */
  internal var schemeName = "unspecified"
    private set(value) {
      val next = NavigationTheme.schemeOf(value)
      if (field == next) return
      field = next
      if (barMode.schemeChanged(next, currentNight())) for (screen in screens) screen.colorSchemeChanged(next)
    }
  /** The scheme and the system night bits the app bars were last coloured in (BarModeTracker). */
  private val barMode = BarModeTracker("unspecified", currentNight())

  private fun currentNight(): Int = AstryxNightMode.nightOf(context.resources.configuration.uiMode)

  // A live light/dark switch while the screens stay (the activity handles `uiMode`; AstryxNightMode): Material views keep
  // the colours they were created with, so with an `unspecified` scheme each screen's bar is recoloured in place in the new
  // mode (AstryxScreenAppBar.recolor), as a scheme change does; a forced scheme already draws its own mode. The bar is
  // never built again for a switch: a new bar was not laid out until the next layout pass, so it was missing from 2–7
  // frames (every stack's bars, the leaving page's included). The scheme prop and an AppCompat switch
  // (AstryxAppearance.setOverride, applied on the main thread) can arrive in either order; the bars end in the mode the
  // resources are in (BarModeTracker). Also checked when the host attaches again (it may have missed a switch).
  private val nightListener = AstryxNightMode.Listener { followNight() }

  private fun followNight() {
    if (barMode.nightChanged(currentNight())) for (screen in screens) screen.systemNightChanged()
  }
  private var estimatedWidthDp = 0f
  private var estimatedHeightDp = 0f
  override var estimatedWidth: Double
    get() = estimatedWidthDp.toDouble()
    set(value) {
      estimatedWidthDp = value.toFloat()
    }
  override var estimatedHeight: Double
    get() = estimatedHeightDp.toDouble()
    set(value) {
      estimatedHeightDp = value.toFloat()
    }
  override var eventSink: AstryxStackHostEvents? = null

  /** React's children, in React's order. */
  internal val screens = mutableListOf<AstryxStackScreenView>()
  private val screenByTag = HashMap<String, AstryxStackScreenView>()

  private var hostFragment: AstryxStackHostFragment? = null
  /** The screen whose fragment is the FragmentManager's root (added without a back stack entry). */
  private var rootTag: String? = null
  /** The stack at the last settle, bottom to top (screen tags). */
  private var shownStack: List<String> = emptyList()
  /** The stack as of the last completed change (set when it completes, before its settle): what a native pop pops. */
  private var settledStack: List<String> = emptyList()
  private var transition: PendingTransition? = null
  private var dirty = false
  private var reconciling = false
  private var deleted = false
  /** The screen a native multi-level pop reveals (a tab re-select's pop to the root); null = the one under the top. */
  private var nativePopTarget: String? = null

  private val backCallback = StackBackCallback()
  /** Whether the software keyboard was up in this host's window at the last layout (the back gate yields to it). */
  private var imeVisible = false
  /**
   * Follows the keyboard in this host's window, as React Native's root view does for its keyboard events (a global
   * layout listener reading the root window insets: a nested view's own insets can be consumed above it). A change
   * re-evaluates the back gate.
   */
  private val imeLayoutListener = ViewTreeObserver.OnGlobalLayoutListener { updateImeVisible() }
  /**
   * Whether this stack can be seen, for the status bar (StatusBarVisibility), read before each drawn frame: a drawn tab
   * switch only changes the tabs' opacity, so no visibility callback tells the stack it was hidden or shown again.
   */
  private val barVisibility = StatusBarVisibilityTracker()
  private val barVisibilityListener =
      ViewTreeObserver.OnPreDrawListener {
        if (barVisibility.changed(drawsNothing())) {
          if (drawsNothing()) restoreStatusBar() else applyStatusBar()
        }
        true
      }
  private var bridgeFailureLogged = false
  private var mountListener: AutoCloseable? = null

  /** A change in flight: done when every outgoing fragment's view is gone and the incoming fragment resumed. */
  private class PendingTransition(
      val incoming: AstryxStackScreenFragment?,
      val outgoing: MutableSet<Fragment>,
      val animated: Boolean,
      /** A pop the FragmentManager started (system back, predictive back, the back arrow), not JavaScript. */
      val native: Boolean,
      /** A predictive back gesture not yet committed or cancelled. */
      var gesture: Boolean,
  ) {
    /** How often the watchdog found it still pending. */
    var watchdogFirings = 0
  }

  init {
    // The host's only real child is its host fragment's FragmentContainerView.
    clipChildren = false
  }

  // ---- React children ----------------------------------------------------------------------------------------------

  internal fun addScreen(screen: AstryxStackScreenView, index: Int) {
    screen.host = this
    screens.add(index.coerceIn(0, screens.size), screen)
    screenByTag[screen.stackTag] = screen
    val widthPx = if (width > 0) width.toFloat() else PixelUtil.toPixelFromDIP(estimatedWidthDp)
    val heightPx = if (height > 0) height.toFloat() else PixelUtil.toPixelFromDIP(estimatedHeightDp)
    screen.seedWithHostSize(PixelUtil.toDIPFromPixel(widthPx), PixelUtil.toDIPFromPixel(heightPx))
    // React moved a screen that is in the stack (remove + insert): back into its fragment's container.
    if (screen.fragment?.view != null) screen.container.adoptScreenView()
    markDirty()
  }

  internal fun removeScreenAt(index: Int) {
    if (index !in screens.indices) return
    val screen = screens.removeAt(index)
    // React may move a screen (remove + insert in one batch): its container keeps it until the reconcile.
    if (screen.parent is AstryxScreenContainer) (screen.parent as ViewGroup).removeView(screen)
    screen.host = null
    markDirty()
  }

  internal fun screenAt(index: Int): AstryxStackScreenView? = screens.getOrNull(index)

  internal fun markDirty() {
    dirty = true
    ensureMountListener()
  }

  internal fun screenOptionsChanged(screen: AstryxStackScreenView, previous: ScreenOptions) {
    if (previous.gestureEnabled != screen.options.gestureEnabled) updateBackGate()
    if (previous.headerBackVisible != screen.options.headerBackVisible) updateBackArrows()
    if (screen.stackTag == shownStack.lastOrNull() && (previous.statusBarStyle != screen.options.statusBarStyle || previous.statusBarHidden != screen.options.statusBarHidden)) {
      applyStatusBar()
    }
    // The settled top's appearance changed: the window's chrome follows it now.
    if (previous.appearance != screen.options.appearance && screen.stackTag == shownStack.lastOrNull() && transition == null) followChromeOf(screen)
  }

  // ---- The engine's view batches (React Native: Fabric mount batches) ----------------------------------------------

  private fun ensureMountListener() {
    if (mountListener != null || deleted) return
    // After the batch that changed the screens (and their props): one reconcile per batch.
    val listener = engine.observeViewBatches { if (dirty) reconcile() }
    if (listener == null) {
      post { if (dirty) reconcile() }
      return
    }
    mountListener = listener
  }

  // ---- The host fragment -------------------------------------------------------------------------------------------

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    // Keyboard focus stays in sight in this window, a dialog's included (focus/AstryxFocusReveal.kt; idempotent).
    org.astryx.platform.focus.AstryxFocusReveal.install(rootView)
    // An outer back owner (AstryxBackOrder): an embedder re-asserting itself has this runtime's stacks re-add after it.
    org.astryx.platform.AstryxBackOrder.registerOuter(this, { (it as AstryxStackHostView).engine.runtime }) { (it as AstryxStackHostView).reinstallBackCallback() }
    attachHostFragment()
    registerWithParentHost()
    viewTreeObserver.addOnGlobalLayoutListener(imeLayoutListener)
    barVisibility.reset(drawsNothing())
    viewTreeObserver.addOnPreDrawListener(barVisibilityListener)
    imeVisible = readImeVisible()
    // A new window (React Native rebuilds a Modal's dialog on some prop changes): the callback onto its dispatcher, and
    // its key listener adopted (AstryxDialogBack). No-op until the host fragment exists.
    reinstallBackCallback()
    AstryxNightMode.add(nightListener)
    followNight()
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    viewTreeObserver.removeOnGlobalLayoutListener(imeLayoutListener)
    viewTreeObserver.removeOnPreDrawListener(barVisibilityListener)
    imeVisible = false
    org.astryx.platform.AstryxBackOrder.unregisterOuter(this)
    updateBackGate()
    unregisterFromParentHost()
    AstryxNightMode.remove(nightListener)
  }

  /**
   * The FragmentManager the host fragment belongs to: the enclosing stack screen's child manager, else the runtime's own
   * fragment host (a namespaced runtime's; AstryxFragmentHosts), else the activity's.
   */
  private fun parentFragmentManager(): FragmentManager? {
    var parentView = parent
    while (parentView != null) {
      if (parentView is AstryxScreenContainer) {
        val outer = parentView.screen.fragment
        return if (outer != null && outer.isAdded) outer.childFragmentManager else null
      }
      parentView = parentView.parent
    }
    // A root stack of a runtime with its own fragment host (a namespaced runtime): under that host's fragment, never the
    // activity's (it waits while that fragment is not added yet).
    val namespace = engine.storageNamespace()
    if (org.astryx.platform.AstryxFragmentHosts.hosts(namespace)) return org.astryx.platform.AstryxFragmentHosts.managerFor(namespace)
    val activity = engine.currentActivity as? FragmentActivity
    if (activity == null) {
      Log.e(TAG, "the stack host needs a FragmentActivity (React Native's ReactActivity is one); nothing is shown")
      return null
    }
    return activity.supportFragmentManager
  }

  private fun attachHostFragment() {
    if (deleted) return
    val fragmentManager = parentFragmentManager() ?: return
    val existing = hostFragment
    if (existing != null && existing.isAdded && existing.parentFragmentManager === fragmentManager) {
      adoptFragmentView()
      return
    }
    if (existing != null) removeHostFragment(existing)
    val fragment = AstryxStackHostFragment().also { it.host = this }
    hostFragment = fragment
    rootTag = null
    shownStack = emptyList()
    val transaction = fragmentManager.beginTransaction().setReorderingAllowed(true).add(fragment, "astryx-stack-host-$id")
    try {
      transaction.commitNowAllowingStateLoss()
    } catch (error: IllegalStateException) {
      // Attached while that FragmentManager runs its own transactions (a nested stack's outer screen appearing).
      fragmentManager.beginTransaction().setReorderingAllowed(true).add(fragment, "astryx-stack-host-$id").commitAllowingStateLoss()
    }
  }

  private fun removeHostFragment(fragment: AstryxStackHostFragment) {
    fragment.host = null
    backCallback.remove()
    if (!fragment.isAdded) return
    val fragmentManager = fragment.parentFragmentManager
    if (fragmentManager.isDestroyed) return
    if (fragmentManager.primaryNavigationFragment === fragment) {
      fragmentManager.beginTransaction().setPrimaryNavigationFragment(null).remove(fragment).commitAllowingStateLoss()
    } else {
      fragmentManager.beginTransaction().remove(fragment).commitAllowingStateLoss()
    }
  }

  /** Puts the host fragment's view (a FragmentContainerView) inside the host, at its bounds. */
  internal fun adoptFragmentView() {
    val view = hostFragment?.view ?: return
    if (view.parent === this) return
    (view.parent as? ViewGroup)?.removeView(view)
    addView(view, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    layoutContainer()
  }

  internal fun hostFragmentViewCreated(fragment: AstryxStackHostFragment) {
    if (fragment !== hostFragment) return
    fragment.childFragmentManager.addOnBackStackChangedListener(backStackListener)
    adoptFragmentView()
    // Not inside the FragmentManager pass that created the view.
    post { reconcile() }
  }

  internal fun hostFragmentViewDestroyed(fragment: AstryxStackHostFragment, view: View?) {
    fragment.childFragmentManager.removeOnBackStackChangedListener(backStackListener)
    if (view != null && view.parent === this) removeView(view)
  }

  internal fun hostFragmentResumed(fragment: AstryxStackHostFragment) {
    if (fragment !== hostFragment) return
    // After the activity's ON_START re-added React Native's back callback: ours goes after it, so it is asked first.
    reinstallBackCallback()
    checkTransitionDone()
    if (dirty) reconcile()
  }

  /** React deleted the host (the view manager's onDropViewInstance). */
  internal fun drop() {
    disarmWatchdog()
    willShowPreDraw?.let { viewTreeObserver.removeOnPreDrawListener(it) }
    willShowPreDraw = null
    pendingWillShow = null
    restoreStatusBar()
    unregisterFromParentHost()
    releaseFocusOffers()
    deleted = true
    mountListener?.close()
    mountListener = null
    hostFragment?.let { removeHostFragment(it) }
    hostFragment = null
    for (screen in screens) screen.host = null
    screens.clear()
    screenByTag.clear()
  }

  // ---- Layout (React does not measure native children) -------------------------------------------------------------

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
    val childWidth = MeasureSpec.makeMeasureSpec(measuredWidth, MeasureSpec.EXACTLY)
    val childHeight = MeasureSpec.makeMeasureSpec(measuredHeight, MeasureSpec.EXACTLY)
    for (i in 0 until childCount) getChildAt(i).measure(childWidth, childHeight)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    for (i in 0 until childCount) getChildAt(i).layout(0, 0, right - left, bottom - top)
  }

  private var layoutPosted = false
  private val measureAndLayout = Runnable {
    layoutPosted = false
    layoutContainer()
  }

  private fun layoutContainer() {
    if (width == 0 || height == 0) return
    measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
    layout(left, top, right, bottom)
  }

  override fun requestLayout() {
    super.requestLayout()
    // React Native never lays native children out: a fragment's view arriving in the container must be laid out here.
    if (!layoutPosted) {
      layoutPosted = true
      post(measureAndLayout)
    }
  }

  // ---- Reconcile ---------------------------------------------------------------------------------------------------

  private fun childManager(): FragmentManager? {
    val fragment = hostFragment ?: return null
    if (!fragment.isAdded || fragment.view == null) return null
    val manager = fragment.childFragmentManager
    return if (manager.isDestroyed) null else manager
  }

  /** The back stack as the FragmentManager has it now, bottom to top (screen tags). */
  private fun actualStack(manager: FragmentManager): List<String> {
    val stack = ArrayList<String>(manager.backStackEntryCount + 1)
    rootTag?.let { tag -> if (manager.findFragmentByTag(tag) != null) stack.add(tag) }
    for (i in 0 until manager.backStackEntryCount) stack.add(manager.getBackStackEntryAt(i).name ?: "")
    return stack
  }

  private fun desiredStack(): List<AstryxStackScreenView> = screens.filter { it.isActive && !it.nativelyPopped }

  private fun isOnScreen(): Boolean = isAttachedToWindow && isShown && hostFragment?.isResumed == true

  internal fun reconcile() {
    if (reconciling || deleted) return
    val manager = childManager()
    if (manager == null) {
      dirty = true
      return
    }
    if (transition != null || manager.isStateSaved) {
      // Mid-transition: re-diff when it ends. State saved (the app is stopped): the FragmentManager takes no transaction
      // until the host fragment resumes (hostFragmentResumed reconciles again).
      dirty = true
      return
    }
    dirty = false
    val desiredScreens = desiredStack()
    val current = actualStack(manager)
    adoptRemountedScreens(manager, current, desiredScreens)
    val desired = desiredScreens.map { it.stackTag }
    val change = StackPlan.classify(current, desired)
    if (change == StackChange.NONE) {
      stackDidSettle()
      return
    }
    // A new top for the same route (React remounted the top screen) is a swap, not a navigation: no animation.
    val sameRoute = change == StackChange.REPLACE && screenByTag[current.last()]?.route == desiredScreens.last().route
    val animated = StackPlan.animates(change, isOnScreen(), current.size) && !sameRoute
    Log.d(TAG, "reconcile ${current.size} -> ${desired.size} ($change, animated $animated) $current -> $desired")
    // The back arrows of the stack to be, before its transition (the incoming bar slides in with its arrow).
    updateBackArrows(desired)
    reconciling = true
    try {
      when (change) {
        StackChange.PUSH -> push(manager, current, desiredScreens.last(), animated)
        StackChange.POP -> pop(manager, current, desired, animated)
        StackChange.REPLACE -> replaceTop(manager, current, desiredScreens.last(), animated)
        else -> rebuild(manager, current, desiredScreens)
      }
    } finally {
      reconciling = false
    }
    if (transition == null) stackDidSettle()
  }

  /**
   * React mounted a new screen view for a route the stack shows (StackPlan.remounted): where that position's fragment has
   * no view (a screen under the top), the fragment adopts the new view — its tag, its screen — and nothing is removed or
   * re-added; its view is built from the new screen when it shows again. The top's fragment owns a view built from the
   * old screen, so a new top goes through a replace (not animated, StackPlan: same route).
   */
  private fun adoptRemountedScreens(manager: FragmentManager, current: List<String>, desired: List<AstryxStackScreenView>) {
    if (current.isEmpty() || desired.isEmpty()) return
    val shown = current.map { tag -> screenByTag[tag].let { StackPlan.Slot(tag, it?.route ?: "", it != null && it in screens) } }
    val wanted = desired.map { StackPlan.Slot(it.stackTag, it.route, true) }
    for (index in StackPlan.remounted(shown, wanted)) {
      val tag = current[index]
      val fragment = fragmentOf(manager, tag) as? AstryxStackScreenFragment ?: continue
      if (fragment.view != null) continue
      val screen = desired[index]
      val old = screenByTag[tag]
      Log.i(TAG, "screen remounted for route ${screen.route}: ${screen.stackTag} takes over $tag in place")
      screenByTag.remove(screen.stackTag)
      screen.fragment?.let { if (it !== fragment) it.screen = null }
      old?.fragment = null
      screen.adoptStackTag(tag)
      screenByTag[tag] = screen
      fragment.screen = screen
      screen.fragment = fragment
    }
  }

  /**
   * Puts back every stack screen view that lost its parent while its fragment is still in the stack
   * (StackPlan.needsReattach), and asks it to lay out and draw again.
   */
  private fun reattachDetachedScreenViews() {
    val container = hostFragment?.view as? ViewGroup ?: return
    for (screen in screenByTag.values.toList()) {
      val fragment = screen.fragment ?: continue
      val view = fragment.view ?: continue
      if (!StackPlan.needsReattach(hasView = true, viewHasParent = view.parent != null, added = fragment.isAdded, removing = fragment.isRemoving)) continue
      Log.w(TAG, "screen view of ${fragment.tag} was taken out of the stack under its fragment: put back")
      container.addView(view)
      screen.container.adoptScreenView()
      view.requestLayout()
      view.invalidate()
    }
  }

  private fun newFragment(screen: AstryxStackScreenView): AstryxStackScreenFragment {
    screen.fragment?.screen = null
    val fragment = AstryxStackScreenFragment().also { it.screen = screen }
    screen.fragment = fragment
    return fragment
  }

  private fun fragmentOf(manager: FragmentManager, tag: String?): Fragment? = tag?.let { manager.findFragmentByTag(it) }

  private fun push(manager: FragmentManager, current: List<String>, screen: AstryxStackScreenView, animated: Boolean) {
    val outgoing = fragmentOf(manager, current.lastOrNull())
    val incoming = newFragment(screen)
    val plan = StackPlan.push(screen.options.animation, animated, screen.options.backPreviewShrink)
    incoming.enterTransition = transitionFor(plan.incomingEnter)
    incoming.returnTransition = transitionFor(plan.incomingReturn)
    outgoing?.exitTransition = transitionFor(plan.outgoingExit)
    outgoing?.reenterTransition = transitionFor(plan.outgoingReenter)
    begin(incoming, setOfNotNull(outgoing), animated, pop = false)
    val transaction = manager.beginTransaction().setReorderingAllowed(true).replace(R.id.astryx_stack_container, incoming, screen.stackTag)
    if (current.isEmpty()) rootTag = screen.stackTag else transaction.addToBackStack(screen.stackTag)
    commit(manager, transaction)
    focusNewTop(screen)
  }

  private fun pop(manager: FragmentManager, current: List<String>, desired: List<String>, animated: Boolean) {
    val leavingTop = screenByTag[current.last()]
    val target = fragmentOf(manager, desired.last()) as? AstryxStackScreenFragment
    val leaving = current.drop(desired.size).mapNotNull { fragmentOf(manager, it) }
    val plan = StackPlan.pop(leavingTop?.options?.animation ?: StackAnimation.DEFAULT, animated, leavingTop?.options?.backPreviewShrink == true)
    leaving.lastOrNull()?.returnTransition = transitionFor(plan.incomingReturn)
    for (fragment in leaving.dropLast(1)) fragment.returnTransition = null
    target?.reenterTransition = transitionFor(plan.outgoingReenter)
    begin(target, leaving.toSet(), animated, pop = true)
    // Entry i holds current[i + 1] (the root has no entry): pop the first leaving screen's entry and everything above.
    popEntries(manager, current[desired.size])
    executePending(manager)
  }

  private fun replaceTop(manager: FragmentManager, current: List<String>, screen: AstryxStackScreenView, animated: Boolean) {
    val old = fragmentOf(manager, current.last())
    val incoming = newFragment(screen)
    val plan = StackPlan.replace(screen.options.animation, screen.options.replaceAsPop, animated)
    incoming.enterTransition = transitionFor(plan.incomingEnter)
    incoming.returnTransition = transitionFor(plan.incomingReturn)
    old?.exitTransition = transitionFor(plan.outgoingExit)
    old?.returnTransition = transitionFor(plan.outgoingExit)
    begin(incoming, setOfNotNull(old), animated, pop = screen.options.replaceAsPop)
    if (current.size == 1) {
      rootTag = screen.stackTag
      commit(manager, manager.beginTransaction().setReorderingAllowed(true).replace(R.id.astryx_stack_container, incoming, screen.stackTag))
    } else {
      // The old top's entry pops and the new top's push runs with it (reordering allowed: one change).
      manager.popBackStack(current.last(), FragmentManager.POP_BACK_STACK_INCLUSIVE)
      commit(manager, manager.beginTransaction().setReorderingAllowed(true).replace(R.id.astryx_stack_container, incoming, screen.stackTag).addToBackStack(screen.stackTag))
    }
    focusNewTop(screen)
  }

  /** A reset: keep the common prefix, pop the rest, push the new screens — no animation. */
  private fun rebuild(manager: FragmentManager, current: List<String>, desired: List<AstryxStackScreenView>) {
    val keep = StackPlan.commonPrefix(current, desired.map { it.stackTag })
    val leaving = current.drop(keep).mapNotNull { fragmentOf(manager, it) }
    for (fragment in leaving) {
      fragment.exitTransition = null
      fragment.returnTransition = null
    }
    fragmentOf(manager, current.getOrNull(keep - 1))?.let {
      it.exitTransition = null
      it.reenterTransition = null
    }
    if (current.size > keep && keep >= 1) popEntries(manager, current[keep])
    if (keep == 0 && current.size > 1) popEntries(manager, current[1])
    var previous: Fragment? = fragmentOf(manager, current.getOrNull(keep - 1))
    var incoming: AstryxStackScreenFragment? = null
    for (i in keep until desired.size) {
      val screen = desired[i]
      val fragment = newFragment(screen)
      fragment.enterTransition = null
      // Native back from a rebuilt stack still animates.
      fragment.returnTransition = transitionFor(TransitionKind.of(screen.options.animation, false))
      previous?.reenterTransition = transitionFor(TransitionKind.of(screen.options.animation, false))
      val transaction = manager.beginTransaction().setReorderingAllowed(true).replace(R.id.astryx_stack_container, fragment, screen.stackTag)
      if (i == 0) rootTag = screen.stackTag else transaction.addToBackStack(screen.stackTag)
      transaction.commitAllowingStateLoss()
      previous = fragment
      incoming = fragment
    }
    if (desired.isEmpty() && rootTag != null) {
      fragmentOf(manager, rootTag)?.let { manager.beginTransaction().remove(it).commitAllowingStateLoss() }
      rootTag = null
    }
    begin(incoming, leaving.toMutableSet().apply { if (keep == 0) fragmentOf(manager, current.firstOrNull())?.let { add(it) } }, animated = false)
    executePending(manager)
    incoming?.screen?.let { focusNewTop(it) }
  }

  /**
   * Out of touch mode (a hardware keyboard, D-pad, Tab, switch access) a window with nothing focused offers its focus to
   * the first view that becomes focusable, and a focused scroll view hands it to the first of its children that does,
   * wherever that is: in a screen that is still mounting, that was a view far down its list (a text React Native makes
   * focusable once its state arrives), and the scroll view scrolled it into sight, so the screen opened scrolled (with a
   * collapsing header, its bars hidden). A screen a change brings on top (a push, a replace, a reset, the stack's first
   * screen) holds those offers (AstryxScreenContainer.holdsFocusOffers) until it has its initial focus from its own top
   * (giveInitialFocus): when the change settles, or, while it shows no control wholly in view yet (content that loads,
   * moves or fades in later), when one is. Until then no control in it takes the focus and it stays at its top, as a new
   * web page leaves the focus at the document's start. A focus anywhere else in the window (the person moved it to the
   * back button, a tab bar or a pane beside the stack) ends the wait and stays where it is. Touch mode is unchanged
   * (nothing is held or taken), and so is a pop: the revealed screen gets the focus the platform gives it.
   */
  private var initialFocusScreen: AstryxStackScreenView? = null
  /**
   * The held screen's change settled with nothing to focus: each held offer and each drawn frame looks again (one look
   * per frame), so a control that turns focusable, or comes into view after it did, is found.
   */
  private var initialFocusWaits = false
  private var initialFocusLookPosted = false
  private var initialFocusFrames: ViewTreeObserver? = null
  private val initialFocusFrameLook = ViewTreeObserver.OnPreDrawListener {
    focusOfferHeld()
    true
  }

  private fun focusNewTop(screen: AstryxStackScreenView) {
    releaseFocusOffers()
    if (!isAttachedToWindow || isInTouchMode) return
    screen.container.holdsFocusOffers = true
    screen.container.onHeldFocusOffer = ::focusOfferHeld
    initialFocusScreen = screen
  }

  /** The held screen's container offers focus again; returns that screen. */
  private fun releaseFocusOffers(): AstryxStackScreenView? {
    val screen = initialFocusScreen ?: return null
    initialFocusScreen = null
    initialFocusWaits = false
    initialFocusFrames?.let { if (it.isAlive) it.removeOnPreDrawListener(initialFocusFrameLook) }
    initialFocusFrames = null
    screen.container.holdsFocusOffers = false
    screen.container.onHeldFocusOffer = null
    return screen
  }

  /** A view in the held screen became focusable, or a frame is drawn, after its change settled: look again. */
  private fun focusOfferHeld() {
    if (!initialFocusWaits || initialFocusLookPosted) return
    initialFocusLookPosted = true
    post {
      initialFocusLookPosted = false
      if (initialFocusWaits) giveInitialFocus()
    }
  }

  /**
   * The screen the change brought on top, if it is still the top, on screen (a stack in an unselected tab takes nothing)
   * and nothing in the window has the focus, focuses its view nearest its top (initialFocusTarget). A focus anywhere in
   * the window stays where it is: an autofocus, a nested stack's own new screen, the platform's search from the window's
   * top when the focused view left with the outgoing screen, or wherever the person moved it while the screen waited.
   * A scroll view that took the focus itself, in the screen or around it, is no focus for this: it would hand it to
   * whichever of its children turns focusable next (a focused scroll view anywhere else keeps its focus). While a stack
   * nested in the screen has its own new screen still settling (hasWaitingNestedStack), the screen leaves the focus to
   * it; once that screen settles with no control to focus, the screen gives its own initial focus. With nothing to focus
   * yet, or a nested stack still settling, the screen keeps holding the offers and looks again when a view in it becomes
   * focusable or a frame is drawn (focusOfferHeld), and when a nested stack's screen settles with nothing to focus.
   */
  private fun giveInitialFocus() {
    val screen = initialFocusScreen ?: return
    if (deleted || isInTouchMode || !screen.isAttachedToWindow || topScreen() !== screen || !screen.isShown || drawsNothing()) {
      releaseFocusOffers()
      return
    }
    val focused = rootView.findFocus()
    if (focused != null && !handsFocusInto(focused, screen)) {
      releaseFocusOffers()
      return
    }
    val target = if (hasWaitingNestedStack(screen)) null else initialFocusTarget(screen)
    if (target == null) {
      if (!initialFocusWaits) {
        initialFocusWaits = true
        initialFocusFrames = viewTreeObserver.also { it.addOnPreDrawListener(initialFocusFrameLook) }
        lookAgainInWaitingOuterStacks()
      }
      return
    }
    releaseFocusOffers()
    target.requestFocus(View.FOCUS_DOWN)
  }

  /** A view group that took the focus itself and passes it to the next descendant that turns focusable, in or around [screen]. */
  private fun handsFocusInto(focused: View, screen: View): Boolean =
      focused is ViewGroup &&
          focused.descendantFocusability == ViewGroup.FOCUS_AFTER_DESCENDANTS &&
          (isDescendant(focused, screen) || isDescendant(screen, focused))

  private fun isDescendant(view: View, ancestor: View): Boolean =
      generateSequence(view.parent) { it.parent }.any { it === ancestor }

  /**
   * Whether [view] is wholly in view: its whole frame, through its own and each ancestor's transform, inside the bounds
   * of every ancestor that clips it and inside the window. React Native's views and scroll views clip their overflow
   * while they draw, and the stack's containers do not clip their children, so the window's visible rect
   * ([seen]) alone stops only at the window: a row past the edge of a list that ends above a bar would count as seen.
   */
  private fun whollyInView(view: View, seen: android.graphics.Rect, frame: RectF): Boolean {
    frame.set(0f, 0f, view.width.toFloat(), view.height.toFloat())
    var at: View = view
    while (true) {
      if (!at.matrix.isIdentity) at.matrix.mapRect(frame)
      frame.offset(at.left.toFloat(), at.top.toFloat())
      val parent = at.parent as? ViewGroup ?: break
      // The frame is in the parent's content coordinates (before its scroll): inside what the parent shows of them?
      if (clipsChildren(parent)) {
        val inset = parent.clipToPadding
        val left = parent.scrollX + (if (inset) parent.paddingLeft else 0) - 1f
        val top = parent.scrollY + (if (inset) parent.paddingTop else 0) - 1f
        val right = parent.scrollX + parent.width - (if (inset) parent.paddingRight else 0) + 1f
        val bottom = parent.scrollY + parent.height - (if (inset) parent.paddingBottom else 0) + 1f
        if (frame.left < left || frame.top < top || frame.right > right || frame.bottom > bottom) return false
      }
      frame.offset(-parent.scrollX.toFloat(), -parent.scrollY.toFloat())
      at = parent
    }
    return seen.width() >= frame.width() - 1 && seen.height() >= frame.height() - 1
  }

  /** A group that shows only its own bounds of its children: a scroll view, or a view whose overflow is hidden or clipped. */
  private fun clipsChildren(group: ViewGroup): Boolean =
      group is ScrollView ||
          group is HorizontalScrollView ||
          group.clipChildren ||
          (group as? ReactOverflowView)?.overflow.let { it == ViewProps.HIDDEN || it == ViewProps.SCROLL } ||
          group.canScrollVertically(1) ||
          group.canScrollVertically(-1) ||
          group.canScrollHorizontally(1) ||
          group.canScrollHorizontally(-1)

  /**
   * The screen's focusable view nearest the top of what it shows, then its start edge (StackPlan.initialFocus), in the
   * screen's content (not the app bar), by where it is seen in the window. Only a view wholly in view (whollyInView):
   * not below the fold of a list or cut off by its edge, or by a bar the list ends above (a scroll view would scroll a
   * focused child whole into sight), not moved or clipped out of sight (a closed drawer), not under a transparent ancestor, and at least [MIN_FOCUS_TARGET_DP] on each
   * side (not a visually hidden label). Never a text field (the initial focus
   * opens no keyboard), nor a view group that takes focus only while nothing inside it can (a scroll view: focused, it
   * would hand focus to whichever of its children turns focusable next).
   */
  private fun initialFocusTarget(screen: AstryxStackScreenView): View? {
    val found = ArrayList<View>()
    screen.addFocusables(found, View.FOCUS_DOWN)
    val minPx = PixelUtil.toPixelFromDIP(MIN_FOCUS_TARGET_DP)
    val views = ArrayList<View>()
    val frames = ArrayList<StackPlan.FocusFrame>()
    val seen = android.graphics.Rect()
    val frame = RectF()
    for (view in found) {
      if (view === screen || view is EditText) continue
      if (view is ViewGroup && view.descendantFocusability == ViewGroup.FOCUS_AFTER_DESCENDANTS) continue
      if (StatusBarVisibility.drawsNothing(generateSequence(view) { (it.parent as? View)?.takeIf { parent -> parent !== screen } }.map { it.alpha })) continue
      if (!view.getGlobalVisibleRect(seen) || seen.width() < minPx || seen.height() < minPx) continue
      if (!whollyInView(view, seen, frame)) continue
      views.add(view)
      frames.add(StackPlan.FocusFrame(seen.top, seen.left, seen.right))
    }
    return StackPlan.initialFocus(frames, rtl = layoutDirection == View.LAYOUT_DIRECTION_RTL)?.let { views[it] }
  }

  /**
   * Whether a stack nested in [screen] (a screen of an app embedded in this one, or a tab's stack) has its own new top
   * screen still settling, before its initial focus. That stack gives it from its screen's top when its change settles,
   * so this screen waits for it instead of focusing first: settling first, the outer stack would focus whatever of the
   * nested screen is ready at that moment (a lower control, before the top one is laid out) or one of its own controls.
   * A nested screen that settled with no control to focus (empty, read-only, a failed load) does not hold this screen.
   */
  private fun hasWaitingNestedStack(screen: View): Boolean {
    val stack = ArrayDeque<View>()
    stack.add(screen)
    while (stack.isNotEmpty()) {
      val view = stack.removeLast()
      if (view is AstryxStackHostView && view !== this && view.initialFocusScreen != null && !view.initialFocusWaits) return true
      if (view is ViewGroup) for (i in 0 until view.childCount) stack.add(view.getChildAt(i))
    }
    return false
  }

  /** This stack's new screen settled with nothing to focus: each waiting stack around it looks again (hasWaitingNestedStack). */
  private fun lookAgainInWaitingOuterStacks() {
    var at = parent
    while (at != null) {
      if (at is AstryxStackHostView && at.initialFocusWaits) at.focusOfferHeld()
      at = at.parent
    }
  }

  private fun popEntries(manager: FragmentManager, firstLeavingTag: String) {
    manager.popBackStack(firstLeavingTag, FragmentManager.POP_BACK_STACK_INCLUSIVE)
  }

  private fun commit(manager: FragmentManager, transaction: FragmentTransaction) {
    transaction.commitAllowingStateLoss()
    executePending(manager)
  }

  private fun executePending(manager: FragmentManager) {
    try {
      manager.executePendingTransactions()
    } catch (error: IllegalStateException) {
      // Inside a FragmentManager pass: it runs them itself right after.
    }
  }

  private fun transitionFor(kind: TransitionKind): Transition? =
      when (kind) {
        TransitionKind.AXIS_FORWARD -> MaterialSharedAxis(MaterialSharedAxis.X, true)
        TransitionKind.AXIS_BACKWARD -> MaterialSharedAxis(MaterialSharedAxis.X, false)
        TransitionKind.FADE -> Fade()
        TransitionKind.SHRINK -> ShrinkRevealTransition(PixelUtil.toPixelFromDIP(SHRINK_CORNER_DP), layoutDirection == View.LAYOUT_DIRECTION_RTL)
        TransitionKind.HOLD -> HoldTransition()
        TransitionKind.NONE -> null
      }

  // ---- Transitions in flight ---------------------------------------------------------------------------------------

  /**
   * [gesture]: a back the back callback drives (its started/progressed path: a swipe, and on newer Android a key or
   * three-button back too); [swipe]: one a finger drives from an edge (only that one waits for its commit to report
   * onWillShow).
   */
  private fun begin(incoming: AstryxStackScreenFragment?, outgoing: Set<Fragment>, animated: Boolean, native: Boolean = false, gesture: Boolean = false, pop: Boolean = false, swipe: Boolean = gesture) {
    val pending = PendingTransition(incoming, outgoing.toMutableSet(), animated, native, gesture)
    transition = pending
    Log.d(TAG, "transition begins: in ${incoming?.tag}, out ${outgoing.map { it.tag }}${if (native) ", native" else ""}${if (gesture) ", gesture" else ""}")
    updateBackGate()
    emitWillShow(incoming, outgoing, animated, swipe, pop)
    armChromeFollow(incoming?.screen, outgoing, gesture, animated, pop)
    if (!gesture) armWatchdog(pending)
  }

  /**
   * A transition the FragmentManager never reports finished must not hold the stack forever (every later change waits for
   * it, and back is gated off): well after its animation should have ended, a still-pending change is completed from
   * the FragmentManager's own state, and logged with what was missing.
   */
  private var watchdog: Runnable? = null

  private fun armWatchdog(pending: PendingTransition) {
    disarmWatchdog()
    val scale = android.animation.ValueAnimator.getDurationScale().coerceAtLeast(0f)
    val check = Runnable {
      watchdog = null
      if (transition !== pending || pending.gesture || deleted) return@Runnable
      pending.watchdogFirings += 1
      val waitingOn = pending.outgoing.map { "${it.tag} added=${it.isAdded} view=${it.view != null} attached=${it.view?.isAttachedToWindow}" }
      Log.e(TAG, "transition still pending after its animation (watchdog firing ${pending.watchdogFirings}): incoming ${pending.incoming?.tag} resumed=${pending.incoming?.isResumed}; outgoing $waitingOn")
      // The second firing completes it whatever the outgoing fragments say: the settle that follows re-diffs against the
      // FragmentManager's real stack, so nothing waits on a completion that is never coming.
      if (pending.outgoing.all { !it.isAdded } || pending.watchdogFirings >= 2) {
        clearLeavingViews(pending)
        completeTransition(pending)
      } else {
        armWatchdog(pending)
      }
    }
    watchdog = check
    postDelayed(check, (WATCHDOG_BASE_MS + WATCHDOG_PER_SCALE_MS * scale).toLong())
  }

  private fun disarmWatchdog() {
    watchdog?.let { removeCallbacks(it) }
    watchdog = null
  }

  /**
   * A forced completion: an outgoing screen whose exit never ended would stay drawn over the new top (touchable, in the
   * accessibility tree). Its running transitions end and its view leaves the container.
   */
  private fun clearLeavingViews(pending: PendingTransition) {
    val container = hostFragment?.view as? ViewGroup
    if (container != null) androidx.transition.TransitionManager.endTransitions(container)
    for (fragment in pending.outgoing) {
      if (fragment.isAdded) continue
      val view = fragment.view ?: continue
      (view.parent as? ViewGroup)?.let {
        it.endViewTransition(view)
        it.removeView(view)
      }
    }
    pending.outgoing.clear()
  }

  internal fun screenFragmentResumed(fragment: AstryxStackScreenFragment) {
    Log.d(TAG, "screen resumed: ${fragment.tag}")
    reattachDetachedScreenViews()
    val screen = fragment.screen
    val pending = transition
    if (screen != null && pending != null && pending.incoming === fragment) {
      flushWillShow()
      emitShow(EVENT_DID_SHOW, screen, pending.animated)
    }
    // Back from the background: no event (UIKit sends none either). With or without its screen, the change may be done.
    checkTransitionDone()
  }

  /**
   * The app paused mid-change (the background, or a window over it): the incoming screen will not resume now, and an
   * outgoing screen's exit animation may not run to its end (frames stop in the background). So the change finishes
   * here: a leaving screen that is no longer added has its transitions ended and its view removed, and the change
   * completes (checked once the pause has passed down to the screens). Paused without going to the background, an exit
   * animation is cut short.
   */
  internal fun hostFragmentPaused() {
    post {
      val pending = transition ?: return@post
      if (pending.gesture) return@post
      checkTransitionDone()
      if (transition === pending && pending.outgoing.all { !it.isAdded }) {
        clearLeavingViews(pending)
        completeTransition(pending)
      }
    }
  }

  internal fun screenFragmentViewDestroyed(fragment: AstryxStackScreenFragment) {
    Log.d(TAG, "screen view destroyed: ${fragment.tag}")
    // An older fragment of a screen shares that screen's view with the newer one: its removal may have taken it out.
    post { reattachDetachedScreenViews() }
    transition?.outgoing?.remove(fragment)
    checkTransitionDone()
  }

  private fun checkTransitionDone() {
    val pending = transition ?: return
    if (pending.gesture) return
    val manager = childManager()
    // A replaced or popped fragment is no longer added at once, but its view stays until its exit transition ends.
    pending.outgoing.removeAll { it.view == null || manager == null }
    if (pending.outgoing.isNotEmpty()) return
    val incoming = pending.incoming
    // A host that is not resumed (the app in the background) does not resume its fragments: the change is done anyway.
    if (incoming != null && incoming.isAdded && !incoming.isResumed && hostFragment?.isResumed == true) return
    completeTransition(pending)
  }

  private fun completeTransition(pending: PendingTransition) {
    if (transition !== pending) return
    transition = null
    disarmWatchdog()
    // The stack is final here; a native pop in the frame before the posted settle names its screens from this.
    childManager()?.let { settledStack = actualStack(it) }
    Log.d(TAG, "transition done: in ${pending.incoming?.tag}")
    val incoming = pending.incoming
    // The incoming screen never resumed (the app is in the background): its didShow now, not animated.
    flushWillShow()
    if (incoming != null && !incoming.isResumed) incoming.screen?.let { emitShow(EVENT_DID_SHOW, it, animated = false) }
    // Settle after the FragmentManager finishes the pass that got here (it may be running its own transactions).
    post {
      stackDidSettle()
      if (dirty) reconcile()
    }
  }

  private val backStackListener =
      object : FragmentManager.OnBackStackChangedListener {
        override fun onBackStackChanged() {
          if (transition == null && !reconciling) post { stackDidSettle() }
        }

        override fun onBackStackChangeStarted(fragment: Fragment, pop: Boolean) {
          if (reconciling || transition != null || !pop) return
          // A pop the FragmentManager started: the back arrow, system back, or a predictive back gesture. The stack it pops
          // is the settled one (taken when the last change completed, not when its settle ran a frame later): for a
          // popBackStack() (the back arrow, a tab re-select's pop to the root) the FragmentManager has already removed the
          // popped entries when it calls this, so its back stack would name the wrong screens (the transition then waited
          // for a screen that never resumed).
          val manager = childManager() ?: return
          val current = settledStack.ifEmpty { actualStack(manager) }
          val requested = nativePopTarget
          nativePopTarget = null
          val targetTag =
              if (requested != null && requested in current) {
                requested
              } else {
                if (requested != null) Log.w(TAG, "native pop target $requested is not in the stack: popping one screen")
                current.getOrNull(current.size - 2)
              }
          val revealed = fragmentOf(manager, targetTag) as? AstryxStackScreenFragment
          val leaving = current.drop(current.indexOf(targetTag) + 1).mapNotNull { fragmentOf(manager, it) }
          Log.i(TAG, "pop transaction started (leaving ${leaving.size}) t=${android.os.SystemClock.uptimeMillis()}")
          begin(revealed, leaving.toSet(), animated = true, native = true, gesture = backCallback.inGesture, pop = true, swipe = backCallback.inGesture && backCallback.fromEdge)
        }

        override fun onBackStackChangeCommitted(fragment: Fragment, pop: Boolean) {
          commitGestureChrome()
          // A swipe's onWillShow goes at its commit; a key or three-button back (committed right after it starts on newer
          // Android) keeps waiting for the pop's first moving frame.
          if (willShowPreDraw == null) flushWillShow()
          val pending = transition ?: return
          if (pending.gesture) {
            pending.gesture = false
            armWatchdog(pending)
            post { checkTransitionDone() }
          }
        }

        override fun onBackStackChangeCancelled() {
          val pending = transition ?: return
          if (!pending.native) return
          transition = null
          // Nothing of the revealed screen's chrome stays: the top's is shown (and its onWillShow never goes).
          dropWillShow()
          restoreTopChrome()
          Log.i(TAG, "predictive back cancelled t=${android.os.SystemClock.uptimeMillis()}")
          val top = screenByTag[shownStack.lastOrNull() ?: ""]
          if (top != null) emitRoute(EVENT_GESTURE_CANCEL, top)
          updateBackGate()
          post { if (dirty) reconcile() }
        }
      }

  // ---- Settled ------------------------------------------------------------------------------------------------------

  /** The stack is settled: report what left it (native pops, dismissed screens), update the back gate and arrows. */
  private fun stackDidSettle() {
    if (transition != null || deleted) return
    val manager = childManager() ?: return
    val actual = actualStack(manager)
    val popped =
        StackPlan.nativelyPopped(shownStack, actual) { tag ->
          val screen = screenByTag[tag]
          screen != null && screen in screens && screen.isActive && !screen.nativelyPopped
        }
    if (popped.isNotEmpty()) {
      val keys = popped.mapNotNull { screenByTag[it] }.onEach { it.nativelyPopped = true }.map { it.route }
      Log.d(TAG, "native pop of ${keys.size}")
      emitNativePop(keys)
    }
    for (screen in screens) {
      if (screen.isActive || screen.dismissReported || screen.stackTag in actual) continue
      screen.dismissReported = true
      emitRoute(EVENT_SCREEN_DISMISSED, screen)
    }
    // Screens React deleted that left the stack: drop them.
    screenByTag.entries.removeAll { (tag, screen) -> screen !in screens && tag !in actual }
    val changed = shownStack != actual
    shownStack = actual
    settledStack = actual
    nativePopTarget = null
    updateBackArrows()
    updateBackGate()
    cancelChromeTimeline()
    chromeScreen = null
    applyStatusBar()
    tellAppearance(topScreen()?.options?.appearance ?: ScreenAppearance.UNSPECIFIED)
    if (changed) notifyStackObserver()
    giveInitialFocus()
  }

  /** Tells the nearest ancestor that follows this stack (a tab screen) that it settled on a different stack. */
  private fun notifyStackObserver() {
    var ancestor = parent
    while (ancestor != null) {
      if (ancestor is AstryxTabScreenView) {
        ancestor.nestedStackObserver.onNestedStackSettled()
        return
      }
      ancestor = ancestor.parent
    }
  }

  private fun updateBackArrows(stack: List<String> = shownStack) {
    stack.forEachIndexed { index, tag ->
      val screen = screenByTag[tag] ?: return@forEachIndexed
      screen.container.appBar.setBackArrow(StackPlan.showsBackArrow(index, screen.options.headerBackVisible))
    }
  }

  // ---- Back ---------------------------------------------------------------------------------------------------------

  private fun topScreen(): AstryxStackScreenView? = screenByTag[shownStack.lastOrNull() ?: ""]

  /** Stack hosts nested in this host's screens (registered by the nested host while attached). */
  private val nestedHosts = LinkedHashSet<AstryxStackHostView>()
  private var parentHost: AstryxStackHostView? = null

  /** Whether this host takes system back now (its own gate), before nested stacks are considered. */
  private fun ownGate(): Boolean {
    val pending = transition
    return StackPlan.hostTakesBack(
        depth = shownStack.size,
        backEnabled = backEnabled,
        topGestureEnabled = topScreen()?.options?.gestureEnabled ?: true,
        shown = isAttachedToWindow && isShown,
        transitioning = pending != null && !pending.gesture,
    ) && hostFragment?.isAdded == true && childManager() != null
  }

  /** The innermost open stack wins: a host gives back to a stack nested in its top screen that takes it. */
  internal fun takesBack(): Boolean {
    val top = topScreen()
    val innerTakes = nestedHosts.any { inner -> top != null && inner.isInside(top) && inner.takesBack() }
    return StackPlan.innermostTakesBack(ownGate(), innerTakes)
  }

  /** Whether this host sits in [screen]'s container (directly or deeper). */
  private fun isInside(screen: AstryxStackScreenView): Boolean {
    var parentView = parent
    while (parentView != null) {
      if (parentView === screen.container) return true
      parentView = parentView.parent
    }
    return false
  }

  /** The nearest stack host above this one (through the screen container it sits in), or null. */
  private fun findParentHost(): AstryxStackHostView? {
    var parentView = parent
    while (parentView != null) {
      if (parentView is AstryxScreenContainer) return parentView.screen.host
      parentView = parentView.parent
    }
    return null
  }

  private fun registerWithParentHost() {
    val found = findParentHost()
    if (found === parentHost) return
    parentHost?.let {
      it.nestedHosts.remove(this)
      it.updateBackGate()
    }
    parentHost = found
    found?.nestedHosts?.add(this)
    found?.updateBackGate()
  }

  private fun unregisterFromParentHost() {
    parentHost?.let {
      it.nestedHosts.remove(this)
      it.updateBackGate()
    }
    parentHost = null
  }

  override fun onVisibilityAggregated(isVisible: Boolean) {
    super.onVisibilityAggregated(isVisible)
    // A stack hidden by an ancestor (React's display: none, an unselected tab) never takes back nor steers the status bar.
    updateBackGate()
    if (isVisible) applyStatusBar() else restoreStatusBar()
  }

  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    updateBackGate()
  }

  private fun readImeVisible(): Boolean = ViewCompat.getRootWindowInsets(this)?.isVisible(WindowInsetsCompat.Type.ime()) == true

  private fun updateImeVisible() {
    val visible = readImeVisible()
    if (visible == imeVisible) return
    imeVisible = visible
    updateBackGate()
  }

  /** Enables the host's back callback and makes the host fragment the primary navigation fragment while it takes back. */
  internal fun updateBackGate() {
    // Never switched off mid-gesture: the dispatcher must deliver the gesture's end to the callback that began it. Off
    // while the keyboard is up: the IME's own callback then hides it, with no pop and no predictive-back preview.
    val takes = StackPlan.backCallbackEnabled(takesBack(), imeVisible, backCallback.inGesture)
    val wasEnabled = backCallback.isEnabled
    backCallback.isEnabled = takes
    if (takes && !wasEnabled) reinstallBackCallback()
    if (wasEnabled != takes) parentHost?.updateBackGate()
    val fragment = hostFragment ?: return
    if (!fragment.isAdded) return
    val parentManager = fragment.parentFragmentManager
    if (parentManager.isDestroyed) return
    val isPrimary = parentManager.primaryNavigationFragment === fragment
    if (takes == isPrimary) return
    // Only ever clear our own: another stack may be the primary one.
    val transaction = parentManager.beginTransaction().setPrimaryNavigationFragment(if (takes) fragment else null)
    try {
      transaction.commitNowAllowingStateLoss()
    } catch (error: IllegalStateException) {
      parentManager.beginTransaction().setPrimaryNavigationFragment(if (takes) fragment else null).commitAllowingStateLoss()
    }
  }

  /**
   * Re-adds the host's back callback as the dispatcher's newest (asked first; see AstryxFragmentBackBridge), owned by the
   * host fragment's lifecycle: the dispatcher drops it when that fragment stops or is destroyed, so a host that leaves
   * without `drop()` (its fragment removed with an outer screen) is not kept alive by the activity's dispatcher.
   */
  private fun reinstallBackCallback() {
    val fragment = hostFragment ?: return
    val activity = fragment.activity ?: return
    if (!fragment.lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.CREATED)) return
    backCallback.remove()
    // Its window's dispatcher: a stack inside a modal window (a React Native Modal is a ComponentDialog, and a namespaced
    // runtime the doc site presents in one) gets back from the dialog's, never the activity's.
    val dispatcher = findViewTreeOnBackPressedDispatcherOwner()?.onBackPressedDispatcher ?: activity.onBackPressedDispatcher
    org.astryx.platform.AstryxDialogBack.adopt(this)
    dispatcher.addCallback(fragment, backCallback)
    // A running namespaced runtime's host must stay in front of the app runtime's callbacks (AstryxBackOrder).
    org.astryx.platform.AstryxBackOrder.outerReinstalled(engine.runtime)
  }

  /** The bridge failed against this app's androidx.fragment (a newer one): say so once; back still pops, unscrubbed. */
  private fun reportBridgeUnusable() {
    if (bridgeFailureLogged) return
    bridgeFailureLogged = true
    Log.w(TAG, "predictive back scrub unavailable with this androidx.fragment version; back pops with the screen transitions instead", AstryxFragmentBackBridge.failure())
  }

  /** The app bar's back arrow on [screen] (and TalkBack's activation of it). */
  internal fun backButtonTapped(screen: AstryxStackScreenView) {
    val manager = childManager() ?: return
    if (manager.isStateSaved) return
    when (StackPlan.backButtonOutcome(canPop, screen.stackTag == shownStack.lastOrNull(), shownStack.size, transition != null)) {
      BackButtonOutcome.POP ->
          popStart.button(screen) {
            manager.popBackStack()
            executePending(manager)
          }
      BackButtonOutcome.PREVENTED -> emitBackPrevented(screen, "button")
      BackButtonOutcome.IGNORE -> Unit
    }
  }

  /** onPopStart's order: before each native pop's transaction, once per pop (PopStartNotice). */
  private val popStart = PopStartNotice<AstryxStackScreenView>(emit = ::emitPopStart, emitCancel = { emitRoute(EVENT_GESTURE_CANCEL, it) })

  private inner class StackBackCallback : OnBackPressedCallback(false) {
    var inGesture = false
      private set
    /** The started back came from a swipe edge (not a key or three-button back the system animates the same way). */
    var fromEdge = false
      private set

    override fun handleOnBackStarted(backEvent: BackEventCompat) {
      val manager = childManager() ?: return
      if (manager.isStateSaved) return
      setShrinkSeeking(manager, true)
      val source = PopStartNotice.startSource(backEvent.swipeEdge)
      fromEdge = source == PopStartNotice.SOURCE_GESTURE
      // The pop-start notice first: JavaScript hears it before the bridge starts the pop's (seekable) transaction.
      popStart.started(topScreen(), source) {
        // Without the bridge (a newer androidx.fragment) there is no scrub: the gesture's end pops as a back press does.
        if (!AstryxFragmentBackBridge.started(manager)) {
          setShrinkSeeking(manager, false)
          if (!AstryxFragmentBackBridge.isUsable()) reportBridgeUnusable()
        } else {
          inGesture = true
          executePending(manager)
        }
      }
    }

    /** backPreview 'shrink': the leaving top's transition, linear while the gesture drives it, eased when played whole. */
    private fun setShrinkSeeking(manager: FragmentManager, seeking: Boolean) {
      val top = fragmentOf(manager, shownStack.lastOrNull()) ?: return
      val current = top.returnTransition as? ShrinkRevealTransition ?: return
      if (current.seeking != seeking) top.returnTransition = ShrinkRevealTransition(PixelUtil.toPixelFromDIP(SHRINK_CORNER_DP), layoutDirection == View.LAYOUT_DIRECTION_RTL, seeking)
    }

    override fun handleOnBackProgressed(backEvent: BackEventCompat) {
      val manager = childManager() ?: return
      if (inGesture && !AstryxFragmentBackBridge.progressed(manager, backEvent)) reportBridgeUnusable()
    }

    override fun handleOnBackPressed() {
      // A React Native Modal's key listener must not answer this press too (AstryxDialogBack).
      org.astryx.platform.AstryxBackOrder.markHandled()
      val manager = childManager() ?: return
      if (manager.isStateSaved) {
        inGesture = false
        popStart.reset()
        return
      }
      // A press ending a gesture was announced at its start; any other press is announced before its popBackStack.
      popStart.pressed(topScreen()) {
        if (inGesture) {
          inGesture = false
          commitGestureChrome()
          // The gesture began through the bridge, so its pop is prepared: a commit that fails is logged and not followed by
          // a second pop (that would run beside the prepared one); the next back press pops plainly, the bridge now off.
          if (!AstryxFragmentBackBridge.completed(manager)) reportBridgeUnusable()
        } else {
          // A back press without a gesture (three-button navigation, TalkBack, a key, or any back once the bridge is off,
          // which never starts a gesture): the pop with its transitions.
          manager.popBackStack()
          executePending(manager)
        }
      }
      updateBackGate()
    }

    override fun handleOnBackCancelled() {
      val manager = childManager() ?: return
      // A gesture announced without a transaction (no bridge) reports its gestureCancel here; else the FragmentManager does.
      popStart.cancelled(transactionBegan = inGesture) {
        inGesture = false
        restoreTopChrome()
        if (!AstryxFragmentBackBridge.cancelled(manager)) reportBridgeUnusable()
        // The screen stays: its later back without the gesture plays the eased copy again.
        setShrinkSeeking(manager, false)
        updateBackGate()
      }
    }
  }

  // ---- Status bar (the top screen's statusBarStyle / statusBarHidden) ----------------------------------------------

  // ---- Screen appearance --------------------------------------------

  /**
   * The screen whose chrome the window shows while a transition between screens with an appearance runs: the status and
   * navigation bars and a following tabs host take it at the moment ScreenAppearance.moment says, not when the stack
   * settles. Null: the settled top's (as usual).
   */
  private var chromeScreen: AstryxStackScreenView? = null
  /** A predictive back gesture's revealed screen, whose chrome is taken when the gesture commits (a cancel drops it). */
  private var chromeOnCommit: AstryxStackScreenView? = null
  /** The pages that gesture's pop takes away (the timeline after its commit watches them leave). */
  private var chromeOnCommitLeaving: List<Fragment> = emptyList()
  private var chromePreDraw: ViewTreeObserver.OnPreDrawListener? = null
  /** The appearance last told to the nearest tabs host (AstryxScreenAppearanceObserver). */
  private var toldAppearance: String? = null

  private fun armChromeFollow(incoming: AstryxStackScreenView?, outgoing: Set<Fragment>, gesture: Boolean, animated: Boolean, pop: Boolean) {
    val leaving = outgoing.mapNotNull { (it as? AstryxStackScreenFragment)?.screen?.options?.appearance }
    when (ScreenAppearance.moment(incoming?.options?.appearance ?: ScreenAppearance.UNSPECIFIED, leaving, gesture)) {
      ScreenAppearance.Moment.SETTLE -> Unit
      ScreenAppearance.Moment.ON_COMMIT -> {
        chromeOnCommit = incoming
        chromeOnCommitLeaving = outgoing.toList()
      }
      ScreenAppearance.Moment.WITH_TRANSITION -> followChromeWithTransition(incoming, outgoing.toList(), animated, barsAtFirstFrame = !pop)
    }
  }

  /** The predictive back gesture committed: the revealed screen's chrome with the rest of its pop. */
  private fun commitGestureChrome() {
    val screen = chromeOnCommit ?: return
    chromeOnCommit = null
    val leaving = chromeOnCommitLeaving
    chromeOnCommitLeaving = emptyList()
    followChromeWithTransition(screen, leaving, animated = true, midway = true)
  }

  /** A predictive back gesture was cancelled: nothing of the revealed screen's chrome stays; the top's is shown. */
  private fun restoreTopChrome() {
    chromeOnCommit = null
    chromeOnCommitLeaving = emptyList()
    cancelChromeTimeline()
    chromeScreen = null
    applyStatusBar()
    tellAppearance(topScreen()?.options?.appearance ?: ScreenAppearance.UNSPECIFIED)
  }

  private fun cancelChromeTimeline() {
    chromePreDraw?.let { viewTreeObserver.removeOnPreDrawListener(it) }
    chromePreDraw = null
  }

  /**
   * Takes [screen]'s chrome with the transition the transaction just started, as ScreenAppearance.ChromeTimeline decides
   * on each drawn frame. A push ([barsAtFirstFrame]) asks for the system bars on the first frame, before the animators
   * start: the system's bar update holds the app's frames until it has drawn them, and asked inside the motion it froze
   * the push (measured on the API 36 emulator: 12 frozen frames and +~130 ms to the first incoming frame). A pop asks
   * once its pages move (for a fade, once the leaving page is half faded): asked at the transaction, the leaving page's
   * bars were re-themed for up to 18 frames before it moved. The tab bar follows when the pages cross. The settle takes it
   * in any case.
   */
  private fun followChromeWithTransition(screen: AstryxStackScreenView?, leaving: List<Fragment>, animated: Boolean, midway: Boolean = false, barsAtFirstFrame: Boolean = false) {
    cancelChromeTimeline()
    val incomingFragment = screen?.fragment
    val transitions = listOfNotNull(incomingFragment?.enterTransition, incomingFragment?.reenterTransition) + leaving.flatMap { listOfNotNull(it.exitTransition, it.returnTransition) }
    val timeline =
        ScreenAppearance.ChromeTimeline(
            animated = animated && transitions.isNotEmpty(),
            fades = transitions.any { it is MaterialSharedAxis || it is Fade },
            maxFrames = CHROME_CROSS_FRAMES,
            midway = midway,
            barsAtFirstFrame = barsAtFirstFrame,
        )
    val leavingViews = leaving.mapNotNull { it.view }
    val began = android.os.SystemClock.uptimeMillis()
    val listener =
        object : ViewTreeObserver.OnPreDrawListener {
          override fun onPreDraw(): Boolean {
            val incomingView = screen?.fragment?.view
            val incomingShown = incomingView?.let { shownAlpha(it) } ?: 1f
            val leavingShown = leavingViews.maxOfOrNull { shownAlpha(it) } ?: 0f
            val moving = (listOfNotNull(incomingView) + leavingViews).any { offRest(it) }
            val systemBarsBefore = timeline.systemBarsDue
            val tabBarBefore = timeline.tabBarDue
            timeline.frame(ScreenAppearance.TransitionFrame(incomingShown, leavingShown, moving))
            if (timeline.systemBarsDue && !systemBarsBefore) {
              Log.i(TAG, "chrome system bars follow ${screen?.stackTag} (appearance ${screen?.options?.appearance}) +${android.os.SystemClock.uptimeMillis() - began} ms in=$incomingShown out=$leavingShown t=${android.os.SystemClock.uptimeMillis()}")
              chromeScreen = screen
              applyStatusBar()
            }
            if (timeline.tabBarDue && !tabBarBefore) {
              Log.i(TAG, "chrome tab bar follows ${screen?.stackTag} +${android.os.SystemClock.uptimeMillis() - began} ms t=${android.os.SystemClock.uptimeMillis()}")
              tellAppearance(screen?.options?.appearance ?: ScreenAppearance.UNSPECIFIED)
            }
            if (timeline.done) {
              viewTreeObserver.removeOnPreDrawListener(this)
              if (chromePreDraw === this) chromePreDraw = null
            } else {
              invalidate()  // the next frame looks again (the transition draws them anyway)
            }
            return true
          }
        }
    chromePreDraw = listener
    viewTreeObserver.addOnPreDrawListener(listener)
    invalidate()
  }

  /**
   * onWillShow of the change [begin] starts. A push and a change without animation report it at once. A predictive back
   * swipe reports it when it commits (onBackStackChangeCommitted, when its chrome follows; a cancel drops it). Any other
   * animated pop (a key or three-button back included, even when the system animates it through the back callback's
   * progress) reports it on the first drawn frame where a page visibly moves
   * (ScreenAppearance.visiblyMoving: the leaving page, or the revealed page once it shows), at the latest after
   * [CHROME_CROSS_FRAMES] frames or when the change completes: the pop's transaction comes frames before its motion, and
   * a listener (the router's tab bar appearance) acting on it changed the screen while the leaving page still stood
   * still.
   */
  private var willShowPreDraw: ViewTreeObserver.OnPreDrawListener? = null
  private var pendingWillShow: (() -> Unit)? = null

  private fun emitWillShow(incoming: AstryxStackScreenFragment?, outgoing: Set<Fragment>, animated: Boolean, swipe: Boolean, pop: Boolean) {
    flushWillShow()
    val screen = incoming?.screen ?: return
    if (swipe) {
      pendingWillShow = { emitShow(EVENT_WILL_SHOW, screen, animated) }
      return
    }
    if (!pop || !animated) {
      emitShow(EVENT_WILL_SHOW, screen, animated)
      return
    }
    val leavingViews = outgoing.mapNotNull { it.view }
    val began = android.os.SystemClock.uptimeMillis()
    var frames = 0
    pendingWillShow = { emitShow(EVENT_WILL_SHOW, screen, animated) }
    val listener =
        object : ViewTreeObserver.OnPreDrawListener {
          override fun onPreDraw(): Boolean {
            frames += 1
            val pages = listOfNotNull(incoming?.view) + leavingViews
            val moving = pages.any { ScreenAppearance.visiblyMoving(offRest(it), shownAlpha(it)) }
            if (moving || frames > CHROME_CROSS_FRAMES) {
              Log.i(TAG, "willShow ${screen.stackTag} on the pop's first moving frame +${android.os.SystemClock.uptimeMillis() - began} ms (frame $frames${if (moving) "" else ", none moved"})")
              flushWillShow()
            } else {
              invalidate()
            }
            return true
          }
        }
    willShowPreDraw = listener
    viewTreeObserver.addOnPreDrawListener(listener)
    invalidate()
  }

  /** A cancelled gesture: its pending onWillShow never goes. */
  private fun dropWillShow() {
    willShowPreDraw?.let { viewTreeObserver.removeOnPreDrawListener(it) }
    willShowPreDraw = null
    pendingWillShow = null
  }

  /** A pending onWillShow goes now (its frame came, the change completed, or another change begins). */
  private fun flushWillShow() {
    willShowPreDraw?.let { viewTreeObserver.removeOnPreDrawListener(it) }
    willShowPreDraw = null
    val emit = pendingWillShow ?: return
    pendingWillShow = null
    emit()
  }

  /** Whether a transition is moving [view] (ScreenAppearance.offRest). */
  private fun offRest(view: View): Boolean = ScreenAppearance.offRest(view.isAttachedToWindow && view.visibility == View.VISIBLE, shownAlpha(view), view.translationX, view.translationY, view.scaleX, view.scaleY)

  /**
   * How much of [view] shows: 0 out of the window or not visible, else its alpha times its transition alpha (the fragment
   * transitions fade through the transition alpha, API 29+, which `alpha` does not report: measured on API 36, reading
   * `alpha` alone let the tab bar switch 3–5 frames before the pages moved).
   */
  private fun shownAlpha(view: View): Float {
    if (!view.isAttachedToWindow || view.visibility != View.VISIBLE) return 0f
    val transition = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) view.transitionAlpha else 1f
    return view.alpha * transition
  }

  /** The window's chrome takes [screen]'s: its status/navigation bar request and, for a tabs host above, its appearance. */
  private fun followChromeOf(screen: AstryxStackScreenView?) {
    Log.d(TAG, "chrome follows ${screen?.stackTag} (appearance ${screen?.options?.appearance})")
    chromeScreen = screen
    applyStatusBar()
    tellAppearance(screen?.options?.appearance ?: ScreenAppearance.UNSPECIFIED)
  }

  /** Tells the nearest ancestor that follows this stack (a tab screen) its top screen's appearance, once per change. */
  private fun tellAppearance(appearance: String) {
    if (toldAppearance == appearance) return
    var ancestor = parent
    while (ancestor != null) {
      if (ancestor is AstryxTabScreenView) {
        toldAppearance = appearance
        ancestor.appearanceObserver.onNestedStackAppearance(appearance)
        return
      }
      ancestor = ancestor.parent
    }
    // No observer above yet (not attached under a tab screen): told again at the next follow or settle.
    Log.d(TAG, "appearance $appearance: no observer above (attached $isAttachedToWindow)")
  }

  /** Whether this stack draws nothing (StatusBarVisibility: its own alpha or an ancestor's is 0). */
  private fun drawsNothing(): Boolean =
      StatusBarVisibility.drawsNothing(generateSequence<View>(this) { it.parent as? View }.map { it.alpha })

  private fun applyStatusBar() {
    if (!isAttachedToWindow || !isShown) return
    // A stack nobody sees (an unfocused drawn tab) never steers the bars; it asks again once it shows
    // (barVisibilityListener).
    if (drawsNothing()) {
      restoreStatusBar()
      return
    }
    val topScreen = chromeScreen ?: topScreen() ?: return
    val top = topScreen.options
    // `auto` on a screen with its own appearance asks for that appearance's glyphs, and the navigation bar's.
    val style = ScreenAppearance.statusBarStyle(top.statusBarStyle, top.appearance)
    val navigationLight = ScreenAppearance.navigationLight(top.appearance)
    // Inside a React Native Modal (a drawn full-screen modal route, e.g. a Showcase app): that Dialog window owns the bar
    // while it is up, so the top screen's ask goes to it (AstryxWindowStatusBars), never to the activity's under it.
    val dialogWindow = AstryxWindowStatusBars.dialogWindowOf(this)
    if (dialogWindow != null) {
      engine.currentActivity?.window?.let { StatusBarOwner.release(it, this) }
      AstryxWindowStatusBars.request(dialogWindow, this, style, top.statusBarHidden)
      return
    }
    AstryxWindowStatusBars.release(this)
    val window = engine.currentActivity?.window ?: return
    StatusBarOwner.apply(window, this, style, top.statusBarHidden, navigationLight)
  }

  private fun restoreStatusBar() {
    AstryxWindowStatusBars.release(this)
    val window = engine.currentActivity?.window ?: return
    StatusBarOwner.release(window, this)
  }

  // ---- Tab re-select (the Android tabs host) -----------------------------------------------------------------------

  /** What the tabs host asks of the stack on a tab re-select (AstryxTabReselectTarget), answered by this host. */
  internal val reselectTarget: AstryxTabReselectTarget =
      object : AstryxTabReselectTarget {
        override fun depth(): Int = this@AstryxStackHostView.depth()

        override fun isTransitioning(): Boolean = this@AstryxStackHostView.isTransitioning()

        override fun popToRootEnabled(): Boolean = this@AstryxStackHostView.popToRootEnabled()

        override fun popToRootForReselect(): Boolean = this@AstryxStackHostView.popToRootForReselect()

        override fun scrollToTopForReselect() = this@AstryxStackHostView.scrollToTopForReselect()
      }

  internal fun depth(): Int = shownStack.size

  internal fun isTransitioning(): Boolean = transition != null

  internal fun popToRootEnabled(): Boolean = popToRootAllowed

  internal fun popToRootForReselect(): Boolean {
    if (shownStack.size < 2) return true
    if (!popToRootAllowed) {
      topScreen()?.let { emitBackPrevented(it, "reselect") }
      return false
    }
    val manager = childManager() ?: return false
    if (manager.isStateSaved || transition != null) return false
    // A native pop to the root (reported with onNativePop when it settles).
    nativePopTarget = shownStack[0]
    popEntries(manager, shownStack[1])
    executePending(manager)
    return true
  }

  internal fun scrollToTopForReselect() {
    topScreen()?.container?.scrollToTop()
  }

  // ---- Events --------------------------------------------------------------------------------------------------------

  /** Where events go: none once the host is deleted. */
  private val sink: AstryxStackHostEvents?
    get() = if (deleted) null else eventSink

  private fun emitShow(name: String, screen: AstryxStackScreenView, animated: Boolean) {
    if (name == EVENT_WILL_SHOW) sink?.onWillShow(navKey, screen.route, animated) else sink?.onDidShow(navKey, screen.route, animated)
  }

  private fun emitRoute(name: String, screen: AstryxStackScreenView) {
    if (name == EVENT_SCREEN_DISMISSED) sink?.onScreenDismissed(navKey, screen.route) else sink?.onGestureCancel(navKey, screen.route)
  }

  private fun emitPopStart(screen: AstryxStackScreenView, source: String) {
    Log.i(TAG, "popStart ${screen.route} source=$source t=${android.os.SystemClock.uptimeMillis()}")
    sink?.onPopStart(navKey, screen.route, AstryxStackHostSeamStackPopStartEventSource.fromWire(source))
  }

  private fun emitNativePop(keys: List<String>) {
    sink?.onNativePop(navKey, keys)
  }

  private fun emitBackPrevented(screen: AstryxStackScreenView, source: String) {
    sink?.onBackPrevented(navKey, screen.route, AstryxStackHostSeamStackBackPreventedEventSource.fromWire(source))
  }

  internal companion object {
    /** Frames the chrome waits at most for a transition's pages to move or cross (followChromeWithTransition); the settle follows anyway. */
    private const val CHROME_CROSS_FRAMES = 40
    /** backPreview 'shrink': the leaving screen's full corner radius (Material 3's large shape). */
    private const val SHRINK_CORNER_DP = 28f
    /** The smallest view a new screen's initial focus goes to, dp (initialFocusTarget). */
    private const val MIN_FOCUS_TARGET_DP = 2f
    private const val TAG = "AstryxStackHost"
    // The transition watchdog: well past a 300 ms transition at the animator duration scale (base + scale × per-scale).
    private const val WATCHDOG_BASE_MS = 1500L
    private const val WATCHDOG_PER_SCALE_MS = 1500f
    const val EVENT_WILL_SHOW = "topWillShow"
    const val EVENT_DID_SHOW = "topDidShow"
    const val EVENT_GESTURE_CANCEL = "topGestureCancel"
    const val EVENT_NATIVE_POP = "topNativePop"
    const val EVENT_SCREEN_DISMISSED = "topScreenDismissed"
    const val EVENT_BACK_PREVENTED = "topBackPrevented"
    const val EVENT_POP_START = "topPopStart"
  }
}

/**
 * The stack host's fragment (headless: the host puts its view, the screens' FragmentContainerView, inside itself). A
 * fragment re-created from saved state has no host and removes itself with its back stack (StackRestore).
 */
internal class AstryxStackHostFragment() : Fragment() {
  internal var host: AstryxStackHostView? = null

  override fun onCreate(savedInstanceState: android.os.Bundle?) {
    super.onCreate(savedInstanceState)
    if (StackRestore.removesItself(boundToHost = host != null)) {
      Log.i("AstryxStackHost", "host fragment re-created from saved state without a host view: removing it and its back stack (JavaScript rebuilds the stack)")
      parentFragmentManager.beginTransaction().remove(this).commitAllowingStateLoss()
    }
  }

  override fun onCreateView(inflater: android.view.LayoutInflater, container: ViewGroup?, savedInstanceState: android.os.Bundle?): View =
      androidx.fragment.app.FragmentContainerView(inflater.context).apply {
        id = R.id.astryx_stack_container
        clipChildren = false
      }

  override fun onViewCreated(view: View, savedInstanceState: android.os.Bundle?) {
    super.onViewCreated(view, savedInstanceState)
    host?.hostFragmentViewCreated(this)
  }

  override fun onResume() {
    super.onResume()
    host?.hostFragmentResumed(this)
  }

  override fun onPause() {
    super.onPause()
    host?.hostFragmentPaused()
  }

  override fun onDestroyView() {
    val view = view
    super.onDestroyView()
    host?.hostFragmentViewDestroyed(this, view)
  }
}

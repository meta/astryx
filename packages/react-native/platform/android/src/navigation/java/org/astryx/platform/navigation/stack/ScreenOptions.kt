// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. An Android stack screen's props as plain data (the host contract: the same names as
// iOS), reduced one prop at a time by the view manager. Every contract screen prop is either applied on Android or
// listed in [ScreenOptions.UNAVAILABLE] — documented as unavailable on Android
// (platform/docs/capabilities/navigation.md) and a no-op here, which the JVM tests assert. Pure Kotlin.
package org.astryx.platform.navigation.stack

internal data class ScreenOptions(
    val routeKey: String = "",
    val active: Boolean = true,
    val title: String = "",
    val headerShown: Boolean = true,
    val headerTransparent: Boolean = false,
    val headerLargeTitleEnabled: Boolean = false,
    /** StackHeader's `heading={<StackHeaderLargeTitle/>}`: the large title in the bar row, not a collapsing band. */
    val headerLargeTitleInRow: Boolean = false,
    val headerSubtitle: String = "",
    val headerBackVisible: Boolean = true,
    val headerShadowVisible: Boolean = true,
    /** ARGB, or null for the theme's. */
    val headerTintColor: Int? = null,
    /** `headerStyle.backgroundColor`, ARGB, or null for the theme's surface. */
    val headerBackgroundColor: Int? = null,
    /** (revision 18) `headerStyle.scrolledBackgroundColor`, ARGB: the bar's colour once lifted or collapsed; null keeps the rest colour. */
    val headerScrolledBackgroundColor: Int? = null,
    /** (revision 18) `headerStyle.scrolledBorderColor`, ARGB: a hairline at the bar's bottom edge once content is under it; null: none. */
    val headerScrolledBorderColor: Int? = null,
    val gestureEnabled: Boolean = true,
    val animation: StackAnimation = StackAnimation.DEFAULT,
    /** `backPreview` (Android): `shrink` — the back gesture shrinks this screen and reveals the one under it. */
    val backPreviewShrink: Boolean = false,
    val replaceAsPop: Boolean = false,
    /** `unspecified`, `light`, `dark`: the screen's own light/dark while it is on top (ScreenAppearance). */
    val appearance: String = ScreenAppearance.UNSPECIFIED,
    /** `auto`, `light` (light content: light icons), `dark`. */
    val statusBarStyle: String = "auto",
    val statusBarHidden: Boolean = false,
    val scrollViewNativeID: String = "",
) {
  /** A collapsing large-title band (the medium bar): a large title that is not in the row. */
  val collapsingLargeTitle: Boolean
    get() = headerLargeTitleEnabled && !headerLargeTitleInRow

  /** The options with one prop applied; an unavailable or unknown prop leaves them unchanged. */
  fun with(prop: String, value: Any?): ScreenOptions =
      when (prop) {
        "routeKey" -> copy(routeKey = value as? String ?: "")
        "active" -> copy(active = value as? Boolean ?: true)
        "title" -> copy(title = value as? String ?: "")
        "headerShown" -> copy(headerShown = value as? Boolean ?: true)
        "headerTransparent" -> copy(headerTransparent = value as? Boolean ?: false)
        "headerLargeTitleEnabled" -> copy(headerLargeTitleEnabled = value as? Boolean ?: false)
        "headerLargeTitleInRow" -> copy(headerLargeTitleInRow = value as? Boolean ?: false)
        "headerSubtitle" -> copy(headerSubtitle = value as? String ?: "")
        "headerBackVisible" -> copy(headerBackVisible = value as? Boolean ?: true)
        "headerShadowVisible" -> copy(headerShadowVisible = value as? Boolean ?: true)
        "headerTintColor" -> copy(headerTintColor = (value as? Number)?.toInt())
        // The view manager resolves `headerStyle`'s backgroundColor (a color value in an object) to ARGB first.
        "headerStyle" -> copy(headerBackgroundColor = (value as? Number)?.toInt())
        // The view manager splits `headerStyle` (revision 18): its scrolledBackgroundColor arrives under this key.
        "headerStyle.scrolledBackgroundColor" -> copy(headerScrolledBackgroundColor = (value as? Number)?.toInt())
        "headerStyle.scrolledBorderColor" -> copy(headerScrolledBorderColor = (value as? Number)?.toInt())
        "gestureEnabled" -> copy(gestureEnabled = value as? Boolean ?: true)
        "animation" -> copy(animation = StackAnimation.of(value as? String))
        // An unknown value reads as 'default' (the union may grow).
        "backPreview" -> copy(backPreviewShrink = value == "shrink")
        "animationTypeForReplace" -> copy(replaceAsPop = value == "pop")
        "appearance" -> copy(appearance = ScreenAppearance.of(value))
        "statusBarStyle" -> copy(statusBarStyle = (value as? String)?.takeIf { it == "light" || it == "dark" } ?: "auto")
        "statusBarHidden" -> copy(statusBarHidden = value as? Boolean ?: false)
        "scrollViewNativeID" -> copy(scrollViewNativeID = value as? String ?: "")
        else -> this
      }

  companion object {
    /**
     * Contract screen props with no Android equivalent: accepted (the contract is one for both platforms) and ignored.
     * - `fullScreenGestureEnabled`: Android's back gesture is the system's edge swipe (predictive back); there is no
     *   full-width content pop.
     * - `headerBackButtonMenuEnabled`: Android has no long-press back menu.
     * - `headerBackTitle`, `hasHeaderBackTitle`, `headerBackButtonDisplayMode`: the Material 3 app bar's navigation icon
     *   is an arrow without a title (always the "minimal" display).
     * - `headerLargeSubtitle`: the large (collapsing) Material app bar shows the title only.
     * - `scrollEdgeEffects`: iOS 26's scroll edge effect; Material's app bar lifts with a container colour instead
     *   (applied from the scroll target by the app bar).
     * - `toolbarItems`, `toolbarShown`: no bottom toolbar on Android in v1.
     * - `statusBarAnimation`, `autoHideHomeIndicator`: no Android equivalent (status bar changes are not animated
     *   per screen; Android has no home indicator to hide).
     * - `verticalBarBehavior`, `verticalBarCompression`: iOS 27.1's vertical bars (a window that resizes while the app
     *   runs); Android's app bar and tab bar stay horizontal, and the screen reports `verticalBarEdge: 'none'`.
     */
    val UNAVAILABLE: Set<String> =
        setOf(
            "fullScreenGestureEnabled",
            "headerBackButtonMenuEnabled",
            "headerBackTitle",
            "hasHeaderBackTitle",
            "headerBackButtonDisplayMode",
            "headerLargeSubtitle",
            "scrollEdgeEffects",
            "toolbarItems",
            "toolbarShown",
            // (iOS, revision 11) the toolbar hiding on scroll; the tab bar hiding on push.
            "toolbarHidesOnScroll",
            "hidesTabBarWhenPushed",
            // (iOS, revision 13) the native search field; Android keeps the router's drawn row.
            "headerSearchBarOptions",
            "statusBarAnimation",
            "autoHideHomeIndicator",
            // (iOS, revision 7) the bar hiding with UIKit's search-presentation timing while the drawn field is edited.
            "searchActive",
            "verticalBarBehavior",
            "verticalBarCompression",
            // (iOS, revision 10) the drawn search row's height as the screen's additional top safe area.
            "searchRowInset",
        )

    /**
     * Contract screen props the native screen applies outside these options: `safeAreaEdges` and `estimatedWidth`/
     * `estimatedHeight` in the shared C++ shadow node; the app bar's items, title styles and title menu through the view
     * manager straight to the app bar (AppBarData).
     */
    val ELSEWHERE: Set<String> =
        setOf(
            "safeAreaEdges",
            "estimatedWidth",
            "estimatedHeight",
            "headerTitleStyle",
            "headerLargeTitleStyle",
            "headerLeftItems",
            "headerRightItems",
            "headerTitleMenu",
        )
  }
}

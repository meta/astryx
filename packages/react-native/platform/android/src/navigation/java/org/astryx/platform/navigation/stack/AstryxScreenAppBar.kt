// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A stack screen's Material 3 top app bar: an AppBarLayout over the screen's content
// (content extends under it; the screen's safe area includes it), whose parts come from the screen's props (the same
// data iOS's navigation bar reads):
// - Title: the small bar's title (and `headerSubtitle`) with `headerTitleStyle`, tappable when `headerTitleMenu` is set
//   (a popup of the menu; `onMenuSelect` with barItemId ''); `headerLargeTitleEnabled` → a Material 3 medium
//   CollapsingToolbarLayout, `exitUntilCollapsed`, whose collapse follows the screen's scroll target on the UI thread
//   (AstryxScrollTarget; not nested scrolling) — the bar moves up by the scrolled distance up to its range and the
//   toolbar stays pinned — with `headerLargeTitleStyle` for the expanded title. `headerLargeTitleInRow` (StackHeader's
//   `heading={<StackHeaderLargeTitle/>}`) keeps the small bar and draws the title in the row at Material 3's headline
//   size (with `headerLargeTitleStyle`); it does not collapse.
// - Container colour on scroll: the bar lifts (Material's scrolled colour) once content is under it.
// - Navigation icon: the back arrow above the root (`headerBackVisible`), set by the host; a tap goes to the host.
// - Items: `headerRightItems` → the toolbar's menu (icons through NavigationIcons, the theme's masks; `prominent` always
//   shown, others if room, the rest in the overflow menu; badges; `menu` items open a popup); `headerLeftItems` → icon or
//   text buttons after the navigation icon. Presses → `onBarItemPress`, menu rows → `onMenuSelect`; an item's
//   `accessibilityHint` is TalkBack's label for its click action.
// - Header slots (`headerTitle`/`headerLeft`/`headerRight` as React): hosted in the toolbar at their own (fit-content)
//   size; each slot's state reports where the bar shows it (AstryxHeaderSlotView).
// - Appearance: `headerShown`, `headerTransparent` (no container colour; wins over `headerStyle.backgroundColor`),
//   `headerStyle.backgroundColor` (an opaque bar; revision 18's `headerStyle.scrolledBackgroundColor` once content is
//   under it: the small bar lifted, the medium bar collapsed; `scrolledBorderColor` a hairline at its bottom edge then),
//   `headerTintColor` (icons and text buttons), `headerShadowVisible`
//   (false: never lifts).
// Search is the router's (it draws the field under the bar); the screen carries no search option.
// Emulator evidence only.
package org.astryx.platform.navigation.stack

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.os.Build
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import androidx.appcompat.widget.PopupMenu
import androidx.appcompat.widget.Toolbar
import androidx.core.view.MenuItemCompat
import androidx.core.view.ViewCompat
import com.facebook.react.common.assets.ReactFontManager
import com.google.android.material.appbar.AppBarLayout
import com.google.android.material.appbar.AstryxAppBarOffsetBridge
import com.google.android.material.appbar.CollapsingToolbarLayout
import com.google.android.material.appbar.MaterialToolbar
import com.google.android.material.badge.BadgeDrawable
import com.google.android.material.badge.BadgeUtils
import com.google.android.material.badge.ExperimentalBadgeUtils
import com.google.android.material.button.MaterialButton
import com.google.android.material.color.MaterialColors
import com.google.android.material.textview.MaterialTextView
import org.astryx.platform.navigation.NavigationIcon
import org.astryx.platform.navigation.NavigationIcons
import org.astryx.platform.navigation.NavigationTheme

@SuppressLint("ViewConstructor")
internal class AstryxScreenAppBar(private val baseContext: Context, private val owner: AstryxScreenContainer, colorScheme: String = "unspecified") :
    AppBarLayout(NavigationTheme.materialContext(baseContext, colorScheme)) {
  /**
   * The Material context the bar's colours come from now: the one it was built in, then the latest scheme or system mode
   * it was recoloured to ([recolor]). Its views keep the context they were created with (a view's context never changes),
   * so every colour, drawable and popup read after construction comes from here, never from a view's own context.
   */
  private var themeContext: Context = context
  /** The default text colours of a text appearance (a theme attribute) in [themeContext], cached until the next recolour. */
  private val textColorCache = HashMap<Int, ColorStateList?>()
  /** The badges attached to left buttons (recoloured with the bar). */
  private val leftBadges = HashMap<MaterialButton, BadgeDrawable>()
  internal val toolbar = MaterialToolbar(getContext())
  private val titleBlock = LinearLayout(getContext())
  private val titleText = MaterialTextView(getContext())
  private val subtitleText = MaterialTextView(getContext())
  private val leftRow = LinearLayout(getContext())
  private val titleSlotHolder = SlotHolder(getContext())
  private val leftSlotHolder = SlotHolder(getContext())
  private val rightSlotHolder = SlotHolder(getContext())
  private var collapsing: CollapsingToolbarLayout? = null

  private var topInset = 0
  private var backArrow = false
  /** Material's own background (the surface colour, lifting to the scrolled colour), as the current mode makes it. */
  private var surfaceBackground = background

  private var options = ScreenOptions()
  internal var leftItems: List<BarItemData> = emptyList()
    private set
  internal var rightItems: List<BarItemData> = emptyList()
    private set
  private var titleStyle: TitleStyle? = null
  private var largeTitleStyle: TitleStyle? = null
  private var titleMenu = ""
  private val itemIds = HashMap<String, Int>()
  /** The badges attached to toolbar items, by item id (detached before the menu is rebuilt, so none goes stale or doubles). */
  private val toolbarBadges = HashMap<String, BadgeDrawable>()
  /** The open popup (an item's menu or the title menu), dismissed when the bar leaves or hides. */
  private var openPopup: PopupMenu? = null
  private var collapseOffset = 0

  private val dp = resources.displayMetrics.density
  /** Set at the end of construction (buildStructure runs once before it). */
  private var ready = false

  init {
    // Never fitsSystemWindows: the container pads it with the safe area it measured within the host.
    fitsSystemWindows = false
    isLiftOnScroll = true
    titleBlock.orientation = LinearLayout.VERTICAL
    titleBlock.gravity = Gravity.CENTER_VERTICAL
    titleText.setTextAppearance(themeAttr(com.google.android.material.R.attr.textAppearanceTitleLarge))
    titleText.maxLines = 1
    titleText.ellipsize = TextUtils.TruncateAt.END
    subtitleText.setTextAppearance(themeAttr(com.google.android.material.R.attr.textAppearanceBodyMedium))
    subtitleText.maxLines = 1
    subtitleText.ellipsize = TextUtils.TruncateAt.END
    subtitleText.visibility = View.GONE
    titleBlock.addView(titleText)
    titleBlock.addView(subtitleText)
    titleBlock.setOnClickListener { showTitleMenu() }
    leftRow.orientation = LinearLayout.HORIZONTAL
    leftRow.gravity = Gravity.CENTER_VERTICAL
    // The left slot follows the left items (rebuildLeftItems keeps it last).
    leftRow.addView(leftSlotHolder)
    toolbar.addView(leftRow, Toolbar.LayoutParams(Toolbar.LayoutParams.WRAP_CONTENT, Toolbar.LayoutParams.MATCH_PARENT, Gravity.START or Gravity.CENTER_VERTICAL))
    toolbar.addView(titleBlock, Toolbar.LayoutParams(Toolbar.LayoutParams.WRAP_CONTENT, Toolbar.LayoutParams.WRAP_CONTENT, Gravity.START or Gravity.CENTER_VERTICAL))
    toolbar.addView(titleSlotHolder, Toolbar.LayoutParams(Toolbar.LayoutParams.WRAP_CONTENT, Toolbar.LayoutParams.WRAP_CONTENT, Gravity.START or Gravity.CENTER_VERTICAL))
    toolbar.addView(rightSlotHolder, Toolbar.LayoutParams(Toolbar.LayoutParams.WRAP_CONTENT, Toolbar.LayoutParams.WRAP_CONTENT, Gravity.END or Gravity.CENTER_VERTICAL))
    toolbar.setNavigationOnClickListener { owner.screen.host?.backButtonTapped(owner.screen) }
    toolbar.setOnMenuItemClickListener { item -> menuItemTapped(item) }
    buildStructure(large = false)
    ready = true
  }

  // ---- Structure ----------------------------------------------------------------------------------------------------

  private fun themeAttr(attr: Int): Int {
    val value = TypedValue()
    return if (themeContext.theme.resolveAttribute(attr, value, true)) value.resourceId else 0
  }

  private fun themeDimension(attr: Int, fallbackDp: Float): Int {
    val value = TypedValue()
    return if (context.theme.resolveAttribute(attr, value, true) && value.type == TypedValue.TYPE_DIMENSION) {
      TypedValue.complexToDimensionPixelSize(value.data, resources.displayMetrics)
    } else {
      (fallbackDp * dp).toInt()
    }
  }

  private val toolbarHeight: Int
    get() = themeDimension(androidx.appcompat.R.attr.actionBarSize, 64f)

  /** Small bar: the toolbar alone; large: a medium (or large) CollapsingToolbarLayout pinning the toolbar. */
  private fun buildStructure(large: Boolean) {
    (toolbar.parent as? ViewGroup)?.removeView(toolbar)
    collapsing?.let { removeView(it) }
    collapsing = null
    colorFade?.cancel()
    colorFade = null
    scrolledUnder = false
    defaultScrim = null
    defaultStatusBarScrim = null
    defaultScrimCaptured = false
    if (large) {
      // Material 3's medium collapsing bar (the large variant pairs with a large subtitle, unavailable on Android).
      // In the current mode's context (after a recolour, the bar's own context is the first mode's).
      val layout = CollapsingToolbarLayout(themeContext, null, com.google.android.material.R.attr.collapsingToolbarLayoutMediumStyle)
      layout.addView(toolbar, CollapsingToolbarLayout.LayoutParams(LayoutParams.MATCH_PARENT, toolbarHeight).apply { collapseMode = CollapsingToolbarLayout.LayoutParams.COLLAPSE_MODE_PIN })
      addView(layout, 0, LayoutParams(LayoutParams.MATCH_PARENT, themeDimension(com.google.android.material.R.attr.collapsingToolbarLayoutMediumSize, 112f)).apply {
        scrollFlags = LayoutParams.SCROLL_FLAG_SCROLL or LayoutParams.SCROLL_FLAG_EXIT_UNTIL_COLLAPSED
      })
      collapsing = layout
    } else {
      addView(toolbar, 0, LayoutParams(LayoutParams.MATCH_PARENT, toolbarHeight))
    }
    collapseOffset = 0
    translationY = 0f
    // Not during construction: the container is still being built then (it lays this bar out on its first pass anyway).
    if (ready) {
      owner.barCollapsed(0)
      owner.requestLayout()
    }
    applyTitle()
  }

  /** True when the padding changed (the caller measures again). */
  internal fun setTopInset(top: Int): Boolean {
    if (top == topInset) return false
    topInset = top
    setPadding(paddingLeft, top, paddingRight, paddingBottom)
    return true
  }

  // ---- Options ------------------------------------------------------------------------------------------------------

  internal fun apply(next: ScreenOptions) {
    val previous = options
    options = next
    val nextVisibility = if (next.headerShown) View.VISIBLE else View.GONE
    if (visibility != nextVisibility) {
      visibility = nextVisibility
      owner.barVisibilityChanged()
    }
    if (previous.collapsingLargeTitle != next.collapsingLargeTitle || collapsing == null && next.collapsingLargeTitle) buildStructure(next.collapsingLargeTitle)
    applyTitle()
    applyBackground()
    applyTint()
  }

  internal fun setItems(left: List<BarItemData>, right: List<BarItemData>) {
    if (left != leftItems) {
      leftItems = left
      rebuildLeftItems()
    }
    if (right != rightItems) {
      rightItems = right
      rebuildMenu()
    }
  }

  internal fun setTitleStyles(title: TitleStyle?, large: TitleStyle?) {
    titleStyle = title
    largeTitleStyle = large
    applyTitle()
  }

  internal fun setTitleMenu(json: String) {
    titleMenu = json
    applyTitle()
  }

  private fun applyBackground() {
    val color = options.headerBackgroundColor
    // The small bar with content under it (scrolled) takes revision 18's scrolled colour; at rest the rest colour.
    val shown = if (scrolledUnder && collapsing == null) options.headerScrolledBackgroundColor ?: color else color
    colorFade?.cancel()
    colorFade = null
    invalidate()
    when {
      options.headerTransparent -> background = null
      shown != null -> setBackgroundColor(shown)
      background !== surfaceBackground -> background = surfaceBackground
    }
    // The medium bar's collapsed state shows the CollapsingToolbarLayout's content scrim (Material 3: surface-container,
    // a lavender-grey over a theme's page colour on the emulator): it takes the bar's colour too, or none when transparent.
    // The status-bar scrim (drawn only when the layout gets window insets) follows the same three cases.
    collapsing?.let { layout ->
      if (!defaultScrimCaptured) {
        defaultScrim = layout.contentScrim
        defaultStatusBarScrim = layout.statusBarScrim
        defaultScrimCaptured = true
      }
      // The collapsed bar is the scrolled bar: revision 18's scrolled colour when sent, else the rest colour.
      val collapsedColor = options.headerScrolledBackgroundColor ?: color
      when {
        options.headerTransparent -> {
          layout.contentScrim = null
          layout.statusBarScrim = null
        }
        collapsedColor != null -> {
          layout.setContentScrimColor(collapsedColor)
          layout.setStatusBarScrimColor(collapsedColor)
        }
        else -> {
          layout.contentScrim = defaultScrim
          layout.statusBarScrim = defaultStatusBarScrim
        }
      }
    }
    if (options.headerTransparent || !options.headerShadowVisible) isLifted = false
  }

  /** Whether content lies under the bar (the small bar's scrolled colour, revision 18). */
  private var scrolledUnder = false
  private val hairlinePaint = android.graphics.Paint()

  /**
   * Revision 18's `scrolledBorderColor`: a hairline (one device pixel) across the bar's bottom edge while content is under
   * it, over the children (the medium bar's collapsed scrim included); none on a transparent bar.
   */
  override fun dispatchDraw(canvas: android.graphics.Canvas) {
    super.dispatchDraw(canvas)
    val color = options.headerScrolledBorderColor ?: return
    if (!scrolledUnder || options.headerTransparent || visibility != View.VISIBLE) return
    hairlinePaint.color = color
    canvas.drawRect(0f, (height - 1).toFloat(), width.toFloat(), height.toFloat(), hairlinePaint)
  }
  private var colorFade: android.animation.ValueAnimator? = null

  /**
   * The small bar's lift (revision 18): its colour cross-fades between the rest and scrolled colours over Material's lift
   * duration, as M3's own lifted surface does; the medium bar (its scrims) and a transparent bar apply at once.
   */
  private fun fadeBackground() {
    val from = (background as? android.graphics.drawable.ColorDrawable)?.color
    val rest = options.headerBackgroundColor
    val to = if (scrolledUnder) options.headerScrolledBackgroundColor ?: rest else rest
    if (collapsing != null || options.headerTransparent || from == null || to == null || from == to) {
      applyBackground()
      return
    }
    colorFade?.cancel()
    colorFade =
        android.animation.ValueAnimator.ofArgb(from, to).apply {
          duration = LIFT_FADE_MS
          addUpdateListener { setBackgroundColor(it.animatedValue as Int) }
          start()
        }
  }

  /** Material's own scrims of the current collapsing layout (captured once per layout), restored when the colour goes away. */
  private var defaultScrim: android.graphics.drawable.Drawable? = null
  private var defaultStatusBarScrim: android.graphics.drawable.Drawable? = null
  private var defaultScrimCaptured = false

  private fun applyTint() {
    val tint = options.headerTintColor ?: MaterialColors.getColor(themeContext, com.google.android.material.R.attr.colorOnSurfaceVariant, android.graphics.Color.GRAY)
    toolbar.setNavigationIconTint(tint)
    toolbar.overflowIcon?.setTint(tint)
    val menu = toolbar.menu
    for (i in 0 until menu.size()) MenuItemCompat.setIconTintList(menu.getItem(i), ColorStateList.valueOf(tint))
    for (i in 0 until leftRow.childCount) {
      val button = leftRow.getChildAt(i) as? MaterialButton ?: continue
      button.iconTint = ColorStateList.valueOf(tint)
      button.setTextColor(tint)
    }
  }

  private fun typefaceOf(style: TitleStyle?): Typeface? {
    if (style == null || (style.fontFamily == null && style.fontWeight == null)) return null
    val weight = style.fontWeight ?: 400
    val base =
        style.fontFamily?.let { ReactFontManager.getInstance().getTypeface(it, weight, false, context.assets) }
            ?: Typeface.DEFAULT
    return if (Build.VERSION.SDK_INT >= 28) Typeface.create(base, weight, false) else Typeface.create(base, if (weight >= 600) Typeface.BOLD else Typeface.NORMAL)
  }

  private fun applyTitle() {
    val hasTitleSlot = titleSlotHolder.slot != null
    val large = collapsing
    toolbar.title = null
    if (large != null) {
      // The collapsing layout draws the title (expanded under the toolbar, collapsed in it).
      large.isTitleEnabled = !hasTitleSlot
      large.title = options.title
      titleBlock.visibility = View.GONE
      largeTitleStyle?.let { style ->
        typefaceOf(style)?.let { large.setExpandedTitleTypeface(it) }
        style.fontSize?.let { large.setExpandedTitleTextSize(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, it, resources.displayMetrics)) }
        style.color?.let { large.setExpandedTitleColor(it) }
      }
      titleStyle?.let { style ->
        typefaceOf(style)?.let { large.setCollapsedTitleTypeface(it) }
        style.fontSize?.let { large.setCollapsedTitleTextSize(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, it, resources.displayMetrics)) }
        style.color?.let { large.setCollapsedTitleTextColor(it) }
      }
    } else {
      titleBlock.visibility = if (hasTitleSlot) View.GONE else View.VISIBLE
      // The large title in the row (StackHeader's heading): Material 3's headline size in the small bar, start-aligned,
      // with `headerLargeTitleStyle`; it does not collapse. Otherwise the small bar's title size.
      val inRow = options.headerLargeTitleInRow && options.headerLargeTitleEnabled
      val titleAppearance = if (inRow) com.google.android.material.R.attr.textAppearanceHeadlineSmall else com.google.android.material.R.attr.textAppearanceTitleLarge
      titleText.setTextAppearance(themeAttr(titleAppearance))
      // The appearance's colour resolves in the view's own (first) context: the current mode's default, unless the app
      // gave one (below).
      defaultTextColors(titleAppearance)?.let { titleText.setTextColor(it) }
      defaultTextColors(com.google.android.material.R.attr.textAppearanceBodyMedium)?.let { subtitleText.setTextColor(it) }
      titleText.text = options.title
      subtitleText.text = options.headerSubtitle
      subtitleText.visibility = if (options.headerSubtitle.isEmpty()) View.GONE else View.VISIBLE
      (if (inRow) largeTitleStyle else titleStyle)?.let { style ->
        typefaceOf(style)?.let { titleText.typeface = it }
        style.fontSize?.let { titleText.setTextSize(TypedValue.COMPLEX_UNIT_SP, it) }
        style.color?.let { titleText.setTextColor(it) }
      }
    }
    // A title menu makes the small bar's title a button (TalkBack: "<title>, button"); with a large title the collapsing
    // layout draws the title, which takes no menu (documented in the status page).
    val hasMenu = MenuSpec.parse(titleMenu) != null
    titleBlock.isClickable = hasMenu
    titleBlock.isFocusable = hasMenu
    if (hasMenu) {
      val arrow = androidx.appcompat.content.res.AppCompatResources.getDrawable(themeContext, androidx.appcompat.R.drawable.abc_spinner_mtrl_am_alpha)
      titleText.setCompoundDrawablesRelativeWithIntrinsicBounds(null, null, arrow, null)
      ViewCompat.setAccessibilityDelegate(titleBlock, ButtonRoleDelegate)
    } else {
      titleText.setCompoundDrawablesRelative(null, null, null, null)
      ViewCompat.setAccessibilityDelegate(titleBlock, null)
    }
  }

  // ---- Light/dark (recolour in place) -----------------------------------------------------------------------------

  private fun defaultTextColors(appearanceAttr: Int): ColorStateList? =
      textColorCache.getOrPut(appearanceAttr) {
        val probe = android.widget.TextView(themeContext)
        val res = themeAttr(appearanceAttr)
        if (res != 0) probe.setTextAppearance(res)
        probe.textColors
      }

  private fun leftButtonStyle(icon: Boolean): Int =
      if (icon) com.google.android.material.R.attr.materialIconButtonStyle else androidx.appcompat.R.attr.borderlessButtonStyle

  /**
   * The bar takes [scheme]'s colours (in the current system mode for `unspecified`) IN PLACE: the same AppBarLayout,
   * toolbar, title, items, slots and collapsing layout stay attached and laid out, so the bar never leaves the screen; only
   * colours change. Each default is the one a bar built in the new mode starts with (its styles resolved in the new
   * Material context: container and scrolled colours, the collapsing layout's scrims and title colours, text, tint,
   * ripples, badges, popups), then the app's own colours over them as usual. Nothing is measured or laid out again (no
   * size depends on the mode). A bar built again instead (the old way) was missing until the next layout pass: 2–7
   * frames on every switch.
   */
  internal fun recolor(scheme: String) {
    dismissPopup() // drawn in the old mode; the next one opens in the new context
    themeContext = AppBarColors.materialContext(baseContext, scheme)
    textColorCache.clear()
    recolorSurface()
    collapsing?.let { recolorCollapsing(it) }
    // The overflow menu's popup reads the toolbar's popup theme: the new mode's explicitly (the toolbar's own context stays
    // the one it was made in).
    toolbar.popupTheme = AppBarColors.popupTheme(NavigationTheme.isNight(themeContext))
    recolorRipples()
    for (i in 0 until leftRow.childCount) {
      val button = leftRow.getChildAt(i) as? MaterialButton ?: continue
      val style = button.tag as? Int ?: continue
      val probe = MaterialButton(themeContext, null, style)
      button.rippleColor = probe.rippleColor
      button.backgroundTintList = probe.backgroundTintList
      button.strokeColor = probe.strokeColor
    }
    recolorBadges()
    applyTitle()
    applyBackground()
    applyTint()
    invalidate()
    toolbar.invalidate()
  }

  /** Material's container colour and scrolled (lift) colour as the new mode makes them; a lifted bar stays lifted. */
  private fun recolorSurface() {
    val defaults = AppBarColors.appBarDefaults(themeContext)
    // Before the background: Material rebuilds its lift colour animation from the background set after it.
    setLiftOnScrollColor(defaults.liftColor)
    val usesSurface = background === surfaceBackground
    background = defaults.background
    surfaceBackground = background
    if (!usesSurface) return // applyBackground puts the app's colour (or none) back
    val shape = materialShapeBackground ?: return
    val rest = defaults.restColor ?: return
    val lift = defaults.liftColor?.defaultColor ?: return
    if (isLifted && isLiftOnScroll) shape.fillColor = ColorStateList.valueOf(AppBarColors.liftedFill(rest, lift, lifted = true))
  }

  private fun recolorCollapsing(layout: CollapsingToolbarLayout) {
    val defaults = AppBarColors.collapsingDefaults(themeContext, com.google.android.material.R.attr.collapsingToolbarLayoutMediumStyle)
    defaults.expandedTitle?.let { layout.setExpandedTitleTextColor(it) }
    defaults.collapsedTitle?.let { layout.setCollapsedTitleTextColor(it) }
    defaultScrim = defaults.contentScrim
    defaultStatusBarScrim = defaults.statusBarScrim
    defaultScrimCaptured = true
  }

  /** The navigation button's and the action items' press ripples, from the new mode's theme. */
  private fun recolorRipples() {
    for (i in 0 until toolbar.childCount) {
      when (val child = toolbar.getChildAt(i)) {
        is androidx.appcompat.widget.ActionMenuView ->
            for (j in 0 until child.childCount) AppBarColors.themeDrawable(themeContext, androidx.appcompat.R.attr.actionBarItemBackground)?.let { child.getChildAt(j).background = it }
        is android.widget.ImageButton -> AppBarColors.themeDrawable(themeContext, androidx.appcompat.R.attr.controlBackground)?.let { child.background = it }
      }
    }
  }

  /** Material's default badge colours in the new mode (badges take no app colour on the stack's bar items). */
  private fun recolorBadges() {
    val defaults = BadgeDrawable.create(themeContext)
    for (badge in toolbarBadges.values + leftBadges.values) {
      badge.backgroundColor = defaults.backgroundColor
      badge.badgeTextColor = defaults.badgeTextColor
    }
  }

  // ---- Back arrow ---------------------------------------------------------------------------------------------------

  /** The back arrow on screens above the root (`headerBackVisible`), set by the host. */
  internal fun setBackArrow(shown: Boolean) {
    if (shown == backArrow) return
    backArrow = shown
    if (shown) {
      toolbar.setNavigationIcon(androidx.appcompat.R.drawable.abc_ic_ab_back_material)
      toolbar.setNavigationContentDescription(androidx.appcompat.R.string.abc_action_bar_up_description)
      applyTint()
    } else {
      toolbar.navigationIcon = null
    }
  }

  // ---- Items --------------------------------------------------------------------------------------------------------

  private val iconSize: Int
    get() = (24 * dp).toInt()

  private fun iconOf(item: BarItemData) = NavigationIcon(item.iconSf, item.iconGlyph, item.iconImage, item.iconScene).takeIf { !it.isEmpty }

  private fun menuIdOf(item: BarItemData): Int = itemIds.getOrPut(item.id) { View.generateViewId() }

  @androidx.annotation.OptIn(markerClass = [ExperimentalBadgeUtils::class])
  private fun rebuildMenu() {
    val menu = toolbar.menu
    for ((itemId, badge) in toolbarBadges) itemIds[itemId]?.let { BadgeUtils.detachBadgeDrawable(badge, toolbar, it) }
    toolbarBadges.clear()
    menu.clear()
    for ((order, item) in rightItems.withIndex()) {
      if (item.isSpacer) continue
      // The icon is on before the item asks for its slot (ToolbarMenuItems): measured as its title instead, an item with a
      // long label went to the overflow menu.
      val entry =
          ToolbarMenuItems.Entry(
              id = menuIdOf(item),
              order = order,
              title = item.title ?: item.accessibilityLabel ?: "",
              visible = !item.hidden,
              enabled = !item.disabled,
              checked = item.selected,
              showAsAction = if (item.prominent) MenuItem.SHOW_AS_ACTION_ALWAYS else MenuItem.SHOW_AS_ACTION_IF_ROOM,
          )
      val icon = iconOf(item)
      val menuItem = ToolbarMenuItems.add(menu, entry) { onIcon -> if (icon != null) NavigationIcons.load(themeContext, icon, iconSize, onIcon) }
      MenuItemCompat.setContentDescription(menuItem, item.spokenLabel)
    }
    applyTint()
    // Badges and click-action hints need the item views: after the toolbar lays its menu out.
    toolbar.post {
      // New item views take the toolbar's (first) context: their press ripples follow a recolour.
      if (themeContext !== context) recolorRipples()
      for (item in rightItems) {
        if (item.hidden) continue
        if (item.badgeKind != BadgeKind.NONE && toolbar.menu.findItem(menuIdOf(item)) != null) {
          toolbarBadges.remove(item.id)?.let { BadgeUtils.detachBadgeDrawable(it, toolbar, menuIdOf(item)) }
          val badge = badgeFor(item)
          BadgeUtils.attachBadgeDrawable(badge, toolbar, menuIdOf(item))
          toolbarBadges[item.id] = badge
        }
        item.accessibilityHint?.let { hint -> toolbar.findViewById<View>(menuIdOf(item))?.let { setClickHint(it, hint) } }
      }
    }
  }

  private fun badgeFor(item: BarItemData): BadgeDrawable {
    val badge = BadgeDrawable.create(themeContext)
    // Shown as text (numbers too) with empty descriptions: the item's own label already carries the badge's spoken text
    // (BarItemData.spokenLabel), so TalkBack reads it once, in the app's words — not Material's own "N new notifications".
    if (item.badgeKind == BadgeKind.TEXT) badge.setText(item.badge)
    badge.setContentDescriptionForText("")
    badge.setContentDescriptionNumberless("")
    return badge
  }

  private fun menuItemTapped(menuItem: MenuItem): Boolean {
    val item = rightItems.firstOrNull { itemIds[it.id] == menuItem.itemId } ?: return false
    if (item.kind == "menu") {
      val anchor = toolbar.findViewById<View>(menuItem.itemId) ?: toolbar
      showMenu(anchor, item.id, item.menu)
    } else {
      owner.screen.emitBarItemPress(item.id)
    }
    return true
  }

  @androidx.annotation.OptIn(markerClass = [ExperimentalBadgeUtils::class])
  private fun rebuildLeftItems() {
    leftRow.removeAllViews()
    leftBadges.clear()
    for (item in leftItems) {
      if (item.isSpacer || item.hidden) continue
      val icon = iconOf(item)
      val style = leftButtonStyle(icon != null)
      val button =
          MaterialButton(themeContext, null, style).apply {
            tag = style
            text = if (icon == null) item.title ?: "" else null
            isEnabled = !item.disabled
            isSelected = item.selected
            contentDescription = item.spokenLabel
            setOnClickListener { if (item.kind == "menu") showMenu(this, item.id, item.menu) else owner.screen.emitBarItemPress(item.id) }
          }
      item.accessibilityHint?.let { setClickHint(button, it) }
      icon?.let { NavigationIcons.load(themeContext, it, iconSize) { drawable -> button.icon = drawable } }
      leftRow.addView(button, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT))
      if (item.badgeKind != BadgeKind.NONE) {
        val badge = badgeFor(item)
        leftBadges[button] = badge
        button.post { if (leftBadges[button] === badge) BadgeUtils.attachBadgeDrawable(badge, button) }
      }
    }
    (leftSlotHolder.parent as? ViewGroup)?.removeView(leftSlotHolder)
    leftRow.addView(leftSlotHolder)
    applyTint()
  }

  // ---- Menus --------------------------------------------------------------------------------------------------------

  private fun showTitleMenu() {
    if (MenuSpec.parse(titleMenu) == null) return
    showMenu(titleBlock, "", titleMenu)
  }

  /** A popup of an `AstryxMenuSpec` at [anchor]; a row → `onMenuSelect {barItemId, menuItemId}`. */
  private fun showMenu(anchor: View, barItemId: String, json: String) {
    val spec = MenuSpec.parse(json) ?: return
    val popup = PopupMenu(themeContext, anchor)
    val rows = HashMap<Int, String>()
    fun addRows(menu: Menu, nodes: List<MenuNode>, group: Int) {
      for (node in nodes) {
        when {
          node.isGroup && node.inline -> addRows(menu, node.children, View.generateViewId())
          node.isGroup -> addRows(menu.addSubMenu(group, Menu.NONE, Menu.NONE, node.title), node.children, Menu.NONE)
          else -> {
            val id = View.generateViewId()
            rows[id] = node.id
            val row = menu.add(group, id, Menu.NONE, if (node.subtitle.isNullOrEmpty()) node.title else "${node.title} — ${node.subtitle}")
            row.isEnabled = !node.disabled
            if (node.checked) {
              row.isCheckable = true
              row.isChecked = true
            }
            if (node.destructive) {
              val error = MaterialColors.getColor(themeContext, androidx.appcompat.R.attr.colorError, android.graphics.Color.RED)
              row.title = android.text.SpannableString(row.title).apply { setSpan(android.text.style.ForegroundColorSpan(error), 0, length, 0) }
            }
          }
        }
      }
    }
    addRows(popup.menu, spec.items, Menu.NONE)
    popup.setOnMenuItemClickListener { row ->
      val menuItemId = rows[row.itemId] ?: return@setOnMenuItemClickListener false
      // Never for a screen that left meanwhile.
      if (isAttachedToWindow && isShown) owner.screen.emitMenuSelect(barItemId, menuItemId)
      true
    }
    popup.setOnDismissListener { if (openPopup === popup) openPopup = null }
    dismissPopup()
    openPopup = popup
    popup.show()
  }

  /** Closes the open popup, if any (the screen left, hid, or another menu opens). */
  internal fun dismissPopup() {
    val popup = openPopup ?: return
    openPopup = null
    popup.dismiss()
  }

  override fun onDetachedFromWindow() {
    dismissPopup()
    super.onDetachedFromWindow()
  }

  override fun onVisibilityAggregated(isVisible: Boolean) {
    super.onVisibilityAggregated(isVisible)
    if (!isVisible) dismissPopup()
  }

  // ---- Header slots -------------------------------------------------------------------------------------------------

  internal fun hostSlot(slot: AstryxHeaderSlotView) {
    slot.hostedBy = this
    holderFor(slot.slotName).host(slot)
    applyTitle()
    post { reportSlotPositions() }
  }

  internal fun unhostSlot(slot: AstryxHeaderSlotView) {
    for (holder in listOf(titleSlotHolder, leftSlotHolder, rightSlotHolder)) if (holder.slot === slot) holder.host(null)
    if (slot.hostedBy === this) slot.hostedBy = null
    applyTitle()
  }

  internal fun slotKindChanged(slot: AstryxHeaderSlotView) {
    unhostSlot(slot)
    hostSlot(slot)
  }

  private fun holderFor(kind: String): SlotHolder =
      when (kind) {
        "left" -> leftSlotHolder
        "right" -> rightSlotHolder
        else -> titleSlotHolder
      }

  // ---- Scroll: collapse and lift ------------------------------------------------------------------------------------

  /** The collapsing range (px): the large title's (expanded − toolbar), 0 for the small bar. */
  internal val collapseRange: Int
    get() = collapsing?.let { (it.layoutParams?.height ?: 0) - toolbarHeight }?.coerceAtLeast(0) ?: 0

  /** The screen's scroll target moved: collapse the large title by as much, and lift once content is under the bar. */
  internal fun scrolled(scrollY: Int) {
    val range = collapseRange
    val offset = CollapsePlan.offset(scrollY, range)
    if (offset != collapseOffset) {
      collapseOffset = offset
      translationY = -offset.toFloat()
      owner.barCollapsed(offset)
      if (!AstryxAppBarOffsetBridge.dispatchOffset(this, -offset) && AstryxAppBarOffsetBridge.claimFailureLog()) {
        android.util.Log.w("AstryxStackHost", "large title scaling unavailable with this Material version; the app bar still collapses", AstryxAppBarOffsetBridge.failure())
      }
      reportSlotPositions()
    }
    val under = CollapsePlan.lifted(scrollY, range)
    if (under != scrolledUnder) {
      scrolledUnder = under
      if (options.headerScrolledBackgroundColor != null) fadeBackground()
      if (options.headerScrolledBorderColor != null) invalidate()
    }
    val lift = under && options.headerShadowVisible && !options.headerTransparent
    if (isLifted != lift) isLifted = lift
  }


  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    super.onLayout(changed, l, t, r, b)
    reportSlotPositions()
  }

  private val slotLocation = IntArray(2)
  private val screenLocation = IntArray(2)

  /**
   * Each hosted slot's place in the bar relative to the screen view, where the router lays the slot out (its origin):
   * the slot's state, so its descendants measure and take presses where the bar shows them.
   */
  internal fun reportSlotPositions() {
    if (!isAttachedToWindow) return
    owner.screen.getLocationInWindow(screenLocation)
    for (holder in listOf(titleSlotHolder, leftSlotHolder, rightSlotHolder)) {
      val slot = holder.slot ?: continue
      // The holder's origin in the screen's coordinates (the slot lays out at its frame inside the holder, as inside the screen).
      holder.getLocationInWindow(slotLocation)
      slot.reportContentOffset((slotLocation[0] - screenLocation[0]).toFloat(), (slotLocation[1] - screenLocation[1]).toFloat())
    }
  }

  /** TalkBack's label for the click action ("double-tap to <hint>"), the Android counterpart of an accessibility hint. */
  private fun setClickHint(view: View, hint: String) {
    ViewCompat.replaceAccessibilityAction(view, androidx.core.view.accessibility.AccessibilityNodeInfoCompat.AccessibilityActionCompat.ACTION_CLICK, hint, null)
  }

  private object ButtonRoleDelegate : androidx.core.view.AccessibilityDelegateCompat() {
    override fun onInitializeAccessibilityNodeInfo(host: View, info: androidx.core.view.accessibility.AccessibilityNodeInfoCompat) {
      super.onInitializeAccessibilityNodeInfo(host, info)
      info.className = android.widget.Button::class.java.name
    }
  }

  private companion object {
    /** Material 3's lift colour change (AppBarLayout's lift-on-scroll animation duration). */
    const val LIFT_FADE_MS = 150L
  }
}

/**
 * A header slot's place in the toolbar: as large as the slot's React content (fit-content, laid out by Fabric at the
 * slot's own frame); it never lays the slot out itself.
 */
internal class SlotHolder(context: Context) : FrameLayout(context) {
  var slot: AstryxHeaderSlotView? = null
    private set

  fun host(next: AstryxHeaderSlotView?) {
    if (slot === next) return
    slot?.let { if (it.parent === this) removeView(it) }
    slot = next
    if (next != null) {
      (next.parent as? ViewGroup)?.removeView(next)
      addView(next)
    }
    visibility = if (next == null) View.GONE else View.VISIBLE
    requestLayout()
  }

  init {
    visibility = View.GONE
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val content = slot
    setMeasuredDimension(content?.width ?: 0, content?.height ?: 0)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The native TextInput box for the library's presentation seam on Android: a Material 3
// outlined TextInputLayout holding a TextInputEditText (Material Components 1.14). The library keeps Astryx's label
// above it and the description and status message below, so the layout's own floating hint is off.
//
// - Text: the EditText's hint is the placeholder; controlled `text` applied only when `mostRecentEventCount` has caught
//   up with the changes this field sent (React Native's TextInput scheme). Each edit sends onTextChange.
// - Keyboard: input type from `keyboard`, `secure` (password, with Material's password-visibility end icon),
//   `capitalize`, `autoCorrect`; IME action from `returnKey`; autofill hints from `contentType`.
// - End icon: password toggle when secure, else Material's clear-text icon when `clearButton`, else a spinner while
//   loading (Material's indeterminate circular drawable). No start icon (the theme's masks are not reachable natively).
// - States: `editable` false keeps the field focusable but read-only; `enabled` false disables it (Material's disabled
//   look). `status` paints the outline in `statusTint` in every state; `tint` (the accent) is the focused outline and
//   cursor otherwise. `dark` picks the light or dark surface colours.
// - Sizes: sm 40dp, md 48dp, lg 56dp boxes (Material's dense and standard heights); the measured height goes out through
//   onIntrinsicSize.
// - Focus: onFocusChange; the IME action sends onReturn and clears focus; commands focus/blur (TextInput's handle).
// - Accessibility: the EditText is the element; `axLabel` is its hint text for TalkBack and `axHint` its tooltip text.
package org.astryx.platform.controls

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.TypedValue
import android.view.ContextThemeWrapper
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import androidx.core.graphics.ColorUtils
import androidx.core.view.AccessibilityDelegateCompat
import androidx.core.view.ViewCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.events.Event
import com.facebook.react.viewmanagers.AstryxNativeTextFieldManagerDelegate
import com.facebook.react.viewmanagers.AstryxNativeTextFieldManagerInterface
import com.google.android.material.progressindicator.CircularProgressIndicatorSpec
import com.google.android.material.progressindicator.IndeterminateDrawable
import com.google.android.material.textfield.TextInputEditText
import com.google.android.material.textfield.TextInputLayout
import org.astryx.platform.seam.AstryxNativeTextFieldEvents
import org.astryx.platform.seam.AstryxNativeTextFieldHost
import org.astryx.platform.seam.AstryxNativeTextFieldSeamAppearance
import org.astryx.platform.seam.AstryxNativeTextFieldSeamCapitalize
import org.astryx.platform.seam.AstryxNativeTextFieldSeamContentType
import org.astryx.platform.seam.AstryxNativeTextFieldSeamFieldStyle
import org.astryx.platform.seam.AstryxNativeTextFieldSeamKeyboard
import org.astryx.platform.seam.AstryxNativeTextFieldSeamReturnKey
import org.astryx.platform.seam.AstryxNativeTextFieldSeamSize
import org.astryx.platform.seam.AstryxNativeTextFieldSeamSpellCheck
import org.astryx.platform.seam.AstryxNativeTextFieldSeamStatus
import org.astryx.platform.seam.AstryxSeamColor

private fun themed(context: Context): Context = ContextThemeWrapper(context, com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)

/** Public: the view `AstryxNativeTextFieldManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
public class AstryxNativeTextFieldView(private val reactContext: ThemedReactContext) : TextInputLayout(themed(reactContext)) {
  internal val input = TextInputEditText(context)
  internal var text: String = ""
  internal var mostRecentEventCount = 0
  internal var placeholder: String? = null
  internal var size = "md"
  internal var secure = false
  internal var keyboard = "default"
  internal var contentType = "none"
  internal var returnKey = "default"
  internal var capitalize = "sentences"
  internal var autoCorrect = true
  internal var clearButton = false
  internal var loading = false
  internal var editable = true
  internal var enabledProp = true
  internal var status = "none"
  internal var autoFocus = false
  internal var tint: Int = Color.rgb(0x0A, 0x66, 0xFF)
  internal var statusTint: Int? = null
  internal var dark = false
  /** `search`: Material's filled search box (full-round filled box, no stroke, the magnifier at the start). */
  internal var search = false
  // The legacy props and `appearance` (which wins when it carries a mode); resolved into `tint`/`dark` per transaction.
  internal var legacyTint: Int = Color.rgb(0x0A, 0x66, 0xFF)
  internal var legacyDark = false
  internal var appearance: NativeAppearance? = null

  internal fun resolveAppearance() {
    tint = appearance?.accent ?: legacyTint
    dark = appearance?.dark ?: legacyDark
  }
  internal var axLabel: String? = null
  internal var axHint: String? = null
  private var eventCount = 0
  private var applyingText = false
  private var autoFocusSeen = false
  private var reportedHeight = -1f
  private var relayout: Runnable? = null
  // The outlined box's stroke widths (Material's defaults), restored when the field leaves the search style.
  private var outlineStrokeWidth = 0
  private var outlineStrokeWidthFocused = 0

  init {
    relayout = Runnable {
      measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
      layout(left, top, right, bottom)
    }
    boxBackgroundMode = BOX_BACKGROUND_OUTLINE
    outlineStrokeWidth = boxStrokeWidth
    outlineStrokeWidthFocused = boxStrokeWidthFocused
    isHintEnabled = false
    // Single line once, here: setSingleLine() swaps in its own transformation method, so calling it on every prop update
    // (after the password input type) replaced the password mask and a secure field showed its text in the clear. The
    // input types set in apply() keep the field single-line (no multi-line flag) and keep the mask.
    input.isSingleLine = true
    addView(input, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    input.addTextChangedListener(
        object : TextWatcher {
          override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit

          override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit

          override fun afterTextChanged(s: Editable?) {
            if (applyingText) return
            eventCount += 1
            host.eventSink?.onTextChange(s?.toString() ?: "", eventCount)
          }
        })
    input.setOnFocusChangeListener { _, focused ->
      host.eventSink?.onFocusChange(focused)
    }
    input.setOnEditorActionListener { _, _, _ ->
      host.eventSink?.onReturn(input.text?.toString() ?: "")
      blurField()
      true
    }
    // After TextInputLayout installed its own delegate: the label and hint come from the library (the layout's hint is
    // off, so its delegate would announce nothing).
    ViewCompat.setAccessibilityDelegate(
        input,
        object : AccessibilityDelegateCompat() {
          override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfoCompat) {
            super.onInitializeAccessibilityNodeInfo(host, info)
            axLabel?.let { info.hintText = it }
            axHint?.let { info.tooltipText = it }
            if (status == "error") info.isContentInvalid = true
          }
        })
  }

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that writes this field's state, and
   * `didUpdateProps` applies it once per update; the commands focus and blur the field. React Native's manager and any
   * other engine write through it; the field sends its events to `eventSink`.
   */
  internal val host: AstryxNativeTextFieldHost =
      object : AstryxNativeTextFieldHost {
        private val v get() = this@AstryxNativeTextFieldView

        override var textProp: String?
          get() = v.text
          set(value) {
            v.text = value ?: ""
          }

        override var mostRecentEventCount: Int
          get() = v.mostRecentEventCount
          set(value) {
            v.mostRecentEventCount = value
          }

        override var placeholder: String?
          get() = v.placeholder
          set(value) {
            v.placeholder = value
          }

        override var size: AstryxNativeTextFieldSeamSize
          get() = AstryxNativeTextFieldSeamSize.fromWire(v.size)
          set(value) {
            v.size = value.wire
          }

        override var secure: Boolean
          get() = v.secure
          set(value) {
            v.secure = value
          }

        override var keyboard: AstryxNativeTextFieldSeamKeyboard
          get() = AstryxNativeTextFieldSeamKeyboard.fromWire(v.keyboard)
          set(value) {
            v.keyboard = value.wire
          }

        override var contentType: AstryxNativeTextFieldSeamContentType
          get() = AstryxNativeTextFieldSeamContentType.fromWire(v.contentType)
          set(value) {
            v.contentType = value.wire
          }

        override var returnKey: AstryxNativeTextFieldSeamReturnKey
          get() = AstryxNativeTextFieldSeamReturnKey.fromWire(v.returnKey)
          set(value) {
            v.returnKey = value.wire
          }

        override var capitalize: AstryxNativeTextFieldSeamCapitalize
          get() = AstryxNativeTextFieldSeamCapitalize.fromWire(v.capitalize)
          set(value) {
            v.capitalize = value.wire
          }

        override var autoCorrect: Boolean
          get() = v.autoCorrect
          set(value) {
            v.autoCorrect = value
          }

        // Android's spell checker follows the suggestions flag (autoCorrect).
        override var spellCheck: AstryxNativeTextFieldSeamSpellCheck = AstryxNativeTextFieldSeamSpellCheck.DEFAULT

        override var clearButton: Boolean
          get() = v.clearButton
          set(value) {
            v.clearButton = value
          }

        // No start icon on Android (README gap).
        override var startSystemImage: String? = null

        override var loading: Boolean
          get() = v.loading
          set(value) {
            v.loading = value
          }

        override var editable: Boolean
          get() = v.editable
          set(value) {
            v.editable = value
          }

        override var enabledProp: Boolean
          get() = v.enabledProp
          set(value) {
            v.enabledProp = value
          }

        override var status: AstryxNativeTextFieldSeamStatus
          get() = AstryxNativeTextFieldSeamStatus.fromWire(v.status)
          set(value) {
            v.status = value.wire
          }

        override var autoFocus: Boolean
          get() = v.autoFocus
          set(value) {
            v.autoFocus = value
          }

        override var appearance: AstryxNativeTextFieldSeamAppearance? = null
          set(value) {
            field = value
            v.appearance = value?.let { NativeAppearance.from(it.colorScheme, it.themeName, it.accent, it.radius) }
          }

        override var tint: Int?
          get() = AstryxSeamColor.fromArgb(v.legacyTint)
          set(value) {
            if (value != null) v.legacyTint = AstryxSeamColor.toArgb(value)
          }

        override var statusTint: Int?
          get() = v.statusTint?.let { AstryxSeamColor.fromArgb(it) }
          set(value) {
            v.statusTint = value?.let { AstryxSeamColor.toArgb(it) }
          }

        // The filled box is an iOS form (a theme's filled field boxes, iOS Default, which Android never offers): Android
        // keeps Material's outlined field, so these are accepted and ignored.
        override var fieldStyle: AstryxNativeTextFieldSeamFieldStyle = AstryxNativeTextFieldSeamFieldStyle.BORDERED

        // `search`: Material's filled search box (the named feature `search-field`).
        override var search: Boolean
          get() = v.search
          set(value) {
            v.search = value
          }
        override var fill: Int? = null
        override var cornerRadius: Double = 0.0
        override var insetX: Double = 0.0

        override var dark: Boolean
          get() = v.legacyDark
          set(value) {
            v.legacyDark = value
          }

        override var axLabel: String?
          get() = v.axLabel
          set(value) {
            v.axLabel = value
          }

        override var axHint: String?
          get() = v.axHint
          set(value) {
            v.axHint = value
          }

        // The EditText is the element inside the host: `accessible: false` hides it from TalkBack.
        override var axAccessible: Boolean = true
          set(value) {
            field = value
            input.importantForAccessibility = if (value) View.IMPORTANT_FOR_ACCESSIBILITY_AUTO else View.IMPORTANT_FOR_ACCESSIBILITY_NO
          }

        // Selected is meaningless on a text field for TalkBack, and Android has no per-view language: accepted, ignored.
        override var axSelected: Boolean = false
        override var axLanguage: String? = null

        override var eventSink: AstryxNativeTextFieldEvents? = null

        override fun focus() = v.focusField()

        override fun blur() = v.blurField()

        override fun didUpdateProps() {
          v.resolveAppearance()
          v.apply()
        }
      }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxNativeTextFieldEvents {
    override fun onTextChange(text: String, eventCount: Int) = dispatch(TextChangeEvent(reactContext.surfaceId, id, text, eventCount))

    override fun onFocusChange(focused: Boolean) = dispatch(FocusChangeEvent(reactContext.surfaceId, id, focused))

    override fun onReturn(text: String) = dispatch(ReturnEvent(reactContext.surfaceId, id, text))

    override fun onIntrinsicSize(width: Double, height: Double) = dispatch(SizeEvent(reactContext.surfaceId, id, width, height))
  }

  private fun dp(value: Float): Int = PixelUtil.toPixelFromDIP(value).toInt()

  internal fun apply() {
    if (mostRecentEventCount >= eventCount && input.text?.toString() != text) {
      applyingText = true
      val selection = input.selectionEnd.coerceAtMost(text.length)
      input.setText(text)
      if (selection >= 0) input.setSelection(selection.coerceAtMost(text.length))
      applyingText = false
    }
    input.hint = placeholder
    var inputType =
        when (keyboard) {
          "email" -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
          "numeric" -> InputType.TYPE_CLASS_NUMBER
          "decimal" -> InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
          "phone" -> InputType.TYPE_CLASS_PHONE
          "url" -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
          else -> InputType.TYPE_CLASS_TEXT
        }
    if (inputType and InputType.TYPE_MASK_CLASS == InputType.TYPE_CLASS_TEXT) {
      if (secure) inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
      inputType =
          inputType or
              when (capitalize) {
                "characters" -> InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS
                "words" -> InputType.TYPE_TEXT_FLAG_CAP_WORDS
                "sentences" -> InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
                else -> 0
              }
      inputType = inputType or if (autoCorrect) InputType.TYPE_TEXT_FLAG_AUTO_CORRECT else InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
    }
    if (input.inputType != inputType || (editable && input.keyListener == null)) input.inputType = inputType
    input.imeOptions =
        when (returnKey) {
          "done" -> EditorInfo.IME_ACTION_DONE
          "go" -> EditorInfo.IME_ACTION_GO
          "next" -> EditorInfo.IME_ACTION_NEXT
          "previous" -> EditorInfo.IME_ACTION_PREVIOUS
          "search" -> EditorInfo.IME_ACTION_SEARCH
          "send" -> EditorInfo.IME_ACTION_SEND
          else -> EditorInfo.IME_ACTION_DONE
        }
    when (contentType) {
      "password" -> input.setAutofillHints(View.AUTOFILL_HINT_PASSWORD)
      "emailAddress" -> input.setAutofillHints(View.AUTOFILL_HINT_EMAIL_ADDRESS)
      else -> input.importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_AUTO
    }

    when {
      secure -> endIconMode = END_ICON_PASSWORD_TOGGLE
      clearButton && editable && enabledProp -> endIconMode = END_ICON_CLEAR_TEXT
      loading -> {
        endIconMode = END_ICON_CUSTOM
        val spec = CircularProgressIndicatorSpec(context, null).apply {
          indicatorSize = dp(18f)
          trackThickness = dp(2f)
          indicatorInset = 0
          indicatorColors = intArrayOf(tint)
        }
        endIconDrawable = IndeterminateDrawable.createCircularDrawable(context, spec)
      }
      else -> endIconMode = END_ICON_NONE
    }

    isEnabled = enabledProp
    input.isEnabled = enabledProp
    input.isFocusable = enabledProp
    input.isFocusableInTouchMode = enabledProp
    input.showSoftInputOnFocus = editable
    // Read-only: no key listener (the input type set above restores one when the field is editable again).
    if (!editable) input.keyListener = null

    val surface = if (dark) Color.rgb(0x1C, 0x1B, 0x1F) else Color.WHITE
    val onSurface = if (dark) Color.rgb(0xE6, 0xE1, 0xE5) else Color.rgb(0x1C, 0x1B, 0x1F)
    val outline = statusTint.takeIf { status != "none" } ?: ColorUtils.blendARGB(surface, onSurface, 0.45f)
    val focused = statusTint.takeIf { status != "none" } ?: tint
    val disabledOutline = ColorUtils.setAlphaComponent(onSurface, 31)
    setBoxStrokeColorStateList(
        ColorStateList(
            arrayOf(intArrayOf(-android.R.attr.state_enabled), intArrayOf(android.R.attr.state_focused), intArrayOf()),
            intArrayOf(disabledOutline, focused, outline)))
    if (search) {
      // Material 3's search bar: a full-round filled box in surface-container-high, no stroke but a status one, the
      // magnifier at the start in on-surface-variant (the clear-text icon is the end icon above).
      val variant = if (dark) Color.rgb(0xCA, 0xC4, 0xD0) else Color.rgb(0x49, 0x45, 0x4F)
      if (boxBackgroundMode != BOX_BACKGROUND_FILLED) boxBackgroundMode = BOX_BACKGROUND_FILLED
      boxBackgroundColor = if (dark) Color.rgb(0x2B, 0x29, 0x30) else Color.rgb(0xEC, 0xE6, 0xF0)
      val radius = dp(28f).toFloat()
      setBoxCornerRadii(radius, radius, radius, radius)
      val stroke = if (status != "none" && statusTint != null) dp(1f) else 0
      boxStrokeWidth = stroke
      boxStrokeWidthFocused = stroke
      if (startIconDrawable == null) setStartIconDrawable(androidx.appcompat.R.drawable.abc_ic_search_api_material)
      setStartIconTintList(ColorStateList.valueOf(variant))
    } else {
      if (boxBackgroundMode != BOX_BACKGROUND_OUTLINE) boxBackgroundMode = BOX_BACKGROUND_OUTLINE
      boxStrokeWidth = outlineStrokeWidth
      boxStrokeWidthFocused = outlineStrokeWidthFocused
      if (startIconDrawable != null) startIconDrawable = null
      boxBackgroundColor = Color.TRANSPARENT
    }
    input.setTextColor(ColorStateList(arrayOf(intArrayOf(-android.R.attr.state_enabled), intArrayOf()), intArrayOf(ColorUtils.setAlphaComponent(onSurface, 97), onSurface)))
    input.setHintTextColor(ColorUtils.blendARGB(surface, onSurface, 0.55f))
    if (android.os.Build.VERSION.SDK_INT >= 29) input.textCursorDrawable?.setTint(focused)
    setEndIconTintList(ColorStateList.valueOf(ColorUtils.blendARGB(surface, onSurface, 0.7f)))

    val (height, textSp) =
        when (size) {
          "sm" -> 40f to 14f
          "lg" -> 56f to 18f
          else -> 48f to 16f
        }
    input.setTextSize(TypedValue.COMPLEX_UNIT_SP, textSp)
    // The search box is Material's 56 dp search bar at every size.
    input.minHeight = dp(if (search) 56f else height)
    input.setPaddingRelative(dp(if (search) 4f else 14f), 0, dp(14f), 0)

    if (autoFocus && !autoFocusSeen) post { focusField() }
    autoFocusSeen = autoFocus
    reportIntrinsicSize()
  }

  internal fun focusField() {
    if (!input.requestFocus()) return
    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
    // Flag 0: an explicit request (`focus()` from JavaScript); SHOW_IMPLICIT is deprecated from API 33 and could leave the
    // keyboard hidden.
    if (editable) imm?.showSoftInput(input, 0)
  }

  internal fun blurField() {
    input.clearFocus()
    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
    imm?.hideSoftInputFromWindow(input.windowToken, 0)
  }

  private fun reportIntrinsicSize() {
    val unspecified = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
    measure(unspecified, unspecified)
    val heightDp = PixelUtil.toDIPFromPixel(measuredHeight.toFloat())
    if (heightDp == reportedHeight) return
    reportedHeight = heightDp
    host.eventSink?.onIntrinsicSize(PixelUtil.toDIPFromPixel(measuredWidth.toFloat()).toDouble(), heightDp.toDouble())
  }

  // Events carry the surface id of the ThemedReactContext the manager created this view with. The view's own context is a
  // Material ContextThemeWrapper, so UIManagerHelper.getSurfaceId(view) finds no surface and logs a soft exception
  // ("does not have SurfaceId") on every event, the first intrinsic size report on mount included.
  private fun dispatch(event: Event<*>) {
    UIManagerHelper.getEventDispatcher(reactContext)?.dispatchEvent(event)
  }

  // Fabric owns this view's frame; a content change still needs the layout and its EditText laid out again inside it.
  override fun requestLayout() {
    super.requestLayout()
    relayout?.let { post(it) }
  }

  private class TextChangeEvent(surfaceId: Int, viewId: Int, private val text: String, private val count: Int) : Event<TextChangeEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topTextChange"
    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putString("text", text)
          putInt("eventCount", count)
        }
  }

  private class FocusChangeEvent(surfaceId: Int, viewId: Int, private val focused: Boolean) : Event<FocusChangeEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topFocusChange"
    override fun getEventData(): WritableMap = Arguments.createMap().apply { putBoolean("focused", focused) }
  }

  private class ReturnEvent(surfaceId: Int, viewId: Int, private val text: String) : Event<ReturnEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topReturn"
    override fun getEventData(): WritableMap = Arguments.createMap().apply { putString("text", text) }
  }

  private class SizeEvent(surfaceId: Int, viewId: Int, private val width: Double, private val height: Double) : Event<SizeEvent>(surfaceId, viewId) {
    override fun getEventName(): String = "topIntrinsicSize"
    override fun getEventData(): WritableMap =
        Arguments.createMap().apply {
          putDouble("width", width)
          putDouble("height", height)
        }
  }
}

/** Public: the view manager of the native component `AstryxNativeTextField`, created by name through the package; its contract is the component spec. */
@ReactModule(name = AstryxNativeTextFieldManager.NAME)
public class AstryxNativeTextFieldManager : SimpleViewManager<AstryxNativeTextFieldView>(), AstryxNativeTextFieldManagerInterface<AstryxNativeTextFieldView> {
  private val delegate: ViewManagerDelegate<AstryxNativeTextFieldView> = AstryxNativeTextFieldManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<AstryxNativeTextFieldView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(reactContext: ThemedReactContext): AstryxNativeTextFieldView =
      AstryxNativeTextFieldView(reactContext).also { it.host.eventSink = it.ReactEvents() }

  // React Native sends the changed props through the setters below; each writes its seam member, and the update ends with
  // the seam's didUpdateProps (the field applies its state there).
  override fun onAfterUpdateTransaction(view: AstryxNativeTextFieldView) {
    super.onAfterUpdateTransaction(view)
    view.host.didUpdateProps()
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      mutableMapOf(
          "topTextChange" to mapOf("registrationName" to "onTextChange"),
          "topFocusChange" to mapOf("registrationName" to "onFocusChange"),
          "topReturn" to mapOf("registrationName" to "onReturn"),
          "topIntrinsicSize" to mapOf("registrationName" to "onIntrinsicSize"),
      )

  override fun focus(view: AstryxNativeTextFieldView): Unit = view.host.focus()

  override fun blur(view: AstryxNativeTextFieldView): Unit = view.host.blur()

  override fun setText(view: AstryxNativeTextFieldView, value: String?) {
    view.host.textProp = value
  }

  override fun setMostRecentEventCount(view: AstryxNativeTextFieldView, value: Int) {
    view.host.mostRecentEventCount = value
  }

  override fun setPlaceholder(view: AstryxNativeTextFieldView, value: String?) {
    view.host.placeholder = value
  }

  override fun setSize(view: AstryxNativeTextFieldView, value: String?) {
    view.host.size = AstryxNativeTextFieldSeamSize.fromWire(value ?: "md")
  }

  override fun setSecure(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.secure = value
  }

  override fun setKeyboard(view: AstryxNativeTextFieldView, value: String?) {
    view.host.keyboard = AstryxNativeTextFieldSeamKeyboard.fromWire(value ?: "default")
  }

  override fun setContentType(view: AstryxNativeTextFieldView, value: String?) {
    view.host.contentType = AstryxNativeTextFieldSeamContentType.fromWire(value ?: "none")
  }

  override fun setReturnKey(view: AstryxNativeTextFieldView, value: String?) {
    view.host.returnKey = AstryxNativeTextFieldSeamReturnKey.fromWire(value ?: "default")
  }

  override fun setCapitalize(view: AstryxNativeTextFieldView, value: String?) {
    view.host.capitalize = AstryxNativeTextFieldSeamCapitalize.fromWire(value ?: "sentences")
  }

  override fun setAutoCorrect(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.autoCorrect = value
  }

  override fun setSpellCheck(view: AstryxNativeTextFieldView, value: String?) {
    view.host.spellCheck = AstryxNativeTextFieldSeamSpellCheck.fromWire(value ?: "default")
  }

  override fun setClearButton(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.clearButton = value
  }

  override fun setStartSystemImage(view: AstryxNativeTextFieldView, value: String?) {
    view.host.startSystemImage = value
  }

  override fun setLoading(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.loading = value
  }

  override fun setEditable(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.editable = value
  }

  override fun setEnabled(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.enabledProp = value
  }

  override fun setStatus(view: AstryxNativeTextFieldView, value: String?) {
    view.host.status = AstryxNativeTextFieldSeamStatus.fromWire(value ?: "none")
  }

  override fun setAutoFocus(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.autoFocus = value
  }

  // Colours keep their resolved Android colour path (a PlatformColor or resource resolves here); the seam's 0xRRGGBBAA
  // members write the same fields for an engine that sends bits.
  override fun setTint(view: AstryxNativeTextFieldView, value: Int?) {
    if (value != null) view.legacyTint = value
  }

  override fun setStatusTint(view: AstryxNativeTextFieldView, value: Int?) {
    view.statusTint = value
  }

  override fun setFieldStyle(view: AstryxNativeTextFieldView, value: String?) {
    view.host.fieldStyle = AstryxNativeTextFieldSeamFieldStyle.fromWire(value ?: "bordered")
  }

  override fun setSearch(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.search = value
  }

  // An iOS-only fill (ignored on Android, as its seam member is).
  override fun setFill(view: AstryxNativeTextFieldView, value: Int?): Unit = Unit

  override fun setCornerRadius(view: AstryxNativeTextFieldView, value: Float) {
    view.host.cornerRadius = value.toDouble()
  }

  override fun setInsetX(view: AstryxNativeTextFieldView, value: Float) {
    view.host.insetX = value.toDouble()
  }

  override fun setDark(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.dark = value
  }

  override fun setAppearance(view: AstryxNativeTextFieldView, value: ReadableMap?) {
    view.host.appearance = NativeAppearance.seamRecord(value, view.context)?.let {
      AstryxNativeTextFieldSeamAppearance(it.colorScheme, it.themeName, it.accent, it.radius)
    }
  }

  override fun setAxLabel(view: AstryxNativeTextFieldView, value: String?) {
    view.host.axLabel = value
  }

  override fun setAxHint(view: AstryxNativeTextFieldView, value: String?) {
    view.host.axHint = value
  }

  override fun setAxAccessible(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.axAccessible = value
  }

  override fun setAxSelected(view: AstryxNativeTextFieldView, value: Boolean) {
    view.host.axSelected = value
  }

  override fun setAxLanguage(view: AstryxNativeTextFieldView, value: String?) {
    view.host.axLanguage = value
  }

  internal companion object {
    const val NAME = "AstryxNativeTextField"
  }
}

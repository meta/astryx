// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from github.com/ejc3/astryx-swift (MIT).

/// A labeled action, painted with the theme's tokens. It takes core's Button
/// props (`ButtonProps`) and core's `endContent`, trailing content such as
/// an `Icon`. With `href` it is a link the system opens. The tap
/// area reaches the platform's 44-by-44-point minimum even when the drawn
/// button is smaller. On iOS and iPadOS 26 and later, in a system bar or a
/// container `astryxFloating()` marks, it draws the system's Liquid Glass in
/// place of its own fill, keeping its variant's meaning.
public struct Button<EndContent: View>: View {
  public let props: ButtonProps
  let endContent: EndContent
  @Environment(\.astryx) private var astryx
  @Environment(\.astryxFloating) private var isFloating
  @Environment(\.accessibilityReduceTransparency) private var reducesTransparency
  @Environment(\.colorSchemeContrast) private var contrast
  /// Whether a system bar hosts this Button, as its bar probe reports.
  @State private var isInBar = false
  /// The `clickAction`s in flight and the busy period's spinner reveal
  /// (core Button FR6–FR8).
  @State private var busy = ButtonBusy()
  @Environment(\.accessibilityReduceMotion) private var reducesMotion
  /// Which part of a Button with `href` holds focus: its link, or the button
  /// it draws while disabled.
  enum Part: Hashable { case link, button }
  @FocusState private var focus: Part?

  /// A button from its generated contract, for generated and wire-driven
  /// callers. `endContent` is core's `endContent`.
  public init(_ props: ButtonProps, @ViewBuilder endContent: () -> EndContent = { EmptyView() }) {
    self.props = props
    self.endContent = endContent()
  }

  /// - Parameters:
  ///   - label: core's `label`: the button's words, and its accessible name
  ///     in the icon-only form and when `children` differ from it.
  ///   - variant: core's `variant`; `secondary` when nil.
  ///   - size: core's `size`; `md` when nil.
  ///   - elevation: core's `elevation`, the theme's shadow at that depth.
  ///   - isLoading: core's `isLoading`: a spinner over the label, undimmed and
  ///     focusable, "Loading" spoken, presses ignored until it finishes.
  ///   - isInterruptible: core's `isInterruptible`: presses still land while
  ///     loading or while an Action is pending, and each starts a new Action.
  ///   - isDisabled: core's `isDisabled`.
  ///   - icon: core's `icon`, a shared icon name drawn before the words; an
  ///     unsized icon is `sm` in a small or medium button and `md` in a large
  ///     one.
  ///   - isIconOnly: core's `isIconOnly`: a button that draws only `icon`,
  ///     square unless `width` is `fill`; `label` stays its accessible name.
  ///   - width: core's `width`: `content` (default) or `fill`, the whole width
  ///     offered.
  ///   - children: core's `children`: the words the button shows in place of
  ///     `label`, which stays the accessible name.
  ///   - tooltip: core's `tooltip`: a tip on hover with a pointer, and a hint
  ///     VoiceOver reads; a tap belongs to the button, as on core's touch
  ///     screens.
  ///   - href: core's `href`: an enabled button becomes a SwiftUI `Link` the
  ///     system opens.
  ///   - base: core's base props.
  ///   - onClick: core's `onClick`, the press.
  ///   - endContent: core's `endContent`, trailing content such as an `Icon`
  ///     after the words; the icon-only form does not draw it.
  ///   - clickAction: core's `clickAction`, an Action that runs after
  ///     `onClick` on each press that lands; the Button is pending until it
  ///     returns. It comes after `endContent`, so a trailing closure after
  ///     `onClick:` stays the trailing content.
  public init(
    label: String,
    variant: ButtonVariant? = nil,
    size: ButtonSize? = nil,
    elevation: ButtonElevation? = nil,
    isLoading: Bool? = nil,
    isInterruptible: Bool? = nil,
    isDisabled: Bool? = nil,
    icon: IconName? = nil,
    isIconOnly: Bool? = nil,
    width: ButtonWidth? = nil,
    children: String? = nil,
    tooltip: String? = nil,
    href: String? = nil,
    base: AstryxBaseProps = AstryxBaseProps(),
    onClick: (() -> Void)? = nil,
    @ViewBuilder endContent: () -> EndContent = { EmptyView() },
    clickAction: (@MainActor () async -> Void)? = nil
  ) {
    self.init(
      ButtonProps(
        label: label,
        variant: variant,
        size: size,
        elevation: elevation,
        isLoading: isLoading,
        isInterruptible: isInterruptible,
        isDisabled: isDisabled,
        icon: icon,
        isIconOnly: isIconOnly,
        width: width,
        children: children,
        tooltip: tooltip,
        onClick: onClick,
        clickAction: clickAction,
        href: href,
        base: base
      ),
      endContent: endContent
    )
  }

  var isLoading: Bool { props.isLoading == true }
  /// Whether a `clickAction` is in flight.
  var isPending: Bool { busy.pending > 0 }
  /// Busy: loading, or an Action in flight (core Button FR8).
  var isBusy: Bool { isLoading || isPending }
  var isInterruptible: Bool { props.isInterruptible == true }

  /// Whether the spinner shows. Explicit `isLoading` on a Button that is not
  /// interruptible and has no Action pending shows it at once; a pending
  /// Action, and any busy state of an interruptible Button, waits the reveal
  /// delay, so a fast Action never flashes a spinner (core Button FR8).
  var showsSpinner: Bool {
    if isLoading && !isInterruptible && !isPending { return true }
    return isBusy && busy.isRevealed
  }

  /// Core's default `--duration-medium-min`; the Swift theme carries no
  /// motion tokens. Reduce Motion shows the spinner at once.
  var revealDelay: Duration { reducesMotion ? .zero : .milliseconds(310) }
  var isIconOnly: Bool { props.isIconOnly == true }

  /// The size an unsized `Icon` in `icon` draws at, as in core: `sm` in a
  /// small or medium button, `md` in a large one. An `Icon` in `endContent`
  /// keeps its own default.
  var iconSize: IconSize { props.size == .lg ? .md : .sm }
  var isDisabled: Bool { props.isDisabled == true }

  /// The destination a Button with `href` opens while enabled, or nil when
  /// it has none or its destination is refused.
  var destination: URL? {
    guard let href = props.href, let safe = Self.safeDestination(href) else { return nil }
    return URL(string: safe)
  }

  /// The link an enabled button with `href` becomes. A disabled one draws a
  /// disabled button, as core draws a disabled `<button>`.
  var link: URL? { isDisabled ? nil : destination }

  /// A destination a link may open, or nil when core's navigation
  /// destinations refuse it (`astryxSafeDestination`).
  nonisolated static func safeDestination(_ href: String) -> String? { astryxSafeDestination(href) }

  public var body: some View {
    styledControl
      .background { barProbe }
      // The shared Astryx tooltip on hover and keyboard focus, as core's
      // Button tooltip; its words are the VoiceOver hint.
      .astryxTooltip(props.tooltip, hint: props.tooltip, focus: .control)
      .accessibilityValue(SwiftUI.Text(loadingValue ?? ""))
      .onChange(of: isBusy) { _, isNowBusy in
        if isNowBusy { AccessibilityNotification.Announcement(AstryxStrings.buttonLoading).post() }
      }
      .onChange(of: isLoading, initial: true) { _, loading in
        busy.setLoading(loading, revealAfter: revealDelay)
      }
      .astryxBase(props.base)
  }

  @ViewBuilder private var control: some View {
    if let destination {
      // A Button with `href` keeps its link and its disabled button in one
      // structure; only one is shown and reachable at a time, and focus moves
      // from the link to the button when it becomes disabled and back, so it
      // stays inside the component (AST-085 FR4, core Button FR10).
      ZStack {
        // A link the system opens, read as a link; while loading it stays a
        // link and opens nothing until loading ends, unless interruptible.
        SwiftUI.Link(destination: destination) { content }
          .accessibilityRepresentation {
            SwiftUI.Link(destination: destination) { accessibleWords }
          }
          .environment(\.openURL, OpenURLAction { _ in
            let lands = acceptsPress
            if lands { press() }
            return lands ? .systemAction : .handled
          })
          .focused($focus, equals: .link)
          .disabled(isDisabled)
          .opacity(isDisabled ? 0 : 1)
          .accessibilityHidden(isDisabled)
        plainButton
          .focused($focus, equals: .button)
          .disabled(!isDisabled)
          .opacity(isDisabled ? 1 : 0)
          .accessibilityHidden(!isDisabled)
      }
      .onChange(of: isDisabled) { _, disabled in
        if focus != nil { focus = disabled ? .button : .link }
      }
    } else {
      plainButton
    }
  }

  /// A disabled Button keeps its focus stop, as core keeps it focusable, so
  /// keyboard users reach it and its tooltip; presses never land. VoiceOver
  /// reads the platform's button, dimmed when disabled, in both states, so a
  /// focused Button that becomes disabled keeps one view structure and focus.
  private var plainButton: some View {
    SwiftUI.Button(action: activate) { content }
      .accessibilityAddTraits(Self.accessibilityTraits)
      .accessibilityRepresentation {
        SwiftUI.Button(action: activate) { accessibleWords }.disabled(isDisabled)
      }
  }

  /// What VoiceOver reads as the name (core Button ORD4): `label` when it
  /// names the Button, else the words and the trailing content the Button
  /// draws. The name is decided inside the representation, so a change of
  /// name keeps one view structure and its focus.
  @ViewBuilder private var accessibleWords: some View {
    if namesWithLabel {
      SwiftUI.Text(accessibilityText)
    } else if !isIconOnly {
      SwiftUI.HStack {
        SwiftUI.Text(props.children ?? props.label)
        endContent.accessibilityHidden(isBusy)
      }
    }
  }

  /// The icon, the words, and the trailing content, in core's order. The
  /// icon-only form draws the icon alone.
  private var content: some View {
    SwiftUI.HStack(spacing: astryx.tokens.space.s2) {
      if let icon = props.icon {
        Icon(icon).environment(\.astryxIconDefaultSize, iconSize)
      }
      if !isIconOnly {
        SwiftUI.Text(props.children ?? props.label)
          .lineLimit(1)
        // While busy the words alone name the Button.
        endContent.accessibilityHidden(isBusy)
      }
    }
    // The content keeps its place while loading so the width holds; the
    // spinner draws over it.
    .opacity(showsSpinner ? 0 : 1)
      .overlay {
        if showsSpinner {
          ProgressView().controlSize(.small).tint(foreground)
        }
      }
      .modifier(SystemBarLabel(tint: systemBarTint, style: style))
  }

  /// The tint a primary or destructive Button in a bar gives the bar's
  /// glass, through SwiftUI's prominent glass style (FR7, FR8); nil
  /// elsewhere. It depends on placement and variant only, so disabling the
  /// Button keeps one view structure and its focus (FR6).
  var systemBarTint: Color? {
    guard case .glass(.barProminent(let role)) = surface else { return nil }
    return role.color(astryx.tokens)
  }

  /// The control in its style: SwiftUI's prominent glass in a bar for primary
  /// and destructive, so the bar tints its own glass; the Astryx style
  /// everywhere else.
  @ViewBuilder private var styledControl: some View {
    #if os(iOS) && compiler(>=6.2)
    if #available(iOS 26, *), let tint = systemBarTint {
      // The elevation paints beneath the system's capsule (FR11). Disabled,
      // the whole control dims and takes no touch, so the style shows no
      // press response, while it keeps its focus stop (FR6, FR11). The bar
      // draws the capsule itself, so its tint dims as well.
      control.buttonStyle(.glassProminent).tint(isDisabled ? tint.opacity(0.5) : tint)
        .astryxShadow(shadow, in: Capsule())
        .opacity(isDisabled ? 0.5 : 1)
        .allowsHitTesting(!isDisabled)
    } else {
      control.buttonStyle(style)
    }
    #else
    control.buttonStyle(style)
    #endif
  }

  private var style: AstryxButtonStyle {
    AstryxButtonStyle(
      astryx: astryx,
      height: height,
      // The icon-only form is square unless `width` asks it to fill.
      fillsWidth: props.width == .fill,
      foreground: foreground,
      background: background,
      shadow: shadow,
      isDimmed: isDisabled,
      surface: surface,
      isSquare: isIconOnly
    )
  }

  /// Where this Button sits: a bar wins over a floating container, so glass
  /// never draws inside the bar's own glass.
  var placement: ButtonPlacement {
    isInBar ? .bar : isFloating ? .floating : .content
  }

  /// What draws behind the label (FR7–FR10, ORD2).
  var surface: ButtonSurface {
    ButtonSurface.resolve(
      variant: props.variant,
      placement: placement,
      glassAvailable: ButtonSurface.glassAvailable,
      prefersSolid: reducesTransparency || contrast == .increased
    )
  }

  /// Finds a system bar hosting this Button, only where glass can draw.
  @ViewBuilder private var barProbe: some View {
    #if os(iOS)
    if ButtonSurface.glassAvailable {
      ButtonBarProbe { isInBar = $0 }
        .frame(width: 0, height: 0)
        .accessibilityHidden(true)
    }
    #endif
  }

  /// The button's `label`, its accessible name wherever `label` names it.
  var accessibilityText: String { props.label }

  /// Whether `label` names the Button rather than its content (core Button
  /// ORD4): the icon-only form with a label, and `children` that differ from
  /// `label`. Otherwise the words and `endContent` name it.
  var namesWithLabel: Bool {
    (isIconOnly && !props.label.isEmpty) || (props.children != nil && props.children != props.label)
  }

  /// The traits assistive technology gets: a button.
  static var accessibilityTraits: AccessibilityTraits { .isButton }

  /// What assistive technology reads after the label while loading: core's
  /// catalog message, in the person's language.
  /// It is read as soon as the Button is busy, before the spinner shows.
  var loadingValue: String? { isBusy ? AstryxStrings.buttonLoading : nil }

  /// Whether a press lands now: not while loading or while an Action is
  /// pending, unless interruptible (core Button FR7).
  var acceptsPress: Bool { !isDisabled && (!isBusy || isInterruptible) }

  /// A disabled Button keeps its focus stop (core Button FR10).
  var keepsFocusWhileDisabled: Bool { isDisabled }

  /// Runs the press when it lands.
  func activate() {
    guard acceptsPress else { return }
    press()
  }

  /// `onClick` first, then `clickAction` (core Button FR6). A native
  /// `onClick` cannot prevent the Action.
  private func press() {
    props.onClick?()
    if let action = props.clickAction {
      busy.run(action, revealAfter: revealDelay)
    }
  }

  var height: CGFloat {
    let size = astryx.tokens.size
    switch props.size ?? .md {
    case .sm: return size.elementSm
    case .md: return size.elementMd
    case .lg: return size.elementLg
    }
  }

  private var foreground: Color {
    let color = astryx.tokens.color
    switch props.variant ?? .secondary {
    case .primary: return color.onAccent
    case .destructive: return color.onError
    case .secondary, .ghost: return color.textPrimary
    }
  }

  private var background: Color {
    let color = astryx.tokens.color
    switch props.variant ?? .secondary {
    case .primary: return color.accent
    case .destructive: return color.error
    case .secondary: return color.neutral
    case .ghost: return .clear
    }
  }

  var shadow: [ShadowLayer] {
    let shadow = astryx.tokens.shadow
    switch props.elevation ?? .none {
    case .none: return []
    case .low: return shadow.low
    case .med: return shadow.med
    case .high: return shadow.high
    }
  }
}

struct AstryxButtonStyle: ButtonStyle {
  let astryx: AstryxStyle
  let height: CGFloat
  let fillsWidth: Bool
  let foreground: Color
  let background: Color
  let shadow: [ShadowLayer]
  /// Draws the disabled look for a disabled Button that keeps its focus stop.
  var isDimmed = false
  /// What draws behind the label: the token look unless the Button sits in
  /// a bar or a floating container on iOS 26 (FR7–FR10).
  var surface: ButtonSurface = .token
  /// Draws the icon-only form: no side padding, and as wide as it is tall
  /// unless it fills the width.
  var isSquare = false
  @Environment(\.isEnabled) private var environmentEnabled
  private var isEnabled: Bool { environmentEnabled && !isDimmed }

  func makeBody(configuration: Configuration) -> some View {
    switch surface {
    case .token:
      tokenBody(configuration, fill: background, edge: nil, keepsTapMinimum: true)
    case .solid(let role, let inBar):
      // Drawn on the surface color, so a translucent token such as
      // `color.neutral` reads as it does on a page, opaque over any content.
      tokenBody(
        configuration, fill: role.color(astryx.tokens), edge: astryx.tokens.color.borderEmphasized,
        underlay: astryx.tokens.color.backgroundSurface, keepsTapMinimum: !inBar
      )
    case .glass(.barItem):
      barItemBody(configuration, labelColor: foreground)
    case .glass(.barProminent(let role)):
      // Drawn through SwiftUI's prominent style wherever glass draws; this
      // is only a fallback, the label in the variant's color on the bar.
      barItemBody(configuration, labelColor: role.color(astryx.tokens))
    case .glass(let glass):
      glassBody(configuration, glass: glass)
    }
  }

  private var shape: RoundedRectangle {
    RoundedRectangle(cornerRadius: astryx.tokens.radius.element, style: .continuous)
  }

  /// The label in the theme's type, at least the size's height, which grows
  /// with text size, but not so far that one line becomes a tall slab.
  private func label(_ configuration: Configuration, padded: Bool, color: Color? = nil) -> some View {
    let font = astryx.tokens.font
    let minHeight = height * min(astryx.textScale, 1.4)
    return configuration.label
      .font(astryx.font(TypeStyle(font.label, families: font.family.body)))
      .foregroundStyle(color ?? foreground)
      .padding(.horizontal, padded && !isSquare ? astryx.tokens.space.s3 : 0)
      .frame(
        minWidth: isSquare ? minHeight : nil,
        maxWidth: fillsWidth ? .infinity : nil,
        minHeight: minHeight
      )
  }

  private func pressOpacity(_ configuration: Configuration) -> Double {
    isEnabled ? (configuration.isPressed ? 0.75 : 1) : 0.5
  }

  /// The token look, and the solid fill with an edge (FR10).
  @ViewBuilder
  private func tokenBody(
    _ configuration: Configuration, fill: Color, edge: Color?, underlay: Color? = nil, keepsTapMinimum: Bool
  ) -> some View {
    let drawn = label(configuration, padded: true)
      .background(shape.fill(fill))
      .background { if let underlay { shape.fill(underlay) } }
      .overlay { if let edge { shape.strokeBorder(edge, lineWidth: astryx.tokens.size.borderWidth) } }
      .astryxShadow(shadow, in: shape, borderWidth: edge == nil ? 0 : astryx.tokens.size.borderWidth)
      .opacity(pressOpacity(configuration))
    if keepsTapMinimum {
      // Drawn at the token size; laid out at least 44 by 44 so the whole
      // platform-minimum tap area counts.
      drawn.frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
    } else {
      // In a bar, which may offer almost no width, the label stays whole
      // (FR11).
      drawn.fixedSize(horizontal: !fillsWidth, vertical: false).contentShape(Rectangle())
    }
  }

  /// In a system bar: no fill or border, so the bar's glass is the only
  /// chrome; no Astryx padding, so the label is never cut short in a bar with
  /// room; a set elevation still paints its shadow (FR7, FR11).
  private func barItemBody(_ configuration: Configuration, labelColor: Color) -> some View {
    label(configuration, padded: false, color: labelColor)
      .fixedSize(horizontal: !fillsWidth, vertical: false)
      .astryxShadow(shadow, in: shape)
      .opacity(pressOpacity(configuration))
      .contentShape(Rectangle())
  }

  /// In a floating container: the system's glass in the token shape, tinted
  /// for primary and destructive, with the elevation shadow beneath (FR8,
  /// FR9, FR11).
  @ViewBuilder
  private func glassBody(_ configuration: Configuration, glass: ButtonGlass) -> some View {
    #if os(iOS) && compiler(>=6.2)
    if #available(iOS 26, *) {
      label(configuration, padded: true)
        .glassEffect(effect(glass), in: shape)
        .astryxShadow(shadow, in: shape)
        .opacity(isEnabled ? 1 : 0.5)
        .frame(minWidth: 44, minHeight: 44)
        .contentShape(Rectangle())
    } else {
      tokenBody(configuration, fill: background, edge: nil, keepsTapMinimum: true)
    }
    #else
    tokenBody(configuration, fill: background, edge: nil, keepsTapMinimum: true)
    #endif
  }

  #if os(iOS) && compiler(>=6.2)
  @available(iOS 26, *)
  private func effect(_ glass: ButtonGlass) -> Glass {
    switch glass {
    // A disabled Button keeps its focus stop but answers no touch with the
    // glass's press effect, as the bar path draws it (FR11).
    case .regular, .barItem, .barProminent: .regular.interactive(isEnabled)
    case .clear: .clear.interactive(isEnabled)
    case .prominent(let role): .regular.tint(role.color(astryx.tokens)).interactive(isEnabled)
    }
  }
  #endif
}

/// A label drawn by SwiftUI's own prominent glass style in a bar: the theme's
/// type in the variant's label color, at least the size's height, kept whole
/// or filling the width as `width` asks (FR11); the Astryx style draws all of
/// this itself elsewhere.
private struct SystemBarLabel: ViewModifier {
  let tint: Color?
  let style: AstryxButtonStyle

  func body(content: Content) -> some View {
    if tint != nil {
      let font = style.astryx.tokens.font
      let minHeight = style.height * min(style.astryx.textScale, 1.4)
      content
        .font(style.astryx.font(TypeStyle(font.label, families: font.family.body)))
        .foregroundStyle(style.foreground)
        .fixedSize(horizontal: !style.fillsWidth, vertical: false)
        .frame(
          minWidth: style.isSquare ? minHeight : nil,
          maxWidth: style.fillsWidth ? .infinity : nil,
          minHeight: minHeight
        )
    } else {
      content
    }
  }
}

/// A Button's busy period: its `clickAction`s in flight and the caller's
/// `isLoading`, with one spinner reveal per period (core Button FR7, FR8). A
/// class, so a press reads the count the press before it raised, and two
/// presses in one moment start one Action unless the Button is
/// interruptible.
@MainActor @Observable
final class ButtonBusy {
  private(set) var pending = 0
  /// Whether the spinner reveal delay of this busy period has passed.
  private(set) var isRevealed = false
  private var isLoading = false
  private var reveal: Task<Void, Never>?
  /// Waits out the reveal delay. Tests pass a clock they advance.
  @ObservationIgnored private let sleep: @MainActor @Sendable (Duration) async -> Void

  nonisolated init(
    sleep: @escaping @MainActor @Sendable (Duration) async -> Void = { try? await Task.sleep(for: $0) }
  ) {
    self.sleep = sleep
  }

  var isBusy: Bool { isLoading || pending > 0 }

  func setLoading(_ loading: Bool, revealAfter delay: Duration) {
    let wasBusy = isBusy
    isLoading = loading
    busyChanged(from: wasBusy, revealAfter: delay)
  }

  func run(_ action: @escaping @MainActor () async -> Void, revealAfter delay: Duration) {
    let wasBusy = isBusy
    pending += 1
    busyChanged(from: wasBusy, revealAfter: delay)
    Task { [weak self] in
      await action()
      guard let self else { return }
      let wasBusy = self.isBusy
      self.pending -= 1
      self.busyChanged(from: wasBusy, revealAfter: delay)
    }
  }

  /// Starts the reveal when a busy period begins, and ends it with the period.
  private func busyChanged(from wasBusy: Bool, revealAfter delay: Duration) {
    guard wasBusy != isBusy else { return }
    reveal?.cancel()
    isRevealed = false
    guard isBusy else {
      reveal = nil
      return
    }
    let sleep = self.sleep
    reveal = Task { [weak self] in
      await sleep(delay)
      guard !Task.isCancelled, let self, self.isBusy else { return }
      self.isRevealed = true
    }
  }
}

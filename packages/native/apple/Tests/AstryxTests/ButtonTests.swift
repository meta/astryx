// Copyright (c) Meta Platforms, Inc. and affiliates.

import SwiftUI
import Testing
@testable import Astryx

// Core's Button keeps a loading button undimmed and focusable, announces
// Loading, and ignores presses until it finishes.

@MainActor
@Test func aLoadingButtonIgnoresPressesAndSaysLoading() {
  var presses = 0
  let loading = Astryx.Button(label: "Save", isLoading: true) { presses += 1 }
  loading.activate()
  #expect(presses == 0)
  #expect(loading.loadingValue == "Loading")

  let ready = Astryx.Button(label: "Save") { presses += 1 }
  ready.activate()
  #expect(presses == 1)
  #expect(ready.loadingValue == nil)
}

@MainActor
@Test func aLoadingButtonIsNotDimmedAndKeepsItsWidth() {
  let accent = rgba(Theme.default.light.color.accent)
  let loading = Pixels(Astryx.Button(label: "Continue", variant: .primary, isLoading: true) {}.fixedSize())
  let ready = Pixels(Astryx.Button(label: "Continue", variant: .primary) {}.fixedSize())
  #expect(close(loading.at(8, loading.height / 2), accent))
  #expect(loading.width == ready.width)
}

@MainActor
@Test func aDisabledButtonIsDimmed() {
  let accent = rgba(Theme.default.light.color.accent)
  let disabled = Pixels(Astryx.Button(label: "Continue", variant: .primary, isDisabled: true) {}.fixedSize())
  #expect(!close(disabled.at(8, disabled.height / 2), accent))
}

@MainActor
@Test func theTapAreaIsAtLeast44PointsEvenForSmallButtons() {
  let small = Pixels(Astryx.Button(label: "OK", size: .sm) {}.fixedSize())
  #expect(small.width >= 44)
  #expect(small.height >= 44)
}

@MainActor
@Test func buttonLabelsGrowAtTheLargestTextSizeWithoutClipping() {
  let large = Pixels(Astryx.Button(label: "Continue") {}.fixedSize())
  let largest = Pixels(Astryx.Button(label: "Continue") {}.fixedSize(), typeSize: .accessibility5)
  #expect(largest.width > large.width)
  #expect(largest.height > large.height)
}

@MainActor
@Test func aButtonIsNamedByItsLabelAndIsAButton() {
  #expect(Astryx.Button(label: "Save") {}.accessibilityText == "Save")
  #expect(Astryx.Button(label: "Save", isLoading: true) {}.accessibilityText == "Save")
  #expect(Astryx.Button<EmptyView>.accessibilityTraits.contains(.isButton))
}

@MainActor
@Test func buttonIconsUseSharedNamesAndTheTheme() {
  #expect(AstryxStyle(tokens: Theme.default.light).icon("search") == "magnifyingglass")
  #expect(AstryxStyle(tokens: Theme.default.light, icons: ["search": "sparkle.magnifyingglass"]).icon("search") == "sparkle.magnifyingglass")
}

// Swift component API spec, A2, A3, A4: Button takes core's Button props.

@MainActor
@Test func buttonInitializersBuildTheSameProps() {
  let labeled = Astryx.Button(label: "Save", variant: .primary, size: .lg, elevation: .low, width: .fill, tooltip: "Saves", href: "https://example.com")
  let fromProps = Astryx.Button(
    ButtonProps(label: "Save", variant: .primary, size: .lg, elevation: .low, width: .fill, tooltip: "Saves", href: "https://example.com"))
  #expect(labeled.props.label == fromProps.props.label)
  #expect(labeled.props.variant == fromProps.props.variant)
  #expect(labeled.props.size == fromProps.props.size)
  #expect(labeled.props.elevation == fromProps.props.elevation)
  #expect(labeled.props.width == fromProps.props.width)
  #expect(labeled.props.tooltip == fromProps.props.tooltip)
  #expect(labeled.props.href == fromProps.props.href)
}

@MainActor
@Test func anInterruptibleLoadingButtonStillTakesPresses() {
  var presses = 0
  Astryx.Button(label: "Stop", isLoading: true, isInterruptible: true) { presses += 1 }.activate()
  #expect(presses == 1)
}

@MainActor
@Test func hrefMakesAnEnabledButtonALinkAndADisabledOneAButton() {
  #expect(Astryx.Button(label: "Docs", href: "https://example.com").link == URL(string: "https://example.com"))
  #expect(Astryx.Button(label: "Docs", isDisabled: true, href: "https://example.com").link == nil)
  #expect(Astryx.Button(label: "Docs").link == nil)
  // A loading link stays a link; it opens nothing until loading ends.
  let loading = Astryx.Button(label: "Docs", isLoading: true, href: "https://example.com")
  #expect(loading.link != nil)
  #expect(loading.acceptsPress == false)
  // An interruptible loading link opens on each activation.
  let interruptible = Astryx.Button(label: "Docs", isLoading: true, isInterruptible: true, href: "https://example.com")
  #expect(interruptible.link != nil)
  #expect(interruptible.acceptsPress)
}

@MainActor
@Test func aFillWidthButtonTakesTheWholeWidth() {
  let content = Pixels(Astryx.Button(label: "OK", variant: .primary).frame(width: 240))
  let fill = Pixels(Astryx.Button(label: "OK", variant: .primary, width: .fill).frame(width: 240))
  let accent = rgba(Theme.default.light.color.accent)
  #expect(close(fill.at(4, fill.height / 2), accent))
  #expect(!close(content.at(4, content.height / 2), accent))
}

@MainActor
@Test func buttonElevationReadsTheThemesShadows() {
  #expect(Astryx.Button(label: "OK").shadow.isEmpty)
  #expect(Astryx.Button(label: "OK", elevation: .med).shadow == Theme.default.light.shadow.med)
}

@MainActor
@Test func aButtonNeverOpensAScriptOrHTMLDocumentDestination() {
  for href in [
    "javascript:alert(1)", "JavaScript:void(0)", "vbscript:msgbox", "data:text/html,<p>hi</p>",
    "  javascript:alert(1)", "java\u{09}script:alert(1)", "\u{01}javascript:alert(1)",
    "data: text/html,<p>hi</p>", "DATA:  TEXT/HTML,<p>hi</p>", "javascript:\n alert(1)",
  ] {
    let button = Astryx.Button(label: "Go", href: href)
    #expect(button.link == nil, "\(href)")
    // It stays an enabled button, not a disabled one.
    #expect(button.acceptsPress)
    #expect(!button.isDisabled)
  }
  #expect(Astryx.Button(label: "Go", href: "data:image/png;base64,AAAA").link != nil)
  #expect(Astryx.Button(label: "Go", href: "mailto:a@b.co").link != nil)
}

@MainActor
@Test func aDisabledButtonKeepsItsFocusStopAndTakesNoPress() {
  var presses = 0
  let withTip = Astryx.Button(label: "Save", isDisabled: true, tooltip: "Fill in a name first") { presses += 1 }
  #expect(withTip.keepsFocusWhileDisabled)
  withTip.activate()
  #expect(presses == 0)
  #expect(Astryx.Button(label: "Save", isDisabled: true) {}.keepsFocusWhileDisabled)
  #expect(!Astryx.Button(label: "Save") {}.keepsFocusWhileDisabled)
}

@Test func aSafeDestinationIsNormalizedAsCoresRule() {
  // Accepted destinations come back trimmed and without control characters.
  #expect(Astryx.Button<EmptyView>.safeDestination("  https://example.com/a \n") == "https://example.com/a")
  #expect(Astryx.Button<EmptyView>.safeDestination("https://exa\u{0}mple.com") == "https://example.com")
  #expect(Astryx.Button<EmptyView>.safeDestination("/settings") == "/settings")
  #expect(Astryx.Button<EmptyView>.safeDestination("data:image/png;base64,AAAA") != nil)
  #expect(Astryx.Button<EmptyView>.safeDestination(" data: text/html,x") == nil)
}

@MainActor
@Test func aDisabledButtonWithHrefKeepsItsDestinationForOneStructure() {
  // The link and the disabled button stay in one structure, so the
  // destination is known while disabled even though nothing opens.
  let disabled = Astryx.Button(label: "Docs", isDisabled: true, href: "https://example.com")
  #expect(disabled.destination == URL(string: "https://example.com"))
  #expect(disabled.link == nil)
  #expect(!disabled.acceptsPress)
  let enabled = Astryx.Button(label: "Docs", href: "https://example.com")
  #expect(enabled.link == enabled.destination)
}

// Core Button's icon, icon-only form, visible-text override and trailing
// content.

@MainActor
@Test func anIconOnlyButtonIsSquareAndNamedByItsLabel() {
  for size in [ButtonSize.sm, .md, .lg] {
    let iconOnly = Astryx.Button(label: "Settings", size: size, icon: .wrench, isIconOnly: true) {}
    // The tap area is at least 44 by 44 points, so the painted fill, not the
    // layout frame, shows the shape.
    let painted = Pixels(iconOnly.fixedSize()).paintedSize()
    #expect(abs(painted.width - painted.height) <= 1)
    #expect(iconOnly.accessibilityText == "Settings")
  }
}

@MainActor
@Test func childrenReplaceTheWordsAndTheLabelStaysTheName() {
  let short = Astryx.Button(label: "Save this draft", children: "Save") {}
  #expect(short.accessibilityText == "Save this draft")
  #expect(short.namesWithLabel)
  let long = Astryx.Button(label: "Save this draft") {}
  #expect(Pixels(short.fixedSize()).width < Pixels(long.fixedSize()).width)
}

@MainActor
@Test func anIconAndEndContentAddToTheWordsButNotToTheIconOnlyForm() {
  let plain = Pixels(Astryx.Button(label: "Filter") {}.fixedSize())
  let withIcon = Pixels(Astryx.Button(label: "Filter", icon: .funnel) {}.fixedSize())
  let withEnd = Pixels(
    Astryx.Button(label: "Filter", onClick: {}, endContent: { Icon(.chevronDown) }).fixedSize())
  #expect(withIcon.width > plain.width)
  #expect(withEnd.width > plain.width)
  let iconOnly = Pixels(
    Astryx.Button(label: "Filter", icon: .funnel, isIconOnly: true, onClick: {}, endContent: {
      Icon(.chevronDown)
    }).fixedSize()).paintedSize()
  let bare = Pixels(Astryx.Button(label: "Filter", icon: .funnel, isIconOnly: true) {}.fixedSize()).paintedSize()
  // The icon-only form draws no endContent, so it paints the same square.
  #expect(iconOnly.width == bare.width)
  #expect(abs(iconOnly.width - iconOnly.height) <= 1)
}

@MainActor
@Test func anUnsizedIconFollowsTheButtonSize() {
  #expect(Astryx.Button(label: "Go", size: .sm).iconSize == .sm)
  #expect(Astryx.Button(label: "Go").iconSize == .sm)
  #expect(Astryx.Button(label: "Go", size: .lg).iconSize == .md)
  // A ghost Button paints no fill, so the painted extent is the glyph: the
  // icon in a large Button draws larger than the icon in a small one.
  let small = Pixels(
    Astryx.Button(label: "Settings", variant: .ghost, size: .sm, icon: .wrench, isIconOnly: true) {}.fixedSize()
  ).paintedSize()
  let large = Pixels(
    Astryx.Button(label: "Settings", variant: .ghost, size: .lg, icon: .wrench, isIconOnly: true) {}.fixedSize()
  ).paintedSize()
  #expect(large.width > small.width)
}

// Core Button's clickAction: it runs after onClick, once per press in flight
// unless interruptible, and the Button is busy until it returns.

/// What a test's Actions record, held on the main actor so a main-actor
/// Action can change it under Swift 6 concurrency checking.
@MainActor
private final class ActionLog {
  var order: [String] = []
  var releases: [CheckedContinuation<Void, Never>] = []

  /// An Action that records itself and waits until the test releases it.
  func action(_ name: String = "action") -> @MainActor () async -> Void {
    { [self] in
      order.append(name)
      await withCheckedContinuation { releases.append($0) }
    }
  }

  func releaseAll() {
    let pending = releases
    releases = []
    pending.forEach { $0.resume() }
  }
}

@MainActor
private func settle(_ done: () -> Bool) async {
  for _ in 0..<1000 where !done() {
    await Task.yield()
  }
}

@MainActor
@Test func aClickActionRunsAfterOnClickOncePerActionInFlight() async {
  let log = ActionLog()
  let button = Astryx.Button(label: "Save", onClick: { log.order.append("click") }, clickAction: log.action())
  button.activate()
  button.activate()
  await settle { log.releases.count == 1 }
  #expect(log.order == ["click", "action"])
  #expect(button.isPending)
  #expect(button.loadingValue == "Loading")
  log.releaseAll()
  await settle { !button.isPending }
  #expect(!button.isPending)
  #expect(button.loadingValue == nil)
}

@MainActor
@Test func anInterruptibleButtonStartsAnActionOnEachPress() async {
  let log = ActionLog()
  let button = Astryx.Button(label: "Retry", isInterruptible: true, clickAction: log.action())
  button.activate()
  button.activate()
  await settle { log.releases.count == 2 }
  #expect(log.order.count == 2)
  log.releaseAll()
  await settle { !button.isPending }
  #expect(!button.isPending)
}

@MainActor
@Test func aPendingActionRevealsItsSpinnerOnlyAfterTheDelay() async throws {
  let log = ActionLog()
  let button = Astryx.Button(label: "Save", clickAction: log.action())
  button.activate()
  await settle { log.releases.count == 1 }
  #expect(!button.showsSpinner)
  // The view's own clock: wait for the reveal rather than a fixed time, so
  // a slow runner does not fail it.
  let deadline = ContinuousClock.now + .seconds(5)
  while !button.showsSpinner && ContinuousClock.now < deadline {
    try await Task.sleep(for: .milliseconds(20))
  }
  #expect(button.showsSpinner)
  log.releaseAll()
  await settle { !button.isPending }
  #expect(!button.showsSpinner)
  // Explicit loading on a Button that is not interruptible shows it at once.
  #expect(Astryx.Button(label: "Save", isLoading: true).showsSpinner)
}

/// A clock the test advances, so the reveal delay does not depend on the
/// runner's speed. Each sleep waits until `advance()`.
@MainActor
private final class ManualClock {
  private(set) var started = 0
  private var waiting: [CheckedContinuation<Void, Never>] = []
  var pending: Int { waiting.count }

  var sleep: @MainActor @Sendable (Duration) async -> Void {
    { [self] _ in
      started += 1
      await withCheckedContinuation { waiting.append($0) }
    }
  }

  func advance() {
    let due = waiting
    waiting = []
    due.forEach { $0.resume() }
  }

  /// Ends the oldest sleep only.
  func advanceOldest() {
    guard !waiting.isEmpty else { return }
    waiting.removeFirst().resume()
  }
}

@MainActor
@Test func aFastActionThenASecondPressStartsANewRevealDelay() async {
  let clock = ManualClock()
  let busy = ButtonBusy(sleep: clock.sleep)
  let log = ActionLog()
  // An Action that returns before the delay ends its busy period.
  busy.run({}, revealAfter: .milliseconds(200))
  await settle { !busy.isBusy && clock.started == 1 }
  // A second press inside the first delay starts a new period.
  busy.run(log.action(), revealAfter: .milliseconds(200))
  await settle { clock.started == 2 && log.releases.count == 1 }
  // The first period's delay ends: it reveals nothing for the second.
  clock.advanceOldest()
  for _ in 0..<20 { await Task.yield() }
  #expect(!busy.isRevealed)
  // The second period's own delay ends: now the spinner shows.
  clock.advanceOldest()
  await settle { busy.isRevealed }
  #expect(busy.isRevealed)
  log.releaseAll()
  await settle { !busy.isBusy }
  #expect(!busy.isRevealed)
}

@MainActor
@Test func loadingStartsOneBusyPeriodThatAnActionJoins() async {
  let clock = ManualClock()
  let busy = ButtonBusy(sleep: clock.sleep)
  let log = ActionLog()
  busy.setLoading(true, revealAfter: .milliseconds(200))
  await settle { clock.started == 1 }
  // An Action that starts inside the period does not restart its delay.
  busy.run(log.action(), revealAfter: .milliseconds(200))
  await settle { log.releases.count == 1 }
  for _ in 0..<20 { await Task.yield() }
  #expect(clock.started == 1)
  clock.advance()
  await settle { busy.isRevealed }
  #expect(busy.isRevealed)
  // The Action ends while loading: the period and its spinner go on.
  log.releaseAll()
  await settle { busy.pending == 0 }
  #expect(busy.isRevealed)
  busy.setLoading(false, revealAfter: .milliseconds(200))
  #expect(!busy.isBusy)
  #expect(!busy.isRevealed)
}

@MainActor
@Test func aTrailingClosureAfterOnClickIsTheEndContent() {
  // `clickAction` comes after `endContent`, so this closure draws a chevron
  // and never runs as an Action.
  let button = Astryx.Button(label: "Filter", onClick: {}) { Icon(.chevronDown) }
  #expect(button.props.clickAction == nil)
  let plain = Pixels(Astryx.Button(label: "Filter") {}.fixedSize()).paintedSize()
  #expect(Pixels(button.fixedSize()).paintedSize().width > plain.width)
}

@MainActor
@Test func theWordsAndEndContentNameAPlainButton() {
  // Core Button ORD4: `label` names the icon-only form and differing
  // `children`; otherwise the content names the Button.
  #expect(!Astryx.Button(label: "Inbox") {}.namesWithLabel)
  #expect(!Astryx.Button(label: "Inbox", children: "Inbox") {}.namesWithLabel)
  #expect(Astryx.Button(label: "Inbox", icon: .menu, isIconOnly: true) {}.namesWithLabel)
}

@MainActor
@Test func anIconOnlyButtonFillsTheWidthWhenAsked() {
  let filled = Pixels(
    Astryx.Button(label: "Settings", icon: .wrench, isIconOnly: true, width: .fill) {}.frame(width: 240)
  ).paintedSize()
  #expect(filled.width >= 236)
}

@MainActor
@Test func aButtonNodeDrawsItsNewPropsAndEndContent() {
  let json = """
    {"component":"Button","key":"b","props":{"label":"Filter","icon":"funnel",
      "endContent":[{"component":"Icon","key":"i","props":{"icon":"chevronDown"}}]}}
    """
  guard let node = try? JSONDecoder().decode(AstryxNode.self, from: Data(json.utf8)) else {
    Issue.record("the button did not decode")
    return
  }
  let wired = Pixels(AstryxNodeView(node) { _ in }.fixedSize()).paintedSize()
  let direct = Pixels(
    Astryx.Button(label: "Filter", icon: .funnel, onClick: {}, endContent: { Icon(.chevronDown) }).fixedSize()
  ).paintedSize()
  let bare = Pixels(Astryx.Button(label: "Filter") {}.fixedSize()).paintedSize()
  // The wire maps icon and endContent: the node draws as the direct Button
  // does, wider than a Button with neither.
  #expect(wired.width == direct.width && wired.height == direct.height)
  #expect(wired.width > bare.width)
}

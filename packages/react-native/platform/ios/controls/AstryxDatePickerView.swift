// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDatePickerContentView: the UIKit half of the date picker view (AstryxDatePicker.mm is the Fabric component that
// owns one and forwards its props and events). Swift, as the file picker's presenter; the component reaches the class
// by name through AstryxDatePickerContent.h, which declares every @objc member here (the XCTest AstryxSwiftBridgeTests
// holds the two together), so no generated -Swift.h crosses a build target.
//
// - `pickerStyle` compact / inline / wheels: one UIDatePicker in that preferredDatePickerStyle; `pill`: no picker, a
//   button drawn like the compact pill (tertiary system fill, body type, the label colour — the secondary label colour
//   for a placeholder) that reports `onPillPress`. Content sits at the leading edge, centred vertically.
// - Values are ISO wall-clock strings read into DateComponents and placed in a Gregorian calendar in the device time
//   zone (`calendar.date(from:)`), and read back the same way from the picker's date. Nothing goes through UTC, so a
//   date-only value never moves a day. A time-only mode places its value on today's date.
// - Locale: `localeIdentifier`, with `hourCycle` h12/h23 applied through Locale.Components (iOS 16+); the calendar's
//   firstWeekday from `firstWeekday` (honoured by the inline calendar; the compact pill's popover follows it too [I]).
// - `minuteInterval` (divisors of 60, the library guarantees it), `tintColor` from the Astryx accent,
//   `overrideUserInterfaceStyle` from the Astryx mode, enabled state, and the field's accessible name and hint on the
//   picker or the pill.
// - `onPickerSize` reports the content's fitting size whenever it changes, so the JS side sizes the view.
import UIKit

@objc(AstryxDatePickerContentView)
@MainActor
public final class AstryxDatePickerContentView: UIView {
  @objc public var mode: String = "date"
  @objc public var pickerStyle: String = "compact"
  @objc public var value: String = ""
  @objc public var minimumValue: String = ""
  @objc public var maximumValue: String = ""
  @objc public var localeIdentifier: String = ""
  @objc public var firstWeekday: Int = 0
  @objc public var minuteInterval: Int = 1
  @objc public var hourCycle: String = ""
  @objc public var pillTitle: String = ""
  @objc public var pillIsPlaceholder: Bool = false
  @objc public var pickerEnabled: Bool = true
  @objc public var pickerTint: UIColor?
  @objc public var colorScheme: String = ""
  @objc public var pickerAccessibilityLabel: String = ""
  @objc public var pickerAccessibilityHint: String = ""

  @objc public var onValueChange: ((String) -> Void)?
  @objc public var onPillPress: (() -> Void)?
  @objc public var onEditingChange: ((Bool) -> Void)?
  @objc public var onPickerSize: ((CGSize) -> Void)?

  private var picker: UIDatePicker?
  private var pill: UIButton?
  private var reportedSize: CGSize = .zero

  public override init(frame: CGRect) {
    super.init(frame: frame)
    // Dynamic Type: the pill's title is the body text style, re-resolved when the text size changes (the compact picker
    // follows on its own). The view re-lays out and reports its new size to JS.
    if #available(iOS 17.0, *) {
      registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (view: AstryxDatePickerContentView, _: UITraitCollection) in
        view.contentSizeCategoryDidChange()
      }
    }
  }

  @available(iOS, deprecated: 17.0)
  public override func traitCollectionDidChange(_ previous: UITraitCollection?) {
    super.traitCollectionDidChange(previous)
    if #unavailable(iOS 17.0), previous?.preferredContentSizeCategory != traitCollection.preferredContentSizeCategory {
      contentSizeCategoryDidChange()
    }
  }

  private func contentSizeCategoryDidChange() {
    pill?.setNeedsUpdateConfiguration()
    setNeedsLayout()
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not used")
  }

  /// Back to a fresh view (the Fabric view's `prepareForRecycle`): every property at its default, the picker or pill
  /// gone with it — an open compact-picker editing session ends with the control — and the reported size forgotten, so
  /// the next mount reports it again. A recycled view never shows the previous instance's value, mode or limits.
  @objc public func reset() {
    mode = "date"
    pickerStyle = "compact"
    value = ""
    minimumValue = ""
    maximumValue = ""
    localeIdentifier = ""
    firstWeekday = 0
    minuteInterval = 1
    hourCycle = ""
    pillTitle = ""
    pillIsPlaceholder = false
    pickerEnabled = true
    pickerTint = nil
    colorScheme = ""
    pickerAccessibilityLabel = ""
    pickerAccessibilityHint = ""
    picker?.removeFromSuperview()
    picker = nil
    pill?.removeFromSuperview()
    pill = nil
    reportedSize = .zero
    overrideUserInterfaceStyle = .unspecified
    tintColor = nil
  }

  /// Applies every property (called once per props update).
  @objc public func apply() {
    overrideUserInterfaceStyle = colorScheme == "dark" ? .dark : colorScheme == "light" ? .light : .unspecified
    tintColor = pickerTint
    if pickerStyle == "pill" {
      picker?.removeFromSuperview()
      picker = nil
      applyPill()
    } else {
      pill?.removeFromSuperview()
      pill = nil
      applyPicker()
    }
    setNeedsLayout()
  }

  // MARK: Pill

  private func applyPill() {
    let button: UIButton
    if let pill {
      button = pill
    } else {
      button = UIButton(type: .system)
      button.addAction(UIAction { [weak self] _ in self?.onPillPress?() }, for: .primaryActionTriggered)
      addSubview(button)
      pill = button
    }
    var configuration = UIButton.Configuration.gray()
    configuration.cornerStyle = .medium
    configuration.baseBackgroundColor = .tertiarySystemFill
    configuration.baseForegroundColor = pillIsPlaceholder ? .secondaryLabel : .label
    configuration.contentInsets = NSDirectionalEdgeInsets(top: 6, leading: 11, bottom: 6, trailing: 11)
    configuration.titleLineBreakMode = .byTruncatingTail
    configuration.title = pillTitle
    // Resolved on every configuration update (text-size changes included), from the button's own traits.
    configuration.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { [weak button] incoming in
      var attributes = incoming
      attributes.font = UIFont.preferredFont(forTextStyle: .body, compatibleWith: button?.traitCollection)
      return attributes
    }
    button.configuration = configuration
    button.isEnabled = pickerEnabled
    button.accessibilityLabel = pickerAccessibilityLabel.isEmpty ? nil : pickerAccessibilityLabel
    button.accessibilityValue = pillIsPlaceholder ? nil : pillTitle
    button.accessibilityHint = pickerAccessibilityHint.isEmpty ? nil : pickerAccessibilityHint
  }

  // MARK: Picker

  private var gregorian: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    calendar.locale = resolvedLocale
    if (1...7).contains(firstWeekday) { calendar.firstWeekday = firstWeekday }
    return calendar
  }

  private var resolvedLocale: Locale {
    let base = localeIdentifier.isEmpty ? Locale.current : Locale(identifier: localeIdentifier)
    guard #available(iOS 16.0, *), !hourCycle.isEmpty else { return base }
    var components = Locale.Components(locale: base)
    components.hourCycle = hourCycle == "h12" ? .oneToTwelve : .zeroToTwentyThree
    return Locale(components: components)
  }

  private var datePickerMode: UIDatePicker.Mode {
    switch mode {
    case "time": return .time
    case "dateAndTime": return .dateAndTime
    default: return .date
    }
  }

  private var datePickerStyle: UIDatePickerStyle {
    switch pickerStyle {
    case "inline": return .inline
    case "wheels": return .wheels
    default: return .compact
    }
  }

  private func applyPicker() {
    let control: UIDatePicker
    if let picker {
      control = picker
    } else {
      control = UIDatePicker()
      control.addAction(UIAction { [weak self] _ in self?.valueChanged() }, for: .valueChanged)
      control.addAction(UIAction { [weak self] _ in self?.onEditingChange?(true) }, for: .editingDidBegin)
      control.addAction(UIAction { [weak self] _ in self?.onEditingChange?(false) }, for: .editingDidEnd)
      addSubview(control)
      picker = control
    }
    let calendar = gregorian
    control.datePickerMode = datePickerMode
    if control.preferredDatePickerStyle != datePickerStyle { control.preferredDatePickerStyle = datePickerStyle }
    // A compact UIDatePicker draws its pill(s) at the trailing edge of its frame and reports no intrinsic width; leading
    // content alignment puts them where the field's words would start (it follows right-to-left).
    control.contentHorizontalAlignment = .leading
    control.calendar = calendar
    control.locale = resolvedLocale
    control.timeZone = .current
    control.minuteInterval = (1...30).contains(minuteInterval) && 60 % minuteInterval == 0 ? minuteInterval : 1
    control.minimumDate = date(from: minimumValue, calendar: calendar)
    control.maximumDate = date(from: maximumValue, calendar: calendar)
    if let date = date(from: value, calendar: calendar), date != control.date { control.setDate(date, animated: false) }
    control.isEnabled = pickerEnabled
    control.accessibilityLabel = pickerAccessibilityLabel.isEmpty ? nil : pickerAccessibilityLabel
    control.accessibilityHint = pickerAccessibilityHint.isEmpty ? nil : pickerAccessibilityHint
  }

  private func valueChanged() {
    guard let picker else { return }
    let iso = isoString(from: picker.date, calendar: gregorian)
    value = iso
    onValueChange?(iso)
  }

  // MARK: ISO wall-clock values

  /// `YYYY-MM-DD`, `HH:MM[:SS]` or `YYYY-MM-DDTHH:MM[:SS]` as a date in `calendar` (its time zone is the device's).
  func date(from iso: String, calendar: Calendar) -> Date? {
    let trimmed = iso.trimmingCharacters(in: .whitespaces)
    guard !trimmed.isEmpty else { return nil }
    var components = DateComponents()
    let parts = trimmed.split(separator: "T", omittingEmptySubsequences: false).map(String.init)
    var datePart: String?
    var timePart: String?
    switch mode {
    case "time": timePart = parts.last
    case "dateAndTime":
      datePart = parts.first
      timePart = parts.count > 1 ? parts[1] : nil
    default: datePart = parts.first
    }
    if let datePart {
      let fields = datePart.split(separator: "-").compactMap { Int($0) }
      guard fields.count == 3 else { return nil }
      components.year = fields[0]
      components.month = fields[1]
      components.day = fields[2]
    } else {
      let today = calendar.dateComponents([.year, .month, .day], from: Date())
      components.year = today.year
      components.month = today.month
      components.day = today.day
    }
    if let timePart {
      let fields = timePart.split(separator: ":").compactMap { Int($0) }
      guard fields.count >= 2 else { return nil }
      components.hour = fields[0]
      components.minute = fields[1]
      components.second = fields.count > 2 ? fields[2] : 0
    } else {
      components.hour = 12
    }
    return calendar.date(from: components)
  }

  func isoString(from date: Date, calendar: Calendar) -> String {
    let c = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: date)
    let day = String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    let time = String(format: "%02d:%02d", c.hour ?? 0, c.minute ?? 0)
    switch mode {
    case "time": return time
    case "dateAndTime": return "\(day)T\(time)"
    default: return day
    }
  }

  // MARK: Layout

  public override func layoutSubviews() {
    super.layoutSubviews()
    guard let content: UIView = picker ?? pill else { return }
    let fullWidth = pickerStyle == "inline" || pickerStyle == "wheels"
    // The pill button takes its intrinsic size at the leading edge; the compact picker (no intrinsic width; it aligns its
    // pills by contentHorizontalAlignment), the inline calendar and the wheels fill the width.
    let fitting: CGSize
    if fullWidth {
      fitting = content.systemLayoutSizeFitting(
        CGSize(width: bounds.width, height: UIView.layoutFittingCompressedSize.height),
        withHorizontalFittingPriority: .required,
        verticalFittingPriority: .fittingSizeLevel)
    } else if content === pill {
      fitting = content.intrinsicContentSize
    } else {
      // The compact picker's compressed fitting size is its pill(s): reported so the JS side can give the view that
      // minimum width (a shrink-wrapping parent would otherwise squeeze it).
      fitting = content.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
    }
    let width = fullWidth || content !== pill ? bounds.width : min(fitting.width, bounds.width)
    let isRTL = effectiveUserInterfaceLayoutDirection == .rightToLeft
    let x = isRTL ? bounds.width - width : 0
    content.frame = CGRect(x: x, y: max(0, (bounds.height - fitting.height) / 2), width: width, height: fitting.height)
    let size = CGSize(width: ceil(fitting.width), height: ceil(fitting.height))
    if size != reportedSize, size.height > 0 {
      reportedSize = size
      onPickerSize?(size)
    }
  }
}

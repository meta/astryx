// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxImageMarkupPresenter: the UIKit half of the image markup TurboModule (AstryxImageMarkup.mm). The module reaches
// the class by name through AstryxImageMarkupPresenting.h, which declares every @objc member here (the XCTest
// AstryxSwiftBridgeTests holds the two together), so no generated -Swift.h crosses a build target. PencilKit is not
// imported here (Swift would link it into every app's launch): AstryxPencilKitBridge.mm loads it at the first markup and
// this file reaches it through AstryxPencilKitBridging below.
//
// The flow mirrors a native reference app's Mark up screen (MarkupScreen.swift, opened from ViewerScreen.swift as a
// full-screen cover):
//   - presented full screen in a navigation controller titled "Mark up" (inline title); no swipe to dismiss;
//   - the image fitted inside the safe area with its aspect kept, centred, on the system background; a PKCanvasView
//     over exactly the image's frame (transparent; finger and Pencil both draw; no zoom: the canvas keeps its 1…1 scale);
//   - the system tool picker (PKToolPicker: pen, marker, eraser, ruler, colours, undo and redo), shown with the canvas
//     first responder; the default tool is a red pen, 6 points wide;
//   - × (leading): no strokes → closes; strokes → the confirmation "Discard your markup?" (Discard, destructive; Keep
//     marking up, cancel). Save (trailing, bold): off until something is drawn; while saving, a spinner;
//   - Save flattens the strokes onto the image at the image's own pixel size (scale 1, transparent background, the
//     strokes drawn at pixels ÷ canvas points) and encodes it in the source's format: PNG (alpha kept) or JPEG at
//     quality 0.9; off the main queue; the module writes the bytes; then the flow closes. The new file carries no
//     metadata (no EXIF, GPS or orientation tag: the orientation is drawn into the pixels), and a JPEG is re-encoded, so
//     marking up the same JPEG again and again loses a little each time, as the reference does. A failed write keeps the flow
//     open with a one-line strip at the bottom, as the reference does for a failed save.
// The completion runs exactly once, on the main queue, after the flow has closed (or at once when it cannot open).
import ImageIO
import UIKit

/// AstryxPencilKitBridge.mm's members (the class is reached by name; the selectors are its methods'). PencilKit's objects
/// cross as plain objects: the canvas (a PKCanvasView), the picker (PKToolPicker), tools and drawings.
@objc private protocol AstryxPencilKitBridging: NSObjectProtocol {
  var isAvailable: Bool { get }
  func canvasView() -> UIView?
  func toolPicker() -> NSObject?
  @objc(penWithColor:width:) func pen(color: UIColor, width: CGFloat) -> NSObject?
  @objc(setTool:onCanvas:) func setTool(_ tool: NSObject, onCanvas canvas: UIView)
  @objc(setCanvasDelegate:onCanvas:) func setCanvasDelegate(_ delegate: NSObject, onCanvas canvas: UIView)
  @objc(showToolPicker:forCanvas:selectedTool:) func showToolPicker(_ picker: NSObject, forCanvas canvas: UIView, selectedTool tool: NSObject)
  @objc(hideToolPicker:forCanvas:) func hideToolPicker(_ picker: NSObject, forCanvas canvas: UIView)
  @objc(drawingOfCanvas:) func drawing(ofCanvas canvas: UIView) -> NSObject
  @objc(strokeCountOfDrawing:) func strokeCount(ofDrawing drawing: NSObject) -> Int
  @objc(imageOfDrawing:rect:scale:) func image(ofDrawing drawing: NSObject, rect: CGRect, scale: CGFloat) -> UIImage
  @objc(appendStrokeOnCanvas:points:width:duration:) func appendStroke(onCanvas canvas: UIView, points: [NSValue], width: CGFloat, duration: TimeInterval)
}

/// PencilKit's parts of the markup screen, made once PencilKit is loaded; nil when it cannot be.
private struct AstryxPencilKit {
  let bridge: AstryxPencilKitBridging
  let canvas: UIView
  let picker: NSObject
  let pen: NSObject

  /// AstryxPencilKitBridging's selectors.
  private static let requiredSelectors = [
    "isAvailable", "canvasView", "toolPicker", "penWithColor:width:", "setTool:onCanvas:", "setCanvasDelegate:onCanvas:",
    "showToolPicker:forCanvas:selectedTool:", "hideToolPicker:forCanvas:", "drawingOfCanvas:", "strokeCountOfDrawing:",
    "imageOfDrawing:rect:scale:", "appendStrokeOnCanvas:points:width:duration:",
  ]

  static func make() -> AstryxPencilKit? {
    guard let type = NSClassFromString("AstryxPencilKitBridge") as? NSObject.Type else { return nil }
    let object = type.init()
    // Every member answers before the cast (a missing one would otherwise fail only when called).
    for name in requiredSelectors where !object.responds(to: NSSelectorFromString(name)) { return nil }
    let bridge = unsafeBitCast(object, to: AstryxPencilKitBridging.self)
    guard bridge.isAvailable, let canvas = bridge.canvasView(), let picker = bridge.toolPicker(),
      let pen = bridge.pen(color: .systemRed, width: 6)
    else { return nil }
    return AstryxPencilKit(bridge: bridge, canvas: canvas, picker: picker, pen: pen)
  }
}

@objc(AstryxImageMarkupPresenter)
@MainActor
public final class AstryxImageMarkupPresenter: NSObject {
  public typealias Completion = ([String: Any]) -> Void
  public typealias Writer = (Data, String) -> URL?

  private var completion: Completion?
  /// Bumped by every flow: a load that finishes after its flow was closed (dismissWithoutSaving) is dropped.
  private var flow = 0
  private weak var navigation: AstryxImageMarkupNavigationController?
  private var screen: AstryxImageMarkupViewController? { navigation?.viewControllers.first as? AstryxImageMarkupViewController }

  @objc public var isPresenting: Bool { completion != nil }

  @objc public func present(
    fileURL: URL,
    from presenter: UIViewController,
    write: @escaping Writer,
    completion: @escaping Completion
  ) {
    guard self.completion == nil else {
      completion(Self.failure("busy", "A markup flow is already open"))
      return
    }
    // Held from here: a second call while the image loads is `busy` too.
    self.completion = completion
    flow += 1
    let current = flow
    // The file is read, probed and decoded off the main queue (a large picture would stall it), then presented on main.
    let request = AstryxImageMarkupBox((fileURL, presenter, write))
    DispatchQueue.global(qos: .userInitiated).async {
      let loaded = AstryxImageMarkupBox(Self.load(request.value.0))
      DispatchQueue.main.async { [weak self] in
        guard let self, self.flow == current, self.completion != nil else { return }
        switch loaded.value {
        case .failure(let reason, let message):
          self.finish(Self.failure(reason, message))
        case .image(let image, let format):
          self.show(image: image, format: format, from: request.value.1, write: request.value.2)
        }
      }
    }
  }

  private enum Loaded {
    case image(UIImage, AstryxImageMarkupFormat)
    case failure(String, String)
  }

  /// Reads the file and decodes it (any queue): PNG and JPEG only, by the file's own bytes (ImageIO), not its name.
  nonisolated private static func load(_ fileURL: URL) -> Loaded {
    guard let bytes = try? Data(contentsOf: fileURL), let source = CGImageSourceCreateWithData(bytes as CFData, nil),
      CGImageSourceGetCount(source) > 0
    else { return .failure("unreadable", "No image could be read there") }
    let format: AstryxImageMarkupFormat
    switch CGImageSourceGetType(source) as String? {
    case "public.png": format = .png
    case "public.jpeg": format = .jpeg
    default: return .failure("unsupported-format", "Only PNG and JPEG images can be marked up")
    }
    guard let image = UIImage(data: bytes, scale: 1), image.size.width > 0, image.size.height > 0 else {
      return .failure("unreadable", "The image could not be decoded")
    }
    // Decoded here, off main, rather than at the first draw.
    return .image(image.preparingForDisplay() ?? image, format)
  }

  private func show(image: UIImage, format: AstryxImageMarkupFormat, from presenter: UIViewController, write: @escaping Writer) {
    guard presenter.viewIfLoaded?.window != nil else {
      finish(Self.failure("no-window", "The surface left the screen while the image loaded"))
      return
    }
    guard let kit = AstryxPencilKit.make() else {
      finish(Self.failure("error", "PencilKit could not be loaded"))
      return
    }
    let screen = AstryxImageMarkupViewController(image: image, format: format, write: write, kit: kit)
    screen.onFinish = { [weak self] result in self?.finish(result) }
    let navigation = AstryxImageMarkupNavigationController(rootViewController: screen)
    navigation.modalPresentationStyle = .fullScreen
    navigation.isModalInPresentation = true
    // A dismissal the flow did not ask for (the app dismissed its presenter): `cancelled`. The flow's own closes clear
    // `onFinish` before they dismiss, so they answer through it instead.
    navigation.onGone = { [weak self, weak screen] in
      guard let screen, screen.onFinish != nil else { return }
      screen.onFinish = nil
      self?.finish(Self.cancelled())
    }
    self.navigation = navigation
    presenter.present(navigation, animated: true)
  }

  @objc public func dismissWithoutSaving() {
    guard completion != nil else { return }
    guard let navigation else {
      // Still loading the image: nothing is on screen; the load's answer is dropped (`flow`).
      flow += 1
      finish(Self.cancelled())
      return
    }
    navigation.dismiss(animated: false) { [weak self] in self?.finish(Self.cancelled()) }
  }

  // MARK: What the hosted tests read and drive

  @objc public var strokeCount: Int { screen?.strokeCount ?? 0 }
  @objc public var canSave: Bool { screen?.saveEnabled ?? false }
  @objc public var isConfirmingDiscard: Bool { screen?.confirmation != nil }

  @objc(drawStrokeFrom:to:) public func drawStroke(from start: CGPoint, to end: CGPoint) -> Bool {
    guard let screen else { return false }
    return screen.drawStroke(from: start, to: end)
  }

  @objc public func pressClose() { screen?.close() }
  @objc public func pressSave() { screen?.save() }

  @objc public func answerDiscard(_ discard: Bool) {
    guard let screen, let alert = screen.confirmation else { return }
    alert.dismiss(animated: false) {
      if discard { screen.discard() }
    }
  }

  // MARK: Results

  private func finish(_ result: [String: Any]) {
    guard let completion else { return }
    self.completion = nil
    completion(result)
  }

  static func cancelled() -> [String: Any] {
    ["status": "cancelled", "reason": "cancelled", "message": "", "uri": "", "width": 0, "height": 0, "contentType": ""]
  }

  static func failure(_ reason: String, _ message: String) -> [String: Any] {
    ["status": "error", "reason": reason, "message": message, "uri": "", "width": 0, "height": 0, "contentType": ""]
  }
}

enum AstryxImageMarkupFormat {
  case png, jpeg

  var contentType: String { self == .png ? "image/png" : "image/jpeg" }
  var fileExtension: String { self == .png ? "png" : "jpg" }
}

/// Tells the presenter when the flow leaves the screen by any route (a dismissal it did not ask for answers `cancelled`).
final class AstryxImageMarkupNavigationController: UINavigationController {
  var onGone: (() -> Void)?

  override func viewDidDisappear(_ animated: Bool) {
    super.viewDidDisappear(animated)
    if isBeingDismissed || presentingViewController == nil { onGone?() }
  }
}

/// Carries a value the compiler cannot prove Sendable across one hop to a background queue and back.
private final class AstryxImageMarkupBox<Value>: @unchecked Sendable {
  let value: Value
  init(_ value: Value) { self.value = value }
}

final class AstryxImageMarkupViewController: UIViewController {
  let image: UIImage
  let format: AstryxImageMarkupFormat
  let write: AstryxImageMarkupPresenter.Writer
  var onFinish: (([String: Any]) -> Void)?

  private let kit: AstryxPencilKit
  /// A PKCanvasView (AstryxPencilKitBridge).
  var canvas: UIView { kit.canvas }
  private let imageView = UIImageView()
  /// A PKToolPicker.
  private var picker: NSObject { kit.picker }
  private let errorStrip = UILabel()
  private var saving = false
  private lazy var closeItem: UIBarButtonItem = {
    let item = UIBarButtonItem(image: UIImage(systemName: "xmark"), style: .plain, target: self, action: #selector(closeTapped))
    item.accessibilityLabel = "Close"
    item.accessibilityIdentifier = "markup-close"
    return item
  }()
  private lazy var saveItem: UIBarButtonItem = {
    let item = UIBarButtonItem(title: "Save", style: .done, target: self, action: #selector(saveTapped))
    item.accessibilityIdentifier = "markup-save"
    return item
  }()

  var strokeCount: Int { kit.bridge.strokeCount(ofDrawing: kit.bridge.drawing(ofCanvas: canvas)) }
  var saveEnabled: Bool { !saving && strokeCount > 0 }
  /// The discard confirmation while it is up.
  var confirmation: UIAlertController? { (navigationController?.presentedViewController ?? presentedViewController) as? UIAlertController }

  fileprivate init(image: UIImage, format: AstryxImageMarkupFormat, write: @escaping AstryxImageMarkupPresenter.Writer, kit: AstryxPencilKit) {
    self.image = image
    self.format = format
    self.write = write
    self.kit = kit
    super.init(nibName: nil, bundle: nil)
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

  override func viewDidLoad() {
    super.viewDidLoad()
    title = "Mark up"
    navigationItem.largeTitleDisplayMode = .never
    navigationItem.leftBarButtonItem = closeItem
    navigationItem.rightBarButtonItem = saveItem
    view.backgroundColor = .systemBackground
    view.accessibilityIdentifier = "markup-screen"

    imageView.image = image
    imageView.contentMode = .scaleToFill
    imageView.isAccessibilityElement = true
    imageView.accessibilityLabel = "The image to mark up"
    view.addSubview(imageView)

    // Any input draws (AstryxPencilKitBridge's canvas: finger and Pencil).
    canvas.backgroundColor = .clear
    canvas.isOpaque = false
    let pen = kit.pen
    kit.bridge.setTool(pen, onCanvas: canvas)
    kit.bridge.setCanvasDelegate(self, onCanvas: canvas)
    canvas.accessibilityIdentifier = "markup-canvas"
    view.addSubview(canvas)

    errorStrip.font = .preferredFont(forTextStyle: .footnote)
    errorStrip.adjustsFontForContentSizeCategory = true
    errorStrip.textAlignment = .center
    errorStrip.numberOfLines = 0
    errorStrip.textColor = .label
    errorStrip.backgroundColor = .secondarySystemBackground
    errorStrip.isHidden = true
    view.addSubview(errorStrip)

    // The picker hands its selected tool to the canvas once the canvas is first responder (its own default is a black
    // pen), so the red pen is the picker's selection too.
    kit.bridge.showToolPicker(picker, forCanvas: canvas, selectedTool: pen)
    refreshItems()
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    canvas.becomeFirstResponder()
  }

  override func viewWillDisappear(_ animated: Bool) {
    super.viewWillDisappear(animated)
    if isBeingDismissed || navigationController?.isBeingDismissed == true {
      kit.bridge.hideToolPicker(picker, forCanvas: canvas)
    }
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    let safe = view.bounds.inset(by: view.safeAreaInsets)
    var space = safe
    if !errorStrip.isHidden {
      let height = errorStrip.sizeThatFits(CGSize(width: safe.width - 24, height: .greatestFiniteMagnitude)).height + 24
      errorStrip.frame = CGRect(x: safe.minX, y: safe.maxY - height, width: safe.width, height: height)
      space.size.height -= height
    }
    let fitted = Self.fit(image.size, in: space.size)
    let frame = CGRect(x: space.midX - fitted.width / 2, y: space.midY - fitted.height / 2, width: fitted.width, height: fitted.height).integral
    imageView.frame = frame
    canvas.frame = frame
  }

  /// The image's size fitted inside the space with its aspect kept.
  static func fit(_ size: CGSize, in space: CGSize) -> CGSize {
    guard size.width > 0, size.height > 0, space.width > 0, space.height > 0 else { return .zero }
    let scale = min(space.width / size.width, space.height / size.height)
    return CGSize(width: size.width * scale, height: size.height * scale)
  }

  /// The image with the strokes drawn on it, at the image's own pixel size.
  fileprivate static func flatten(_ image: UIImage, drawing: NSObject, canvasSize: CGSize, kit: AstryxPencilKit) -> UIImage {
    let pixels = CGSize(width: (image.size.width * image.scale).rounded(), height: (image.size.height * image.scale).rounded())
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = false
    return UIGraphicsImageRenderer(size: pixels, format: format).image { _ in
      image.draw(in: CGRect(origin: .zero, size: pixels))
      guard canvasSize.width > 0, canvasSize.height > 0 else { return }
      // The ink's own colours: PencilKit adapts ink to the current appearance (dark mode lightens dark ink), and the
      // saved picture is not shown in an appearance, so it is drawn in light.
      var strokes = UIImage()
      UITraitCollection(userInterfaceStyle: .light).performAsCurrent {
        strokes = kit.bridge.image(ofDrawing: drawing, rect: CGRect(origin: .zero, size: canvasSize), scale: pixels.width / canvasSize.width)
      }
      strokes.draw(in: CGRect(origin: .zero, size: pixels))
    }
  }

  // MARK: Actions

  @objc private func closeTapped() { close() }
  @objc private func saveTapped() { save() }

  func close() {
    guard !saving else { return }
    if strokeCount == 0 {
      discard()
      return
    }
    let alert = UIAlertController(title: "Discard your markup?", message: nil, preferredStyle: .actionSheet)
    alert.addAction(UIAlertAction(title: "Discard", style: .destructive) { [weak self] _ in self?.discard() })
    alert.addAction(UIAlertAction(title: "Keep marking up", style: .cancel))
    alert.popoverPresentationController?.barButtonItem = closeItem
    present(alert, animated: true)
  }

  func discard() {
    let finish = onFinish
    onFinish = nil
    dismissFlow { finish?(AstryxImageMarkupPresenter.cancelled()) }
  }

  func save() {
    guard saveEnabled else { return }
    saving = true
    refreshItems()
    let flattened = Self.flatten(image, drawing: kit.bridge.drawing(ofCanvas: canvas), canvasSize: canvas.bounds.size, kit: kit)
    let format = format
    let box = AstryxImageMarkupBox((flattened, write))
    DispatchQueue.global(qos: .userInitiated).async {
      let (picture, write) = box.value
      let bytes: Data? = format == .png ? picture.pngData() : picture.jpegData(compressionQuality: 0.9)
      let url = bytes.flatMap { write($0, format.fileExtension) }
      let width = Int((picture.size.width * picture.scale).rounded())
      let height = Int((picture.size.height * picture.scale).rounded())
      let answer = AstryxImageMarkupBox(url)
      DispatchQueue.main.async { [weak self] in
        self?.saved(answer.value, width: width, height: height)
      }
    }
  }

  private func saved(_ url: URL?, width: Int, height: Int) {
    saving = false
    guard let url else {
      errorStrip.text = "It couldn't be saved. Try again."
      errorStrip.isHidden = false
      view.setNeedsLayout()
      refreshItems()
      return
    }
    let result: [String: Any] = [
      "status": "ok", "reason": "", "message": "", "uri": url.absoluteString, "width": width, "height": height, "contentType": format.contentType,
    ]
    let finish = onFinish
    onFinish = nil
    dismissFlow { finish?(result) }
  }

  private func dismissFlow(_ then: @escaping () -> Void) {
    kit.bridge.hideToolPicker(picker, forCanvas: canvas)
    guard let navigation = navigationController, navigation.presentingViewController != nil else {
      then()
      return
    }
    navigation.dismiss(animated: true, completion: then)
  }

  /// One pen stroke in the canvas's current tool colour from `start` to `end` (unit coordinates of the image frame).
  func drawStroke(from start: CGPoint, to end: CGPoint) -> Bool {
    view.layoutIfNeeded()
    let size = canvas.bounds.size
    guard size.width > 0, size.height > 0 else { return false }
    let a = CGPoint(x: start.x * size.width, y: start.y * size.height)
    let b = CGPoint(x: end.x * size.width, y: end.y * size.height)
    let steps = 24
    let points = (0...steps).map { i -> NSValue in
      let t = CGFloat(i) / CGFloat(steps)
      return NSValue(cgPoint: CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t))
    }
    // In the canvas's current ink (a red pen otherwise), 6 points wide, over 0.25 s.
    kit.bridge.appendStroke(onCanvas: canvas, points: points, width: 6, duration: 0.25)
    refreshItems()
    return true
  }

  // MARK: PKCanvasViewDelegate (AstryxPencilKitBridge declares the conformance when it sets the delegate)

  @objc(canvasViewDrawingDidChange:) func canvasViewDrawingDidChange(_ canvasView: UIView) {
    refreshItems()
  }

  private func refreshItems() {
    if saving {
      let spinner = UIActivityIndicatorView(style: .medium)
      spinner.accessibilityLabel = "Saving"
      spinner.startAnimating()
      navigationItem.rightBarButtonItem = UIBarButtonItem(customView: spinner)
    } else {
      navigationItem.rightBarButtonItem = saveItem
      saveItem.isEnabled = strokeCount > 0
    }
    closeItem.isEnabled = !saving
  }
}

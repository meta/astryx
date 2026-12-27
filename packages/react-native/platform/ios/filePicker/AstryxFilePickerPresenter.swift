// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFilePickerPresenter: the UIKit half of the file picker TurboModule (AstryxFilePicker.mm). Swift: PHPicker, UTType and the async item-provider loading read best in Swift. The
// module reaches the class by name through AstryxFilePickerPresenting.h, which declares every @objc member here (the
// XCTest AstryxSwiftBridgeTests holds the two together), so no generated -Swift.h crosses a build target.
//
// Sources, presented from the top-most view controller:
//   photos  PHPickerViewController (iOS 14+): out of process, no photo library permission; images/videos/both,
//           `selectionLimit` 1, n or 0 (no limit); assets in their most compatible form (HEIC becomes JPEG). The
//           picker closes as soon as the person chooses; the items then load and copy (`onLoading` tells JS). Each
//           item is then written for sharing (feature `media-details`): a photo as an upright JPEG with no location or
//           other camera metadata, a video rewritten without its location metadata (passthrough, no re-encode); its
//           pixel size, length and date travel with it. Items keep the order the person picked them (iOS 15+).
//   camera  UIImagePickerController (.camera), photos only (video would need the microphone purpose string as well),
//           only where a camera exists and the app declares NSCameraUsageDescription (iOS kills an app that opens the
//           camera without it, so a core-only app without the key is never offered the source: `cameraSourceRefusal`,
//           read by the module's `getSources` and answered as `unsupported-source` naming the key by `pick`); camera
//           access asked first; saved as JPEG.
//   files   UIDocumentPickerViewController(forOpeningContentTypes:asCopy: true): UTTypes from the media types
//           (`image/*` → .image, `video/*` → .movie, `audio/*` → .audio, `text/*` → .text, exact types by MIME) and
//           extensions; none → .item. Multiple selection when asked.
// Every file is copied to tmp/AstryxFilePicker/<uuid>/<name> and returned as {uri, name, size, type}; the copies of
// earlier launches are removed before a launch's first pick (`removeEarlierCopies`). A dismissal by
// Cancel or a swipe resolves `cancelled`; the completion runs exactly once, on the main queue.
import AVFoundation
import ImageIO
import PhotosUI
import UIKit
import UniformTypeIdentifiers

@objc(AstryxFilePickerPresenter)
@MainActor
public final class AstryxFilePickerPresenter: NSObject {
  public typealias Completion = ([String: Any]) -> Void

  private var completion: Completion?
  private var onLoading: (() -> Void)?
  private var presented: UIViewController?

  @objc public var isPresenting: Bool { completion != nil }

  /// Why the camera source is not offered here, or nil when it is: no camera (the simulator), or the app does not
  /// declare `NSCameraUsageDescription`. The same answer for `getSources` and `pick`.
  @objc public static func cameraSourceRefusal() -> String? {
    guard UIImagePickerController.isSourceTypeAvailable(.camera) else { return "No camera on this device" }
    let purpose = Bundle.main.object(forInfoDictionaryKey: "NSCameraUsageDescription") as? String
    guard let purpose, !purpose.isEmpty else { return "NSCameraUsageDescription is not declared" }
    return nil
  }

  @objc public func present(
    source: String,
    multiple: Bool,
    limit: Int,
    media: String,
    mimeTypes: [String],
    extensions: [String],
    from presenter: UIViewController,
    onLoading: @escaping () -> Void,
    completion: @escaping Completion
  ) {
    guard self.completion == nil else {
      completion(Self.unavailable("busy"))
      return
    }
    self.completion = completion
    self.onLoading = onLoading
    switch source {
    case "photos":
      presentPhotos(multiple: multiple, limit: limit, media: media, from: presenter)
    case "camera":
      presentCamera(from: presenter)
    case "files":
      presentFiles(multiple: multiple, mimeTypes: mimeTypes, extensions: extensions, from: presenter)
    default:
      finish(Self.unavailable("unsupported-source", message: "Unknown source: \(source)"))
    }
  }

  // MARK: Photos

  private func presentPhotos(multiple: Bool, limit: Int, media: String, from presenter: UIViewController) {
    var configuration = PHPickerConfiguration()
    configuration.selectionLimit = multiple ? max(0, limit) : 1
    configuration.preferredAssetRepresentationMode = .compatible
    if #available(iOS 15.0, *) { configuration.selection = .ordered }
    switch media {
    case "images": configuration.filter = .images
    case "videos": configuration.filter = .videos
    default: configuration.filter = .any(of: [.images, .videos])
    }
    let picker = PHPickerViewController(configuration: configuration)
    picker.delegate = self
    show(picker, from: presenter)
  }

  // MARK: Camera

  private func presentCamera(from presenter: UIViewController) {
    if let refusal = Self.cameraSourceRefusal() {
      finish(Self.unavailable("unsupported-source", message: refusal))
      return
    }
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      showCamera(from: presenter)
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { granted in
        Task { @MainActor in
          if granted {
            self.showCamera(from: presenter)
          } else {
            self.finish(Self.unavailable("permission-denied"))
          }
        }
      }
    case .restricted:
      finish(Self.unavailable("restricted"))
    default:
      finish(Self.unavailable("permission-denied"))
    }
  }

  private func showCamera(from presenter: UIViewController) {
    let picker = UIImagePickerController()
    picker.sourceType = .camera
    picker.mediaTypes = [UTType.image.identifier]
    picker.delegate = self
    show(picker, from: presenter)
  }

  // MARK: Files

  private func presentFiles(multiple: Bool, mimeTypes: [String], extensions: [String], from presenter: UIViewController) {
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: Self.contentTypes(mimeTypes: mimeTypes, extensions: extensions), asCopy: true)
    picker.allowsMultipleSelection = multiple
    picker.delegate = self
    show(picker, from: presenter)
  }

  /// UTTypes for the document picker from `accept`'s media types and extensions; `.item` (any file) when none maps.
  static func contentTypes(mimeTypes: [String], extensions: [String]) -> [UTType] {
    var types: [UTType] = []
    for mime in mimeTypes {
      switch mime {
      case "image/*": types.append(.image)
      case "video/*": types.append(.movie)
      case "audio/*": types.append(.audio)
      case "text/*": types.append(.text)
      case "application/*": types.append(.data)
      default:
        if let type = UTType(mimeType: mime) { types.append(type) }
      }
    }
    for ext in extensions {
      if let type = UTType(filenameExtension: ext) { types.append(type) }
    }
    return types.isEmpty ? [.item] : types
  }

  // MARK: Presentation

  private func show(_ picker: UIViewController, from presenter: UIViewController) {
    presented = picker
    presenter.present(picker, animated: true) {
      // The photo picker and the camera do not report a swipe down to their own delegates: the presentation delegate
      // does. The document picker reports it as a cancel and keeps its own presentation delegate.
      if !(picker is UIDocumentPickerViewController) { picker.presentationController?.delegate = self }
    }
  }

  private func dismissThen(_ result: [String: Any]) {
    let picker = presented
    presented = nil
    if let picker, picker.presentingViewController != nil {
      // Resolve after the dismissal, so the caller can present its own next screen.
      picker.presentingViewController?.dismiss(animated: true) { self.finish(result) }
    } else {
      finish(result)
    }
  }

  private func finish(_ result: [String: Any]) {
    presented = nil
    onLoading = nil
    guard let completion else { return }
    self.completion = nil
    completion(result)
  }

  /// Closes the picker at once, without waiting for the result (the photo picker, before its items load).
  private func dismissNow() {
    let picker = presented
    presented = nil
    if let picker, picker.presentingViewController != nil {
      picker.presentingViewController?.dismiss(animated: true)
    }
  }

  // MARK: Results

  static func unavailable(_ reason: String, message: String = "") -> [String: Any] {
    ["status": "unavailable", "files": [], "reason": reason, "message": resultText(message)]
  }

  /**
   * A result message from platform text, as AstryxResultText (ios/AstryxLogRedaction.mm; its header is private to the
   * pod, so Swift keeps this twin): every URL reduced to `scheme://host[:port]`, every absolute path to `…/<last>`.
   */
  static func resultText(_ text: String) -> String {
    guard !text.isEmpty else { return "" }
    var result = text
    if let urls = try? NSRegularExpression(pattern: "[A-Za-z][A-Za-z0-9+.-]*://[^\\s\"'<>]+") {
      for match in urls.matches(in: result, range: NSRange(result.startIndex..., in: result)).reversed() {
        guard let range = Range(match.range, in: result) else { continue }
        let value = String(result[range])
        guard let separator = value.range(of: "://") else { continue }
        var authority = String(value[separator.upperBound...].prefix { $0 != "/" && $0 != "?" && $0 != "#" })
        if let at = authority.lastIndex(of: "@") { authority = String(authority[authority.index(after: at)...]) }
        result.replaceSubrange(range, with: "\(value[..<separator.lowerBound])://\(authority)")
      }
    }
    if let paths = try? NSRegularExpression(pattern: "(?<![A-Za-z0-9:/.])/(?:[^\\s/\"'<>“”]+/)+([^\\s/\"'<>“”]+)") {
      result = paths.stringByReplacingMatches(in: result, range: NSRange(result.startIndex..., in: result), withTemplate: "…/$1")
    }
    return result
  }

  static func picked(_ files: [[String: Any]]) -> [String: Any] {
    files.isEmpty ? cancelled() : ["status": "picked", "files": files, "reason": "", "message": ""]
  }

  static func cancelled() -> [String: Any] {
    ["status": "cancelled", "files": [], "reason": "", "message": ""]
  }

  nonisolated static var root: URL {
    FileManager.default.temporaryDirectory.appendingPathComponent("AstryxFilePicker", isDirectory: true)
  }

  /// Removes the copies earlier launches left in tmp/AstryxFilePicker (the system purges tmp only when it needs the
  /// space, and a picked video can be large). Called once per process, before its first pick: a copy handed to this
  /// launch's JavaScript is never removed while the app may still read or upload it.
  @objc nonisolated public static func removeEarlierCopies() {
    try? FileManager.default.removeItem(at: root)
  }

  /// A fresh folder under tmp/AstryxFilePicker for one file, so names never collide.
  nonisolated static func destination(named name: String) throws -> URL {
    let folder = root.appendingPathComponent(UUID().uuidString, isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let safe = name.replacingOccurrences(of: "/", with: "-").trimmingCharacters(in: .whitespacesAndNewlines)
    return folder.appendingPathComponent(safe.isEmpty ? "file" : safe, isDirectory: false)
  }

  /// Copies (or moves, for a picker's own temporary copy) a file into our folder and describes it.
  nonisolated static func store(_ source: URL, name: String, move: Bool) throws -> [String: Any] {
    let target = try destination(named: name)
    if move {
      try FileManager.default.moveItem(at: source, to: target)
    } else {
      try FileManager.default.copyItem(at: source, to: target)
    }
    return describe(target)
  }

  nonisolated static func describe(_ url: URL) -> [String: Any] {
    let size = (try? FileManager.default.attributesOfItem(atPath: url.path)[.size] as? NSNumber)?.int64Value ?? -1
    let type = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? ""
    return ["uri": url.absoluteString, "name": url.lastPathComponent, "size": NSNumber(value: size), "type": type]
  }

  /// A picked photo or video written for sharing, with its details (feature `media-details`); the stored copy as it
  /// was, without details, when ImageIO or AVFoundation cannot read it.
  nonisolated static func forSharing(_ file: [String: Any]) async -> [String: Any] {
    guard let uri = file["uri"] as? String, let url = URL(string: uri), let type = UTType(filenameExtension: url.pathExtension) else { return file }
    if type.conforms(to: .movie) { return await videoForSharing(url, file: file) }
    if type.conforms(to: .image) { return imageForSharing(url, file: file) }
    return file
  }

  /// The photo write step for a file already in our folder (AstryxFilePickerPresenting.h; tests reach it here).
  @objc(photoForSharingAtURL:) nonisolated public static func photoForSharing(at url: URL) -> [String: Any] {
    imageForSharing(url, file: describe(url))
  }

  /// An upright JPEG beside the copy, with the copy's name and a `.jpg` extension: no EXIF, GPS or maker metadata (only
  /// the pixels are encoded), the orientation applied. The date taken is read from the copy first.
  nonisolated static func imageForSharing(_ url: URL, file: [String: Any]) -> [String: Any] {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any]
    else { return file }
    let width = (properties[kCGImagePropertyPixelWidth] as? NSNumber)?.doubleValue ?? 0
    let height = (properties[kCGImagePropertyPixelHeight] as? NSNumber)?.doubleValue ?? 0
    let exif = properties[kCGImagePropertyExifDictionary] as? [CFString: Any]
    let taken = (exif?[kCGImagePropertyExifDateTimeOriginal] as? String).flatMap(exifDate)
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceShouldCacheImmediately: true,
      kCGImageSourceThumbnailMaxPixelSize: max(width, height, 1),
    ]
    guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return file }
    let data = NSMutableData()
    guard let destination = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil) else { return file }
    CGImageDestinationAddImage(destination, image, [kCGImageDestinationLossyCompressionQuality: 0.9] as CFDictionary)
    guard CGImageDestinationFinalize(destination) else { return file }
    let target = url.deletingPathExtension().appendingPathExtension("jpg")
    do {
      if target != url { try? FileManager.default.removeItem(at: target) }
      try (data as Data).write(to: target, options: .atomic)
      if target != url { try? FileManager.default.removeItem(at: url) }
    } catch {
      return file
    }
    var described = describe(target)
    described["width"] = NSNumber(value: image.width)
    described["height"] = NSNumber(value: image.height)
    described["duration"] = NSNumber(value: 0)
    if let taken { described["creationDate"] = NSNumber(value: (taken.timeIntervalSince1970 * 1000).rounded()) }
    return described
  }

  /// The video rewritten without location and other identifying metadata (AVFoundation's sharing filter, passthrough:
  /// the samples are not re-encoded), with its length, its displayed pixel size and its creation date.
  nonisolated static func videoForSharing(_ url: URL, file: [String: Any]) async -> [String: Any] {
    let asset = AVURLAsset(url: url)
    var result = file
    if let session = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetPassthrough) {
      let target = url.deletingLastPathComponent().appendingPathComponent(".sharing-\(url.lastPathComponent)")
      try? FileManager.default.removeItem(at: target)
      session.outputURL = target
      session.outputFileType = url.pathExtension.lowercased() == "mp4" ? .mp4 : .mov
      session.metadataItemFilter = .forSharing()
      await session.export()
      if session.status == .completed {
        do {
          _ = try FileManager.default.replaceItemAt(url, withItemAt: target)
          result = describe(url)
        } catch {
          try? FileManager.default.removeItem(at: target)
        }
      } else {
        try? FileManager.default.removeItem(at: target)
      }
    }
    let read = AVURLAsset(url: url)
    if let duration = try? await read.load(.duration), duration.isNumeric {
      result["duration"] = NSNumber(value: duration.seconds)
    }
    if let track = try? await read.loadTracks(withMediaType: .video).first,
      let loaded = try? await track.load(.naturalSize, .preferredTransform)
    {
      let shown = loaded.0.applying(loaded.1)
      result["width"] = NSNumber(value: Double(abs(shown.width)).rounded())
      result["height"] = NSNumber(value: Double(abs(shown.height)).rounded())
    }
    if let item = try? await read.load(.creationDate), let date = try? await item.load(.dateValue) {
      result["creationDate"] = NSNumber(value: (date.timeIntervalSince1970 * 1000).rounded())
    }
    return result
  }

  /// EXIF's `yyyy:MM:dd HH:mm:ss` (local time of the camera).
  nonisolated static func exifDate(_ text: String) -> Date? {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.dateFormat = "yyyy:MM:dd HH:mm:ss"
    return formatter.date(from: text)
  }

  /// `IMG_0042` + the extension of the representation the provider handed over (`jpeg`, `mov`).
  nonisolated static func name(suggested: String?, loaded: URL) -> String {
    let base = (suggested?.isEmpty == false ? suggested! : loaded.deletingPathExtension().lastPathComponent)
    let ext = loaded.pathExtension
    if ext.isEmpty || (base as NSString).pathExtension.lowercased() == ext.lowercased() { return base }
    return "\(base).\(ext)"
  }
}

// MARK: - PHPickerViewControllerDelegate

extension AstryxFilePickerPresenter: PHPickerViewControllerDelegate {
  public func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    guard !results.isEmpty else {
      dismissThen(Self.cancelled())
      return
    }
    // Apple's pattern: close the picker first, then load. A long video can take seconds to load and copy; the field
    // shows itself busy meanwhile (`onLoading`), instead of a picker that looks frozen.
    dismissNow()
    let loading = onLoading
    onLoading = nil
    loading?()
    let group = DispatchGroup()
    var files = [[String: Any]?](repeating: nil, count: results.count)
    var failure: String?
    let lock = NSLock()
    for (index, result) in results.enumerated() {
      let provider = result.itemProvider
      let typeIdentifier = provider.hasItemConformingToTypeIdentifier(UTType.movie.identifier) ? UTType.movie.identifier : UTType.image.identifier
      let suggested = provider.suggestedName
      group.enter()
      provider.loadFileRepresentation(forTypeIdentifier: typeIdentifier) { url, error in
        // The provider deletes `url` when this block returns: copy it now, on the provider's queue.
        defer { group.leave() }
        do {
          guard let url else { throw error ?? CocoaError(.fileReadUnknown) }
          let stored = try Self.store(url, name: Self.name(suggested: suggested, loaded: url), move: false)
          lock.lock()
          files[index] = stored
          lock.unlock()
        } catch {
          lock.lock()
          failure = error.localizedDescription
          lock.unlock()
        }
      }
    }
    group.notify(queue: .main) {
      let stored = files.compactMap { $0 }
      let failed = failure
      Task { @MainActor in
        var picked: [[String: Any]] = []
        for file in stored { picked.append(await Self.forSharing(file)) }
        if picked.isEmpty, let failed {
          self.finish(Self.unavailable("error", message: failed))
        } else {
          self.finish(Self.picked(picked))
        }
      }
    }
  }
}

// MARK: - UIImagePickerControllerDelegate

extension AstryxFilePickerPresenter: UIImagePickerControllerDelegate, UINavigationControllerDelegate {
  public func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
    let stamp: String = {
      let formatter = DateFormatter()
      formatter.locale = Locale(identifier: "en_US_POSIX")
      formatter.dateFormat = "yyyy-MM-dd 'at' HH.mm.ss"
      return formatter.string(from: Date())
    }()
    do {
      if let image = (info[.editedImage] ?? info[.originalImage]) as? UIImage, let data = image.jpegData(compressionQuality: 0.9) {
        let target = try Self.destination(named: "Photo \(stamp).jpg")
        try data.write(to: target, options: .atomic)
        var described = Self.describe(target)
        described["width"] = NSNumber(value: Double(image.size.width * image.scale))
        described["height"] = NSNumber(value: Double(image.size.height * image.scale))
        described["duration"] = NSNumber(value: 0)
        described["creationDate"] = NSNumber(value: (Date().timeIntervalSince1970 * 1000).rounded())
        dismissThen(Self.picked([described]))
      } else {
        dismissThen(Self.unavailable("error", message: "The camera returned no photo."))
      }
    } catch {
      dismissThen(Self.unavailable("error", message: error.localizedDescription))
    }
  }

  public func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
    dismissThen(Self.cancelled())
  }
}

// MARK: - UIDocumentPickerDelegate

extension AstryxFilePickerPresenter: UIDocumentPickerDelegate {
  public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    // `asCopy` copies land in the app's tmp/<bundle>-Inbox; they are ours, so they are moved, not copied again.
    var files: [[String: Any]] = []
    var failure: String?
    for url in urls {
      do {
        files.append(try Self.store(url, name: url.lastPathComponent, move: true))
      } catch {
        failure = error.localizedDescription
      }
    }
    // The document picker dismisses itself before calling its delegate.
    presented = nil
    if files.isEmpty, let failure {
      finish(Self.unavailable("error", message: failure))
    } else {
      finish(Self.picked(files))
    }
  }

  public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    presented = nil
    finish(Self.cancelled())
  }
}

// MARK: - UIAdaptivePresentationControllerDelegate

extension AstryxFilePickerPresenter: UIAdaptivePresentationControllerDelegate {
  public func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    // A swipe down: the picker is gone without calling its own delegate.
    finish(Self.cancelled())
  }
}

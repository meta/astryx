// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Codes in a still image on Android (src/specs/NativeAstryxBarcode.ts has the contract),
// with ZXing — the camera view's decoder (com.google.zxing:core, already a dependency; no Google Play services).
//
// The image is read through the ContentResolver (`content://` grants such as the photo picker's, and `file://`),
// decoded at most MAX_SIDE pixels on its long side (inSampleSize) and turned upright from its EXIF orientation. ZXing
// then looks for every code of the requested types: QR codes through QRCodeMultiReader (several per image), other types
// through GenericMultipleBarcodeReader; each pass tries the hybrid binarizer and then the global histogram one (a photo
// of a screen often needs the second), with TRY_HARDER. Boxes are the bounds of ZXing's result points, grown for QR
// codes (finder-pattern centres) as the camera path does, in upright pixels of the image as decoded, scaled back to the
// image's full upright size.
//
// A Preview project's runtime asks the Preview boundary first: the decoder is camera-class (the policy's `camera`
// bucket), so `decodeImage` passes the camera's consent through core's
// AstryxCapabilityGate as AstryxPermissionsWork does, and a refusal resolves `not-allowed`. The app's own runtime, and
// every runtime in an app without a policy, pass straight through.
package org.astryx.platform.camera

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxBarcodeSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.seam.AstryxBarcodeSeamDecodeImageRequest
import org.astryx.platform.seam.AstryxBarcodeModule as BarcodeSeam

/** Public: the React Native module `AstryxBarcode`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxBarcodeModule(reactContext: ReactApplicationContext) : NativeAstryxBarcodeSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxBarcodeWork): decodes codes in an image. */
  private val work = AstryxBarcodeWork(AstryxReactModuleHost(reactContext))

  /** The engine-neutral seam (the generated `AstryxBarcodeModule` interface). */
  internal val seam: BarcodeSeam = work

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxBarcode.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun isSupported(): Boolean = seam.isSupported()

  // Non-string type names are dropped.
  override fun decodeImage(request: ReadableMap, promise: Promise): Unit =
      seam.decodeImage(
          AstryxBarcodeSeamDecodeImageRequest(uri = request.getString("uri") ?: "", types = request.getArray("types")?.toArrayList()?.mapNotNull { it as? String } ?: emptyList()),
          SeamGlue.promise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putArray(
                  "codes",
                  Arguments.createArray().apply {
                    r.codes.forEach { code ->
                      pushMap(
                          Arguments.createMap().apply {
                            putString("type", code.type)
                            putString("value", code.value)
                            putDouble("x", code.x)
                            putDouble("y", code.y)
                            putDouble("width", code.width)
                            putDouble("height", code.height)
                          })
                    }
                  })
              putDouble("imageWidth", r.imageWidth)
              putDouble("imageHeight", r.imageHeight)
              putString("reason", r.reason)
              putString("message", r.message)
            }
          })

  override fun invalidate() {
    work.invalidate()
    super.invalidate()
  }

  internal companion object {
    const val MODULE_VERSION = AstryxBarcodeWork.MODULE_VERSION
    const val NAME = "AstryxBarcode"
  }
}

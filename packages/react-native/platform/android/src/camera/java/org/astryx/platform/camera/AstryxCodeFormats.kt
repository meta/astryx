// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.camera

import com.google.zxing.BarcodeFormat

/**
 * The code type names the platform speaks (`qr`, `ean13`, …; the JS `CODE_TYPES`) and their ZXing formats, shared by
 * the image decoder here (AstryxBarcodeModule.kt) and the live detection (CodeAnalyzer.kt), both in the camera package.
 */
internal object AstryxCodeFormats {
  /** How far a QR quad through its finder-pattern centres grows to reach the code's outer edge (an estimate). */
  const val QR_FINDER_GROWTH = 1.25f

  @JvmField
  val FORMATS: Map<String, BarcodeFormat> =
      mapOf(
          "qr" to BarcodeFormat.QR_CODE,
          "ean13" to BarcodeFormat.EAN_13,
          "ean8" to BarcodeFormat.EAN_8,
          "upce" to BarcodeFormat.UPC_E,
          "code128" to BarcodeFormat.CODE_128,
          "code39" to BarcodeFormat.CODE_39,
          "code93" to BarcodeFormat.CODE_93,
          "itf14" to BarcodeFormat.ITF,
          "codabar" to BarcodeFormat.CODABAR,
          "pdf417" to BarcodeFormat.PDF_417,
          "aztec" to BarcodeFormat.AZTEC,
          "datamatrix" to BarcodeFormat.DATA_MATRIX,
      )

  @JvmField val NAMES: Map<BarcodeFormat, String> = FORMATS.entries.associate { (name, format) -> format to name }
}

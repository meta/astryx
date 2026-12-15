// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the permission states (AstryxPermissionsWork.classify). The prompt itself is emulator evidence.
package org.astryx.platform.permissions

import org.junit.Assert.assertEquals
import org.junit.Test

class AstryxPermissionsWorkTest {
  @Test
  fun theCameraIsNotDeclaredUnlessTheManifestAsksForIt() {
    org.junit.Assert.assertEquals("not-declared", AstryxPermissionsWork.NOT_DECLARED)
    org.junit.Assert.assertFalse(AstryxPermissionsWork.declares(null, "android.permission.CAMERA"))
    org.junit.Assert.assertFalse(AstryxPermissionsWork.declares(arrayOf("android.permission.INTERNET"), "android.permission.CAMERA"))
    org.junit.Assert.assertTrue(AstryxPermissionsWork.declares(arrayOf("android.permission.INTERNET", "android.permission.CAMERA"), "android.permission.CAMERA"))
  }

  @Test
  fun statesFromThePlatformsAnswers() {
    assertEquals("granted", AstryxPermissionsWork.classify(granted = true, rationale = false, askedBefore = true))
    assertEquals("undetermined", AstryxPermissionsWork.classify(granted = false, rationale = false, askedBefore = false))
    assertEquals("denied", AstryxPermissionsWork.classify(granted = false, rationale = true, askedBefore = true))
    assertEquals("blocked", AstryxPermissionsWork.classify(granted = false, rationale = false, askedBefore = true))
  }

  @Test
  fun theKnownPermissionsAndTheirEntries() {
    assertEquals(AstryxPermissionKind.CAMERA, AstryxPermissionKind.fromWire("camera"))
    assertEquals(AstryxPermissionKind.MICROPHONE, AstryxPermissionKind.fromWire("microphone"))
    org.junit.Assert.assertNull(AstryxPermissionKind.fromWire("location"))
    assertEquals("android.permission.RECORD_AUDIO", AstryxPermissionKind.MICROPHONE.permission)
    assertEquals("android.hardware.microphone", AstryxPermissionKind.MICROPHONE.feature)
    // Each permission keeps its own "asked before" flag; the camera's keeps its old key.
    assertEquals("asked.camera", AstryxPermissionKind.CAMERA.askedKey)
    assertEquals("asked.microphone", AstryxPermissionKind.MICROPHONE.askedKey)
  }
}

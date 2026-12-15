// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.images

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The app image pipeline's set-up rule (core): on by default, the manifest meta-data opt-out, the pre-move key for one minor. */
class AstryxImagePipelineTest {
  @Test
  fun setsUpUnlessTheMetaDataOptsOut() {
    assertTrue(AstryxImagePipeline.setsUp { null })
    assertTrue(AstryxImagePipeline.setsUp { key -> if (key == AstryxImagePipeline.META_DATA) "on" else null })
    assertFalse(AstryxImagePipeline.setsUp { key -> if (key == AstryxImagePipeline.META_DATA) "disabled" else null })
    assertFalse(AstryxImagePipeline.setsUp { key -> if (key == AstryxImagePipeline.META_DATA) " Disabled " else null })
  }

  @Test
  fun theKeyBeforeTheMoveOptsOutForOneMinor() {
    assertEquals("org.astryx.platform.preview.imagePipeline", AstryxImagePipeline.previousMetaData)
    assertFalse(AstryxImagePipeline.setsUp { key -> if (key == AstryxImagePipeline.previousMetaData) "disabled" else null })
    assertTrue(AstryxImagePipeline.setsUp { key -> if (key == AstryxImagePipeline.previousMetaData) "on" else null })
  }
}

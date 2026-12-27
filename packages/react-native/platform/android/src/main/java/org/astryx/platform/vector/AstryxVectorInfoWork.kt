// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxVectorInfo's work behind its native seam (the generated AstryxVectorInfoModule
// interface), with no engine type: the contract revision (1, revision epoch 1). A binary of this package reads every
// VectorScene wire version this package's JavaScript writes (SCENE_VERSION, the highest).
package org.astryx.platform.vector

import org.astryx.platform.seam.AstryxVectorInfoSeamConstants
import org.astryx.platform.seam.AstryxVectorInfoModule as VectorInfoSeam

/** AstryxVectorInfo's work as its native seam: any engine reads it with typed values. */
internal class AstryxVectorInfoWork : VectorInfoSeam {
  override fun constants(): AstryxVectorInfoSeamConstants = AstryxVectorInfoSeamConstants(version = MODULE_VERSION.toDouble())

  internal companion object {
    const val MODULE_VERSION = 1

    /** The highest VectorScene wire version AstryxVectorView reads. */
    const val SCENE_VERSION = 2
  }
}

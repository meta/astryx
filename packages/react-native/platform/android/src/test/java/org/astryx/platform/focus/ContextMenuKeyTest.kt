// Copyright (c) Meta Platforms, Inc. and affiliates.

// ContextMenuKey's per-window key state lives in ForwardFocusOrder's process-wide `installed` map (one per window root,
// weakly keyed): it must hold no view, or the root it is keyed by could never go.
package org.astryx.platform.focus

import android.view.View
import java.lang.ref.Reference
import org.junit.Assert.assertTrue
import org.junit.Test

class ContextMenuKeyTest {
  @Test
  fun theWindowKeyStateHoldsNoView() {
    val fields = ContextMenuKey.WindowKeys::class.java.declaredFields.filterNot { it.isSynthetic }
    val holding = fields.filter { View::class.java.isAssignableFrom(it.type) || Reference::class.java.isAssignableFrom(it.type) || it.type == Any::class.java }
    assertTrue("WindowKeys holds no view (fields: ${fields.map { "${it.name}: ${it.type.simpleName}" }})", holding.isEmpty())
    assertTrue("WindowKeys is made with no view", ContextMenuKey.WindowKeys::class.java.constructors.all { it.parameterCount == 0 })
  }
}

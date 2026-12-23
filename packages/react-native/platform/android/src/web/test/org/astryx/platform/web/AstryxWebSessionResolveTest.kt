// Copyright (c) Meta Platforms, Inc. and affiliates.

// A view keeps the registered session it loaded with after AstryxWebSessions.remove (the spec's lifecycle): the record
// is resolved once per sessionId value, so a later prop change does not blank the page.
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AstryxWebSessionResolveTest {
  @Test
  fun removeAfterLoadThenAPropChangeKeepsTheSession() {
    val registry = mutableMapOf("s1" to "record-1")
    val lookup = { id: String -> registry[id] }
    val first = AstryxWebSessionRegistry.resolve("s1", null, null, lookup)
    assertEquals("record-1", first)
    registry.remove("s1") // AstryxWebSessions.remove after the view loaded
    assertEquals("record-1", AstryxWebSessionRegistry.resolve("s1", "s1", first, lookup)) // a later prop update
    assertNull(AstryxWebSessionRegistry.resolve("s2", "s1", first, lookup)) // another id: looked up, unknown
    assertNull(AstryxWebSessionRegistry.resolve("s1", null, null, lookup)) // a new view naming the removed id
    assertNull(AstryxWebSessionRegistry.resolve(null, "s1", first, lookup))
  }
}

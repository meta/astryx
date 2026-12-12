// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM test of the web message sender (revision 11): the serialized origin a message event carries, from the engine's
// source origin — never a path or a page-supplied string — and the opaque case.
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Test

class AstryxWebMessageSenderTest {
  @Test
  fun theEnginesSourceOriginIsSerializedAsSchemeHostAndANonDefaultPort() {
    assertEquals("https://vhprobe.astryx-bundle.invalid", AstryxWebMessageSender.serialize("https://vhprobe.astryx-bundle.invalid"))
    assertEquals("https://a.example", AstryxWebMessageSender.serialize("https://A.Example:443"))
    assertEquals("http://a.example", AstryxWebMessageSender.serialize("http://a.example:80"))
    assertEquals("http://a.example:8080", AstryxWebMessageSender.serialize("HTTP://a.example:8080"))
    assertEquals("https://[::1]:8443", AstryxWebMessageSender.serialize("https://[::1]:8443"))
    // A path, query or fragment never leaks; userinfo is dropped (the origin is always scheme://host[:port], as on iOS).
    assertEquals("https://a.example", AstryxWebMessageSender.serialize("https://a.example/some/page?q=1#frag"))
    assertEquals("https://b.example", AstryxWebMessageSender.serialize("https://user:pw@b.example"))
    assertEquals("https://b.example:8443", AstryxWebMessageSender.serialize("https://a@B.example:8443/x"))
    // The legacy bridge's sender is unknown (the interface is in every frame): "null", as an opaque origin.
    assertEquals("null", AstryxWebMessageSender.UNKNOWN)
  }

  @Test
  fun anOpaqueOriginIsNull() {
    assertEquals("null", AstryxWebMessageSender.serialize("null"))
    assertEquals("null", AstryxWebMessageSender.serialize(""))
    assertEquals("null", AstryxWebMessageSender.serialize(null))
    assertEquals("null", AstryxWebMessageSender.serialize("about:blank"))
    assertEquals("null", AstryxWebMessageSender.serialize("data:text/html,hi"))
    assertEquals("null", AstryxWebMessageSender.serialize("not an origin"))
  }
}

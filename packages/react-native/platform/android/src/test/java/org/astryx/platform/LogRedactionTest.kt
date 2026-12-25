// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the redaction rules (LogRedaction): what may reach a log line or a result's `message`. The iOS twin
// (ios/AstryxLogRedaction.mm) is tested by the XCTest target with the same vectors.
package org.astryx.platform

import org.junit.Assert.assertEquals
import org.junit.Test

class LogRedactionTest {
  @Test
  fun urlsKeepOnlySchemeAndHost() {
    assertEquals("https://media.example.com", LogRedaction.url("https://user:pw@media.example.com/a/b.mp4?sig=abc#t"))
    assertEquals("(none)", LogRedaction.url(""))
    assertEquals("(not a URL)", LogRedaction.url("no scheme here"))
    assertEquals("GET https://api.example.com:8443 failed", LogRedaction.text("GET https://api.example.com:8443/v1/token?code=x failed"))
  }

  @Test
  fun resultMessagesAlsoDropPaths() {
    assertEquals(
        "open failed: …/report.pdf (No such file or directory)",
        LogRedaction.result("open failed: /data/user/0/org.example/cache/AstryxFiles/app/report.pdf (No such file or directory)"),
    )
    assertEquals("Failed to connect to https://api.example.com", LogRedaction.result("Failed to connect to https://api.example.com/path?token=secret"))
    assertEquals("", LogRedaction.result(null))
    assertEquals("plain words / with a slash", LogRedaction.result("plain words / with a slash"))
    assertEquals("ratio 3/4 kept", LogRedaction.result("ratio 3/4 kept"))
  }
}

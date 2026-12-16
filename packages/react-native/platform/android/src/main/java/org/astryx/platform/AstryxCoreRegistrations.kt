// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform


/**
 * What core itself registers with [AstryxPlatformRegistry] (once, from [AstryxPlatformPackage] and before the first
 * client certificate lookup): the client certificate provider where the build carries one, which the web view,
 * networking, file downloads and storage clears read through [AstryxClientCertificates]. None: no certificate.
 */
internal object AstryxCoreRegistrations {
  @Volatile private var done = false

  fun ensure() {
    if (done) return
    synchronized(this) {
      if (done) return
      done = true
    }
  }
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the Preview confinement AstryxPdfModule applies (native review dc2682a0): the module gates a project
// on the CANONICAL path it opens (AstryxProjectNetworking's rule over canonical paths), so a symlink placed inside the
// project's own AstryxFiles cache folder that points at an app file is refused, while the project's own real file is
// allowed. Real files and a real symlink in a temporary folder.
package org.astryx.platform.pdf

import java.io.File
import java.nio.file.Files
import org.astryx.platform.network.AstryxProjectNetworking
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PdfProjectConfinementTest {
  @Test
  fun aProjectsSymlinkToAnAppFileIsRefusedAndItsOwnFileAllowed() {
    val root = Files.createTempDirectory("pdf-confinement").toFile()
    try {
      val appCache = File(root, "cache").apply { mkdirs() }
      val projectCache = File(appCache, "AstryxFiles/preview-0123456789abcdef").apply { mkdirs() }
      val appFile = File(root, "files/app-private.pdf").apply {
        parentFile.mkdirs()
        writeText("%PDF-1.4 not really")
      }
      val link = File(projectCache, "looks-own.pdf")
      Files.createSymbolicLink(link.toPath(), appFile.toPath())
      val own = File(projectCache, "own.pdf").apply { writeText("%PDF-1.4 own") }
      val projectRoot = projectCache.canonicalPath
      val appRoot = appCache.canonicalPath
      // What the module checks: the link's canonical path, which is the app's file.
      assertFalse(AstryxProjectNetworking.canonicalPathAllowed(link.canonicalPath, projectRoot, appRoot))
      assertTrue(AstryxProjectNetworking.canonicalPathAllowed(own.canonicalPath, projectRoot, appRoot))
    } finally {
      root.deleteRecursively()
    }
  }
}

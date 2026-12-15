// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfModule's work behind its native seam (the generated AstryxPdfModuleModule
// interface), with no engine type: a PDF page as a picture file. The runtime's document (its AstryxModuleHost's
// namespace decides what a namespaced runtime may read) is opened by PdfRenderer on the PDF views' shared render pool, on
// this object's own lane
// (one per runtime: PdfRenderer is not thread-safe, and renders run one at a time), rendered into a white bitmap whose
// longest side is maxPixels, written as a PNG to the runtime's AstryxFiles cache and committed only if that cache was
// not cleared since the render was asked (AstryxFilesGeneration). `cancel` answers a render `cancelled` at once. The
// engine calls `invalidate` when its runtime goes away: every unanswered render is answered `unavailable`.
package org.astryx.platform.pdf

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.system.Os
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.LogRedaction
import org.astryx.platform.network.AstryxProjectFiles
import org.astryx.platform.seam.AstryxPdfModuleSeamConstants
import org.astryx.platform.seam.AstryxPdfModuleSeamPdfCancelRequest
import org.astryx.platform.seam.AstryxPdfModuleSeamPdfCancelResult
import org.astryx.platform.seam.AstryxPdfModuleSeamPdfRenderPageRequest
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxPdfModuleModule as PdfSeam
import org.astryx.platform.seam.AstryxPdfModuleSeamPdfRenderPageResult as RenderResult
import org.astryx.platform.storage.AstryxFilesGeneration
import org.astryx.platform.storage.StorageSpace

/** AstryxPdfModule's work as its native seam: any engine calls it with typed values, and reports its runtime's end. */
internal class AstryxPdfModuleWork(private val host: AstryxModuleHost) : PdfSeam {
  private val lane = AstryxPdfRenderPool.shared.lane()
  private val jobs = PdfPageJobs<RenderResult>()

  private val context: Context
    get() = host.context

  override fun constants(): AstryxPdfModuleSeamConstants = AstryxPdfModuleSeamConstants(version = MODULE_VERSION.toDouble())

  override fun renderPage(request: AstryxPdfModuleSeamPdfRenderPageRequest, promise: AstryxSeamPromise<RenderResult>) {
    val requestId = request.requestId
    val uri = request.uri
    val pageIndex = request.pageIndex
    val maxPixels = request.maxPixels
    if (requestId.isEmpty()) return promise.resolve(failure("invalid-option", "A requestId"))
    if (!(pageIndex >= 0.0 && pageIndex == Math.floor(pageIndex) && pageIndex <= Int.MAX_VALUE)) return promise.resolve(failure("invalid-option", "pageIndex: a whole number from 0"))
    if (!(maxPixels >= 1.0 && maxPixels == Math.floor(maxPixels) && maxPixels <= Int.MAX_VALUE)) return promise.resolve(failure("invalid-option", "maxPixels: a whole number from 1"))
    val parsed = Uri.parse(uri)
    val scheme = parsed.scheme?.lowercase()
    if (scheme != "file" && scheme != "content") return promise.resolve(failure("invalid-option", "A file:// or content:// URI"))
    val namespace = host.namespace
    if (StorageSpace.isUnbound(namespace)) return promise.resolve(failure("unavailable", "This runtime has no storage namespace"))
    // The document the render opens: a file by its canonical path (symlinks resolved), so the project check below reads
    // exactly what is opened, not the URI as given.
    val target =
        if (scheme == "file") {
          val canonical = try {
            File(parsed.path ?: "").canonicalFile
          } catch (error: IOException) {
            return promise.resolve(failure("missing-file", "The path could not be resolved"))
          }
          Uri.fromFile(canonical)
        } else parsed
    // A namespaced runtime renders only files it may read (its cache, tmp and package), as the PDF view opens them.
    if (!AstryxProjectFiles.isAllowedLocalUri(context, namespace, target.toString())) return promise.resolve(failure("not-allowed", "This project may not read that file"))
    val job = jobs.start(requestId) { promise.resolve(it) } ?: return promise.resolve(failure("invalid-option", "A render of that requestId is still running"))
    // The clear generation is read on the storage thread, where AstryxFiles' clearCache bumps it: both calls arrive on the
    // native modules thread in JavaScript's order and queue there in that order, so a clear called after this render
    // always drops it, and one called before it never does.
    StorageSpace.execute {
      val generation = AstryxFilesGeneration.current(namespace)
      lane.execute {
        PdfPageQueue.runAtFront(
            job,
            asked = generation,
            current = { AstryxFilesGeneration.current(namespace) },
            stale = { failure("cancelled", "The cache was cleared before the page rendered", status = "cancelled") },
        ) {
          render(job, target, pageIndex.toInt(), maxPixels.toInt(), namespace, generation)
        }
      }
    }
  }

  override fun cancel(request: AstryxPdfModuleSeamPdfCancelRequest, promise: AstryxSeamPromise<AstryxPdfModuleSeamPdfCancelResult>) {
    val requestId = request.requestId
    if (jobs.cancel(requestId, failure("cancelled", "Cancelled", status = "cancelled"))) promise.resolve(AstryxPdfModuleSeamPdfCancelResult("ok", "", ""))
    else promise.resolve(AstryxPdfModuleSeamPdfCancelResult("error", "not-found", "No render $requestId"))
  }

  /** One render on the lane: the picture's answer, or the failure (a cancelled job's answer was already sent). */
  private fun render(job: PdfPageJobs<RenderResult>.Job, target: Uri, pageIndex: Int, maxPixels: Int, namespace: String, generation: Long): RenderResult {
    var descriptor: ParcelFileDescriptor? = null
    var renderer: PdfRenderer? = null
    var bitmap: Bitmap? = null
    try {
      val document: String
      when (target.scheme?.lowercase()) {
        "file" -> {
          val file = File(target.path ?: "")
          if (!file.isFile) return failure("missing-file", "No file at ${file.name}")
          document = "file:" + file.canonicalPath
          descriptor = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
        }
        else -> {
          document = target.toString()
          descriptor = context.contentResolver.openFileDescriptor(target, "r") ?: return failure("missing-file", "The provider has no such document")
        }
      }
      val opened = descriptor ?: return failure("missing-file", "No document")
      val stat = Os.fstat(opened.fileDescriptor)
      renderer =
          try {
            PdfRenderer(opened)
          } catch (error: SecurityException) {
            return failure("locked", "The document needs a password")
          } catch (error: Exception) {
            return failure("not-a-pdf", LogRedaction.result(error.message ?: "Not a PDF document"))
          }
      val pageCount = renderer.pageCount
      if (pageIndex >= pageCount) return failure("page-out-of-range", "The document has $pageCount pages", pageCount = pageCount)
      if (job.isCancelled) return failure("cancelled", "Cancelled", status = "cancelled")
      val (width, height) =
          renderer.openPage(pageIndex).use { page ->
            val size = PdfPagePictures.size(page.width.toFloat(), page.height.toFloat(), maxPixels)
            val drawn =
                try {
                  Bitmap.createBitmap(size.first, size.second, Bitmap.Config.ARGB_8888)
                } catch (error: OutOfMemoryError) {
                  return failure("error", "No memory for a ${size.first} × ${size.second} picture")
                } catch (error: IllegalArgumentException) {
                  // A size whose pixel count overflows what a Bitmap can address: the caller's maxPixels, answered, never refused up front.
                  return failure("error", "No ${size.first} × ${size.second} picture can be allocated")
                }
            bitmap = drawn
            // Paper: transparent page content is drawn over white, as a viewer shows it. A null transform fits the page.
            drawn.eraseColor(Color.WHITE)
            page.render(drawn, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            size
          }
      if (job.isCancelled) return failure("cancelled", "Cancelled", status = "cancelled")
      val name = PdfPagePictures.name(document, stat.st_size, stat.st_mtime, pageIndex, maxPixels)
      val directory = StorageSpace.filesCacheDir(context, namespace)
      val temporary = AstryxFilesGeneration.temporaryFile(directory, name)
      try {
        FileOutputStream(temporary).use { out -> if (!bitmap!!.compress(Bitmap.CompressFormat.PNG, 100, out)) throw IOException("The PNG encoder failed") }
      } catch (error: IOException) {
        temporary.delete()
        return failure(StorageSpace.ioReason(error), LogRedaction.result(error.message ?: "The picture could not be written"))
      }
      if (job.isCancelled) {
        temporary.delete()
        return failure("cancelled", "Cancelled", status = "cancelled")
      }
      val destination = File(directory, name)
      if (!AstryxFilesGeneration.commitIf(namespace, generation, temporary, destination)) return failure("cancelled", "The cache was cleared while the page rendered", status = "cancelled")
      return RenderResult("ok", "", "", Uri.fromFile(destination).toString(), name, width.toDouble(), height.toDouble(), pageCount.toDouble())
    } catch (error: SecurityException) {
      // The provider refused the descriptor (a content:// URI the app may not read).
      return failure("not-allowed", LogRedaction.result(error.message ?: "The provider refused the document"))
    } catch (error: IOException) {
      return failure("missing-file", LogRedaction.result(error.message ?: "The document could not be opened"))
    } catch (error: Exception) {
      return failure("error", LogRedaction.result(error.message ?: "The page could not be rendered"))
    } finally {
      bitmap?.recycle()
      try {
        renderer?.close()
      } catch (error: Exception) {}
      try {
        descriptor?.close()
      } catch (error: Exception) {}
    }
  }

  private fun failure(reason: String, message: String, status: String = "error", pageCount: Int = 0): RenderResult =
      RenderResult(status, reason, message, "", "", 0.0, 0.0, pageCount.toDouble())

  /** The runtime went away: every unanswered render is answered `unavailable` and the lane's queued work dropped. */
  fun invalidate() {
    lane.drain()
    jobs.cancelAll(failure("unavailable", "The module was torn down"))
  }

  internal companion object {
    const val MODULE_VERSION = 1
  }
}

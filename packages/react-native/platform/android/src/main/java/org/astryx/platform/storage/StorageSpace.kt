// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The engine-neutral half of what the storage modules share on Android: where a
// namespace's data lives, the key hash, the one background thread and the closed I/O reasons. No engine type: a
// module's work
// (Astryx*Work) gets its runtime's namespace from its AstryxModuleHost and uses this object for the rest.
//
// Which runtime has which namespace is the engine's business. React Native's half is StorageNamespace.kt (the
// namespace of a React context, the project host's registrations, and the forms of `run` that settle a React Native
// promise); another engine answers its own `AstryxModuleHost.namespace` (`app` for its app runtime).
package org.astryx.platform.storage

import android.content.Context
import android.net.Uri
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.util.concurrent.Callable
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import org.astryx.platform.LogRedaction
import org.astryx.platform.seam.AstryxSeamPromise

internal object StorageSpace {
  const val APP = "app"

  private const val THREAD_NAME = "AstryxStorage"
  private const val UNBOUND_PREFIX = "unbound-"

  /** The one storage thread every runtime's storage, secure storage and files I/O runs on, in call order. */
  val executor: ExecutorService = Executors.newSingleThreadExecutor { runnable -> Thread(runnable, THREAD_NAME).apply { isDaemon = true } }

  /** Threads for work that waits (a namespace's clearing), so it never holds the storage thread. */
  val detached: ExecutorService = Executors.newCachedThreadPool { runnable -> Thread(runnable, "AstryxStorage-clear").apply { isDaemon = true } }

  /**
   * The key of a project's bundle URL: scheme, host, port and path, lower-cased (no query, fragment or user info). The
   * path stays percent-encoded as written (`encodedPath`), as iOS's NSURLComponents and the app's JavaScript copy
   * (src/preview/savedApps.ts) keep it: `Uri.path` decodes, which gave `my%20app/…` another namespace on Android.
   */
  fun projectKey(bundleUrl: String): String {
    val uri = Uri.parse(bundleUrl)
    val scheme = uri.scheme?.lowercase() ?: return bundleUrl.substringBefore('?').substringBefore('#').lowercase()
    if (scheme == "file") return "file://${uri.encodedPath ?: ""}".lowercase()
    val host = uri.host ?: ""
    val port = if (uri.port != -1) ":${uri.port}" else ""
    return "$scheme://$host$port${uri.encodedPath ?: ""}".lowercase()
  }

  /** The prefix of a hosted project's namespace: the prefix, then 16 hex characters of the project's key. */
  const val PROJECT_PREFIX: String = "project-"

  /** The namespace of a project bundle URL (`project-<16 hex>`). */
  fun forBundleUrl(bundleUrl: String): String = PROJECT_PREFIX + sha256(projectKey(bundleUrl)).take(16)

  /** The namespace of a runtime nobody registered (`unbound-<16 hex>` of `identity`): nothing is stored under it. */
  fun unbound(identity: String): String = UNBOUND_PREFIX + sha256(identity).take(16)

  /** An unbound runtime's namespace (not the app's, not registered): nothing is stored under it. */
  fun isUnbound(namespace: String): Boolean = namespace.startsWith(UNBOUND_PREFIX)

  /** Thrown by the directory getters for an unbound runtime; `runSeam` answers it as `no-namespace`. */
  class NoNamespaceException : IllegalStateException("This runtime has no storage namespace (a brownfield host registers its app runtime with AstryxPlatform.registerAppRuntime)")

  /** `namespace`, or NoNamespaceException when it is unbound (a storage location is about to be used). */
  fun bound(namespace: String): String = if (isUnbound(namespace)) throw NoNamespaceException() else namespace

  // Where each kind of a namespace's data lives (also the layout clearProjectData removes).
  fun storageDir(context: Context, namespace: String) = File(File(context.filesDir, "AstryxStorage"), bound(namespace))

  fun secureDir(context: Context, namespace: String) = File(File(context.noBackupFilesDir, "AstryxSecureStorage"), bound(namespace))

  fun filesCacheDir(context: Context, namespace: String) = File(File(context.cacheDir, "AstryxFiles"), bound(namespace))

  /** A project's host-owned data: its cookie jar (no backup: credentials). */
  fun cookieFile(context: Context, namespace: String) = File(File(context.noBackupFilesDir, "AstryxCookies"), "$namespace.json")

  /** A project's host-owned cache: the downloaded bundle and its image cache. */
  fun previewCacheDir(context: Context, namespace: String) = File(File(context.cacheDir, "AstryxProject"), namespace)

  /** The AndroidX WebKit profile of a project namespace (its own cookies, storage and cache); null for `app`. */
  fun webProfileName(namespace: String): String? = if (namespace == APP) null else "astryx-$namespace"

  fun sha256(text: String): String =
      MessageDigest.getInstance("SHA-256").digest(text.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }

  /**
   * Runs `work` on the storage thread and settles `promise` with its record; a throw rejects with `no-namespace` (an
   * unbound runtime) or `error` and the redacted message.
   */
  fun <T> runSeam(promise: AstryxSeamPromise<T>, work: () -> T) {
    executor.execute {
      val value =
          try {
            work()
          } catch (error: NoNamespaceException) {
            return@execute promise.reject("no-namespace", error.message ?: "")
          } catch (error: Exception) {
            return@execute promise.reject("error", LogRedaction.result(error.message ?: error.javaClass.simpleName))
          }
      promise.resolve(value)
    }
  }

  /** Runs `work` on the storage thread. */
  fun execute(work: () -> Unit) {
    executor.execute(work)
  }

  /**
   * Runs `block` on the storage thread and waits for it (inline when already there): a namespace's file removals
   * (preview/AstryxProjectData.kt) are serialized with every runtime's storage I/O, so a queued write never re-creates a
   * file the removal walked past. The caller must not hold the storage thread's work hostage: only detached work calls
   * it.
   */
  fun <T> sync(block: () -> T): T = if (Thread.currentThread().name == THREAD_NAME) block() else executor.submit(Callable { block() }).get()

  /**
   * Runs `work` on a thread of its own and settles `promise` with its record — for work that waits (clearProjectData
   * blocks up to 5 s for the main thread's web profile deletion, preview/AstryxProjectData.kt), so every other storage
   * call of every runtime is not queued behind it on the one storage thread. File removals inside it go back through
   * `sync`; only the wait stays off the storage thread. A throw rejects with `error` and the throw's message.
   */
  fun <T> runDetachedSeam(promise: AstryxSeamPromise<T>, work: () -> T) {
    detached.execute {
      val value =
          try {
            work()
          } catch (error: Exception) {
            return@execute promise.reject("error", error.message ?: error.javaClass.simpleName)
          }
      promise.resolve(value)
    }
  }

  private val clearNotes = java.util.concurrent.ConcurrentHashMap<String, String>()

  /**
   * A namespace clearer (preview/AstryxProjectData.kt) reports what it could not remove for `namespace` — the web
   * profile's deletion failing, or its wait timing out — so `clearProjectData` answers `ok` (the project's files are
   * gone) with `isWebDataCleared: false`. `takeClearNote` reads and forgets it.
   */
  fun reportClearNote(namespace: String, note: String) {
    clearNotes[namespace] = note
  }

  fun takeClearNote(namespace: String): String? = clearNotes.remove(namespace)

  /** `no-space` when the partition is full (ENOSPC), else `io`. */
  fun ioReason(error: IOException): String = if (error.message?.contains("ENOSPC") == true || error.message?.contains("No space left") == true) "no-space" else "io"
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. React Native's half of what the storage modules share on Android: the namespace of the
// runtime a module serves, and the forms of `run` that resolve a React Native promise. The engine-neutral half
// (directories, the key hash, the one storage thread, the closed I/O reasons) is StorageSpace.kt; the members below
// that only forward there keep every React Native caller as it was.
//
// The namespace is decided natively from the runtime that created the module, never from a JavaScript argument
// (the same rule as ios/storage/AstryxStorageNamespace.mm):
//
// - A runtime the project host started (preview/AstryxPreviewHostView.kt): registered with `register` when its
//   TurboModule manager delegate is built — before any of its modules exists and before its bundle runs — as `preview-`
//   and the first 16 hex digits of SHA-256 over the bundle URL's scheme, host, port and path (lower-cased; query,
//   fragment and user info left out: the host rewrites the query and it names no project). A project served from the
//   same address and path is the same project on iOS and Android.
// - The app's own runtime: `app` — the React context the app's ReactHost (ReactApplication.reactHost) holds, and any
//   context a brownfield host registered with `AstryxPlatform.registerAppRuntime(reactContext)` (W2, F1: a host that
//   is not a ReactApplication, or runs its runtime on another host object).
// - Any other runtime is unbound (W2, F1): its namespace is `unbound-<hash>` — reads and allow-list checks find
//   nothing there — and every storage, secure storage and files call answers `no-namespace` (NoNamespaceException in
//   the directory getters, caught by `run`), so an unregistered runtime never writes into a throwaway namespace.
package org.astryx.platform.storage

import android.content.Context
import com.facebook.react.ReactApplication
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import java.io.IOException
import java.util.WeakHashMap
import org.astryx.platform.AstryxRuntime
import org.astryx.platform.LogRedaction
import org.astryx.platform.seam.AstryxSeamPromise

internal object StorageNamespace {
  const val APP = StorageSpace.APP

  private val registered = WeakHashMap<ReactContext, String>()

  fun projectKey(bundleUrl: String): String = StorageSpace.projectKey(bundleUrl)

  /** The namespace of a project bundle URL (`preview-<16 hex>`). */
  fun forBundleUrl(bundleUrl: String): String = StorageSpace.forBundleUrl(bundleUrl)

  /** An unbound runtime's namespace (not the app's, not registered): nothing is stored under it. */
  fun isUnbound(namespace: String): Boolean = StorageSpace.isUnbound(namespace)

  /** `namespace`, or StorageSpace.NoNamespaceException when it is unbound (a storage location is about to be used). */
  fun bound(namespace: String): String = StorageSpace.bound(namespace)

  /** Called by the project host for its runtime's context before any module is created. */
  fun register(context: ReactContext, namespace: String) {
    synchronized(registered) { registered[context] = namespace }
  }

  /**
   * The namespace of the runtime `context` belongs to (fails closed: only the app's own runtime is `app`). A view's
   * ThemedReactContext resolves through its host (AstryxRuntime.hostOf): the registration is the host's.
   */
  fun of(context: ReactContext): String {
    val host = AstryxRuntime.hostOf(context)
    synchronized(registered) { registered[host]?.let { return it } }
    // Only the app ReactHost's own context is `app`: with no app context to compare (none yet, or not a
    // ReactApplication), the runtime gets an isolated namespace of its own — never `app`.
    val app = (host.applicationContext as? ReactApplication)?.let { runCatching { it.reactHost?.currentReactContext }.getOrNull() }
    if (app != null && app === host) return APP
    return StorageSpace.unbound("unregistered:${System.identityHashCode(host)}")
  }

  /** Whether `context` is the app's own runtime. */
  fun isApp(context: ReactContext): Boolean = of(context) == APP

  fun storageDir(context: Context, namespace: String) = StorageSpace.storageDir(context, namespace)

  fun secureDir(context: Context, namespace: String) = StorageSpace.secureDir(context, namespace)

  fun filesCacheDir(context: Context, namespace: String) = StorageSpace.filesCacheDir(context, namespace)

  fun cookieFile(context: Context, namespace: String) = StorageSpace.cookieFile(context, namespace)

  fun previewCacheDir(context: Context, namespace: String) = StorageSpace.previewCacheDir(context, namespace)

  fun webProfileName(namespace: String): String? = StorageSpace.webProfileName(namespace)

  fun sha256(text: String): String = StorageSpace.sha256(text)

  /** Runs `work` on the storage thread and resolves its result map; a throw resolves `error` (errors are data, R5). */
  fun run(promise: Promise, work: () -> WritableMap) {
    StorageSpace.executor.execute {
      val result =
          try {
            work()
          } catch (error: StorageSpace.NoNamespaceException) {
            failure("no-namespace", error.message ?: "")
          } catch (error: Exception) {
            failure("error", LogRedaction.result(error.message ?: error.javaClass.simpleName))
          }
      promise.resolve(result)
    }
  }

  /** The seam's form of `run` (StorageSpace.runSeam). */
  fun <T> runSeam(promise: AstryxSeamPromise<T>, work: () -> T) = StorageSpace.runSeam(promise, work)

  /** Runs `work` on the storage thread. */
  fun execute(work: () -> Unit) = StorageSpace.execute(work)

  /** StorageSpace.sync: `block` on the storage thread, waited for. */
  fun <T> sync(block: () -> T): T = StorageSpace.sync(block)

  /**
   * Runs `work` on a thread of its own and resolves its result map, as `run` does — for work that waits
   * (StorageSpace.runDetachedSeam has the reasons).
   */
  fun runDetached(promise: Promise, work: () -> WritableMap) {
    StorageSpace.detached.execute {
      val result =
          try {
            work()
          } catch (error: Exception) {
            failure("error", error.message ?: error.javaClass.simpleName)
          }
      promise.resolve(result)
    }
  }

  /** The seam's form of `runDetached` (StorageSpace.runDetachedSeam). */
  fun <T> runDetachedSeam(promise: AstryxSeamPromise<T>, work: () -> T) = StorageSpace.runDetachedSeam(promise, work)

  fun reportClearNote(namespace: String, note: String) = StorageSpace.reportClearNote(namespace, note)

  fun takeClearNote(namespace: String): String? = StorageSpace.takeClearNote(namespace)

  /** `no-space` when the partition is full (ENOSPC), else `io`. */
  fun ioReason(error: IOException): String = StorageSpace.ioReason(error)
}

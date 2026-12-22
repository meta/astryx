// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudio's work behind its native seam (the generated AstryxAudioModule interface),
// with no engine type: players on Media3's ExoPlayer (open, play, pause, seek, rate, volume, mute, loop, close;
// background playback and the now-playing session through AstryxAudioService), state events through the engine's event
// sink, and audio level reads. Players are listed in a process-wide table by id and owning work object (one per
// runtime: its AstryxModuleHost's `runtime`), so a video view of one runtime never shows another's player. The engine
// calls `onHostPause` when its runtime leaves the foreground and `invalidate` when it goes away.
//
// Audio mode (feature `audio-mode`; AudioMode.kt): `setAudioMode` keeps the policy process-wide (last call wins; only
// the app's own runtime sets it) and applies it at once to this runtime's players and to every player opened after:
// ExoPlayer's own focus for `doNotMix`, the work's own AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK while a player wants to play
// for `duckOthers`, none for `mixWithOthers`; voice-communication attributes for the earpiece. `onSession` reports
// focus interruptions (began; ended with shouldResume after a transient loss) and output devices coming and going with
// the output media now plays through; `getOutput` answers that output. A player opened with
// `resumesAfterInterruption: false` is paused by a transient loss instead of resuming on regain.
//
// Queue (feature `queue`): a player's items are its ExoPlayer's playlist (`setMediaItems`), so the media session and the
// notification follow it: an item that ends moves on by itself, `skipTo` / `next` / `previous` are ExoPlayer's (its
// previous restarts the item when more than 3 s in), `repeatMode` is REPEAT_MODE_OFF / ONE / ALL (`isLooping` is ONE),
// and `setNowPlaying` replaces the current item's metadata in place. The state carries the index, the length and the
// repeat mode. `remoteControls` is iOS's: Media3's notification shows previous / next whenever there is another item.
package org.astryx.platform.media

import android.content.ContentResolver
import android.content.Context
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.Tracks
import androidx.media3.common.util.UnstableApi
import androidx.annotation.OptIn
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.LogRedaction
import org.astryx.platform.network.AstryxProjectFiles
import org.astryx.platform.seam.AstryxAudioModule as AudioSeam
import org.astryx.platform.seam.AstryxAudioModuleEvents
import org.astryx.platform.seam.AstryxAudioSeamConstants
import org.astryx.platform.seam.AstryxAudioSeamLevelsBytesRequest
import org.astryx.platform.seam.AstryxAudioSeamLevelsBytesResult
import org.astryx.platform.seam.AstryxAudioSeamLevelsCancelRequest
import org.astryx.platform.seam.AstryxAudioSeamLevelsRequest
import org.astryx.platform.seam.AstryxAudioSeamLevelsResult
import org.astryx.platform.seam.AstryxAudioSeamLoopingRequest
import org.astryx.platform.seam.AstryxAudioSeamModeRequest
import org.astryx.platform.seam.AstryxAudioSeamModeResult
import org.astryx.platform.seam.AstryxAudioSeamOutputResult
import org.astryx.platform.seam.AstryxAudioSeamMutedRequest
import org.astryx.platform.seam.AstryxAudioSeamNowPlayingRequest
import org.astryx.platform.seam.AstryxAudioSeamOpenRequest
import org.astryx.platform.seam.AstryxAudioSeamQueueItem
import org.astryx.platform.seam.AstryxAudioSeamQueueRequest
import org.astryx.platform.seam.AstryxAudioSeamQueueResult
import org.astryx.platform.seam.AstryxAudioSeamRepeatRequest
import org.astryx.platform.seam.AstryxAudioSeamSkipRequest
import org.astryx.platform.seam.AstryxAudioSeamPlayerRequest
import org.astryx.platform.seam.AstryxAudioSeamRateRequest
import org.astryx.platform.seam.AstryxAudioSeamResult
import org.astryx.platform.seam.AstryxAudioSeamSeekRequest
import org.astryx.platform.seam.AstryxAudioSeamVolumeRequest
import org.astryx.platform.seam.AstryxAudioSeamBitrateRequest
import org.astryx.platform.seam.AstryxAudioSeamCacheInfo
import org.astryx.platform.seam.AstryxAudioSeamCacheLimitRequest
import org.astryx.platform.seam.AstryxAudioSeamCacheResult
import org.astryx.platform.seam.AstryxAudioSeamPreloadRequest
import org.astryx.platform.seam.AstryxAudioSeamTrack
import org.astryx.platform.seam.AstryxAudioSeamTrackRequest
import org.astryx.platform.seam.AstryxSeamPromise

/** AstryxAudio's work as its native seam: any engine calls it with typed values and takes events through `eventSink`. */
internal class AstryxAudioWork(private val host: AstryxModuleHost) : AudioSeam {
  /** The runtime this work object serves (AstryxModuleHost.runtime): the key the player table answers views by. */
  val runtime: Any = host.runtime

  private val context
    get() = host.context

  private class Entry(
      val id: String,
      val player: ExoPlayer,
      val background: Boolean,
      val nowPlaying: Boolean,
      var rate: Double,
      val video: Boolean = false,
  ) {
    /** Version 3: the asked volume (0–1), mute and loop, as applied by `applyControls`. */
    var volume = 1.0
    var muted = false
    var looping = false
    var hasPlayed = false
    var reason = ""
    var lastSent = ""
    /** True while this module itself changes playWhenReady, so a session command reads as `remote`. */
    var localCommand = false
    var listener: Player.Listener? = null
    /** Feature `audio-mode`: resume on its own when an interruption ends and the system allows it. */
    var resumesAfterInterruption = true
    /** Paused by a transient loss of the work's own focus (`duckOthers`): resume on regain. */
    var resumeOnFocus = false
    /** The last playback suppression ExoPlayer reported (a transient focus loss shows as one). */
    var suppression = Player.PLAYBACK_SUPPRESSION_REASON_NONE
    /** Feature `queue`: back to the first item after the last (`repeatMode: all`; `one` is `looping`). */
    var repeatAll = false
    /** Feature `queue`: the items as asked (setNowPlaying rewrites the current one's words here too). */
    var queue: List<AstryxAudioSeamQueueItem> = emptyList()
    /** Feature `stream-type`: the open request's contentType (`hls` sets each item's MIME type). */
    var contentType: String? = null
    /** Feature `drm`: the open request's DRM, applied to every item of the queue. */
    var drm: MediaItem.DrmConfiguration? = null
  }

  private val main = Handler(Looper.getMainLooper())
  private val entries = mutableMapOf<String, Entry>()
  /** Version 4: the level reads in flight by request id. */
  private val levelReads = ConcurrentHashMap<String, AudioLevelsReader>()
  /** Version 5: the bytes staged for a read, by request id, in slices (memory only). */
  private val levelBytes = ConcurrentHashMap<String, MutableList<ByteArray>>()
  private val ticker =
      object : Runnable {
        override fun run() {
          var anyPlaying = false
          for (entry in entries.values) {
            if (entry.player.isPlaying) {
              anyPlaying = true
              emit(entry, force = false)
            }
          }
          if (anyPlaying) main.postDelayed(this, TICK_MS)
        }
      }

  override var eventSink: AstryxAudioModuleEvents? = null

  private val audioManager = host.context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  /** Feature `audio-mode`: the focus this work holds itself (`duckOthers`), null when none. Main thread. */
  private var ownFocus: Any? = null
  /** An interruption was reported as begun and not yet as ended (one session event per change, not per player). */
  private var interrupted = false
  /** The first device callback lists every connected device: not a change. */
  private var routesPrimed = false
  private val deviceCallback =
      object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) = routeChanged(addedDevices, "device-available")

        override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) = routeChanged(removedDevices, "device-unavailable")
      }

  init {
    runCatching { audioManager.registerAudioDeviceCallback(deviceCallback, main) }
  }

  override fun constants(): AstryxAudioSeamConstants = AstryxAudioSeamConstants(MODULE_VERSION.toDouble())

  /**
   * Whether background playback (and the media notification) can be promised: the service component is declared and the
   * app declares the foreground-service permissions this Android version needs (BackgroundPlayback). False means a
   * `nowPlaying` player plays inline only — AstryxAudioService.attach does nothing — instead of crashing in Media3's
   * startForeground.
   */
  override fun isBackgroundAvailable(): Boolean = BackgroundPlayback.missingDeclaration(context) == null

  override fun open(request: AstryxAudioSeamOpenRequest, promise: AstryxSeamPromise<AstryxAudioSeamResult>) = openPlayer(request, promise)

  override fun play(request: AstryxAudioSeamPlayerRequest) = playPlayer(request.playerId)

  override fun pause(request: AstryxAudioSeamPlayerRequest) = pausePlayer(request.playerId)

  override fun seek(request: AstryxAudioSeamSeekRequest) = seekPlayer(request.playerId, request.position)

  override fun setRate(request: AstryxAudioSeamRateRequest) = setPlayerRate(request.playerId, request.rate)

  override fun setVolume(request: AstryxAudioSeamVolumeRequest) = setPlayerVolume(request.playerId, request.volume)

  override fun setMuted(request: AstryxAudioSeamMutedRequest) = setPlayerMuted(request.playerId, request.isMuted)

  override fun setLooping(request: AstryxAudioSeamLoopingRequest) = setPlayerLooping(request.playerId, request.isLooping)

  override fun close(request: AstryxAudioSeamPlayerRequest) = closePlayer(request.playerId)

  override fun levels(request: AstryxAudioSeamLevelsRequest, promise: AstryxSeamPromise<AstryxAudioSeamLevelsResult>) = readLevels(request, promise)

  override fun cancelLevels(request: AstryxAudioSeamLevelsCancelRequest) = cancelLevelRead(request.requestId)

  override fun appendLevelsBytes(request: AstryxAudioSeamLevelsBytesRequest, promise: AstryxSeamPromise<AstryxAudioSeamLevelsBytesResult>) = stageLevelBytes(request, promise)

  override fun setAudioMode(request: AstryxAudioSeamModeRequest, promise: AstryxSeamPromise<AstryxAudioSeamModeResult>) {
    // The policy is the process's: only the app's own runtime sets it (a namespaced runtime plays inside the app's policy).
    if (host.namespace != "app") {
      promise.resolve(AstryxAudioSeamModeResult("error", "not-allowed", "A namespaced runtime may not change the app's audio mode"))
      return
    }
    if (!AudioModes.isValid(request)) {
      promise.resolve(AstryxAudioSeamModeResult("error", "invalid-option", "interruptionMode: doNotMix, duckOthers or mixWithOthers"))
      return
    }
    mode = request
    main.post {
      for (entry in entries.values) applyAudioMode(entry.player)
      updateOwnFocus()
      promise.resolve(AstryxAudioSeamModeResult("ok", "", ""))
    }
  }

  override fun setQueue(request: AstryxAudioSeamQueueRequest, promise: AstryxSeamPromise<AstryxAudioSeamQueueResult>) = replaceQueue(request, promise)

  override fun skipTo(request: AstryxAudioSeamSkipRequest) = queueCommand(request.playerId) { entry ->
    val index = request.index.toInt()
    if (index >= 0 && index < entry.player.mediaItemCount && request.index == Math.floor(request.index)) entry.player.seekToDefaultPosition(index)
  }

  override fun next(request: AstryxAudioSeamPlayerRequest) = queueCommand(request.playerId) { entry -> if (entry.player.hasNextMediaItem()) entry.player.seekToNextMediaItem() }

  override fun previous(request: AstryxAudioSeamPlayerRequest) = queueCommand(request.playerId) { entry -> entry.player.seekToPrevious() }

  override fun setRepeatMode(request: AstryxAudioSeamRepeatRequest) = queueCommand(request.playerId) { entry ->
    when (request.repeatMode) {
      "off" -> { entry.looping = false; entry.repeatAll = false }
      "one" -> { entry.looping = true; entry.repeatAll = false }
      "all" -> { entry.looping = false; entry.repeatAll = true }
      else -> return@queueCommand
    }
    applyControls(entry)
  }

  override fun setNowPlaying(request: AstryxAudioSeamNowPlayingRequest) = queueCommand(request.playerId) { entry ->
    val index = entry.player.currentMediaItemIndex
    val current = entry.queue.getOrNull(index) ?: return@queueCommand
    val updated = current.copy(title = request.title, artist = request.artist, album = request.album, artworkUri = request.artworkUri)
    entry.queue = entry.queue.toMutableList().also { it[index] = updated }
    val item = entry.player.currentMediaItem ?: return@queueCommand
    entry.player.replaceMediaItem(index, item.buildUpon().setMediaMetadata(metadataOf(updated)).build())
  }

  override fun selectTrack(request: AstryxAudioSeamTrackRequest) {
    main.post { entries[request.playerId]?.let { MediaTracks.select(it.player, request.kind, request.trackId) } }
  }

  override fun setMaxBitrate(request: AstryxAudioSeamBitrateRequest) {
    main.post { entries[request.playerId]?.let { MediaTracks.setMaxBitrate(it.player, request.bitrate) } }
  }

  // Feature `cache`: the app's media cache (MediaCache); a namespaced runtime neither fills nor reads it.
  override fun preload(request: AstryxAudioSeamPreloadRequest, promise: AstryxSeamPromise<AstryxAudioSeamCacheResult>) {
    val uri = Uri.parse(request.uri)
    if (host.namespace != "app") return promise.resolve(AstryxAudioSeamCacheResult("error", "not-allowed", "The media cache is the app's; a namespaced runtime does not fill it"))
    if (uri.scheme != "https" && uri.scheme != "http") return promise.resolve(AstryxAudioSeamCacheResult("error", "bad-source", "preload takes an http(s) URL"))
    cacheWork.execute {
      val failure = runCatching { MediaCache.preload(context, uri) }.exceptionOrNull()
      promise.resolve(if (failure == null) AstryxAudioSeamCacheResult("ok", "", "") else AstryxAudioSeamCacheResult("error", "error", LogRedaction.text(failure.message ?: "Download failed")))
    }
  }

  override fun cacheInfo(promise: AstryxSeamPromise<AstryxAudioSeamCacheInfo>) {
    cacheWork.execute { promise.resolve(AstryxAudioSeamCacheInfo("ok", "", "", MediaCache.size(context).toDouble())) }
  }

  override fun clearCache(promise: AstryxSeamPromise<AstryxAudioSeamCacheResult>) {
    if (host.namespace != "app") return promise.resolve(AstryxAudioSeamCacheResult("error", "not-allowed", "The media cache is the app's"))
    cacheWork.execute {
      MediaCache.clear(context)
      promise.resolve(AstryxAudioSeamCacheResult("ok", "", ""))
    }
  }

  override fun setCacheLimit(request: AstryxAudioSeamCacheLimitRequest) {
    if (host.namespace != "app") return
    cacheWork.execute { MediaCache.setLimit(context, request.bytes.toLong()) }
  }

  override fun getOutput(promise: AstryxSeamPromise<AstryxAudioSeamOutputResult>) {
    val (kind, name) = currentOutput()
    promise.resolve(AstryxAudioSeamOutputResult("ok", "", "", kind, name))
  }

  // ----- Audio mode, interruptions and routes (feature `audio-mode`) -----

  /** The process's mode onto `player`: its attributes, and whether ExoPlayer handles focus itself. Main thread. */
  private fun applyAudioMode(player: ExoPlayer) {
    val current = mode
    player.setAudioAttributes(AudioModes.attributes(current), AudioModes.playerHandlesFocus(current))
  }

  private fun currentOutput(): Pair<String, String> {
    val outputs = runCatching { audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).map { it.type to (it.productName?.toString() ?: "") } }.getOrDefault(emptyList())
    return AudioModes.preferredOutput(outputs, earpiece = mode?.routesThroughEarpiece == true)
  }

  private fun routeChanged(devices: Array<out AudioDeviceInfo>?, reason: String) {
    if (!routesPrimed) {
      routesPrimed = true
      return
    }
    if (devices.isNullOrEmpty() || devices.none { it.isSink }) return
    val (kind, name) = currentOutput()
    eventSink?.onSession("route", "", false, reason, kind, name)
  }

  /** One `interruption` event per change, whichever player (or the work's own focus) saw it. Main thread. */
  private fun reportInterruption(began: Boolean, shouldResume: Boolean) {
    if (began == interrupted) return
    interrupted = began
    eventSink?.onSession("interruption", if (began) "began" else "ended", !began && shouldResume, "", "", "")
  }

  private val focusListener =
      AudioManager.OnAudioFocusChangeListener { change ->
        main.post {
          when (change) {
            AudioManager.AUDIOFOCUS_LOSS, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
              val transient = change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
              for (entry in entries.values) {
                if (!entry.player.playWhenReady) continue
                entry.resumeOnFocus = transient && entry.resumesAfterInterruption
                entry.reason = "interruption"
                local(entry) { entry.player.pause() }
                emit(entry, force = true)
              }
              reportInterruption(began = true, shouldResume = false)
              if (!transient) abandonOwnFocus()
            }
            AudioManager.AUDIOFOCUS_GAIN -> {
              reportInterruption(began = false, shouldResume = true)
              for (entry in entries.values) {
                if (!entry.resumeOnFocus) continue
                entry.resumeOnFocus = false
                entry.reason = ""
                local(entry) { entry.player.play() }
                emit(entry, force = true)
              }
            }
          // A loss that lets this one duck: the system lowers it (API 26+).
          }
        }
      }

  /** Holds the work's own focus while a player wants to play under `duckOthers`, and gives it back otherwise. Main thread. */
  private fun updateOwnFocus() {
    val gain = AudioModes.ownFocusGain(mode)
    val wanted = gain != null && entries.values.any { it.player.playWhenReady || it.resumeOnFocus }
    if (!wanted) {
      abandonOwnFocus()
      return
    }
    if (ownFocus != null) return
    if (Build.VERSION.SDK_INT >= 26) {
      val request = AudioFocusRequest.Builder(gain!!).setAudioAttributes(AudioModes.attributes(mode).audioAttributesV21.audioAttributes).setOnAudioFocusChangeListener(focusListener, main).build()
      runCatching { audioManager.requestAudioFocus(request) }
      ownFocus = request
    } else {
      @Suppress("DEPRECATION") runCatching { audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, gain!!) }
      ownFocus = focusListener
    }
  }

  private fun abandonOwnFocus() {
    val held = ownFocus ?: return
    ownFocus = null
    if (Build.VERSION.SDK_INT >= 26 && held is AudioFocusRequest) {
      runCatching { audioManager.abandonAudioFocusRequest(held) }
    } else {
      @Suppress("DEPRECATION") runCatching { audioManager.abandonAudioFocus(focusListener) }
    }
  }

  /** The Now Playing words of a queue item as Media3 metadata (a namespaced runtime's artwork only from files it may read). */
  private fun metadataOf(item: AstryxAudioSeamQueueItem): MediaMetadata {
    val metadata = MediaMetadata.Builder()
    item.title.takeIf { it.isNotEmpty() }?.let { metadata.setTitle(it) }
    item.artist.takeIf { it.isNotEmpty() }?.let { metadata.setArtist(it) }
    item.album.takeIf { it.isNotEmpty() }?.let { metadata.setAlbumTitle(it) }
    // Skipped, never failing the open.
    item.artworkUri.takeIf { it.isNotEmpty() && AstryxProjectFiles.isAllowedLocalUri(context, host.namespace, it) }?.let { metadata.setArtworkUri(Uri.parse(it)) }
    return metadata.build()
  }

  /** The queue's items as Media3 items (the player id as each media id: the session names the player), or the first source that cannot play. */
  private fun mediaItemsOf(id: String, items: List<AstryxAudioSeamQueueItem>, contentType: String?, drm: MediaItem.DrmConfiguration? = null): Pair<List<MediaItem>?, String?> {
    val out = ArrayList<MediaItem>(items.size)
    for (item in items) {
      val uri = resolveUri(item.uri) ?: return null to item.uri
      val builder = MediaItem.Builder().setUri(uri).setMediaId(id).setMediaMetadata(metadataOf(item))
      // Feature `stream-type`: an HLS playlist whose URI does not say so (Media3's HLS module plays it).
      if (contentType == "hls") builder.setMimeType(MimeTypes.APPLICATION_M3U8)
      drm?.let { builder.setDrmConfiguration(it) }
      out.add(builder.build())
    }
    return out to null
  }

  private fun queueCommand(id: String, block: (Entry) -> Unit) {
    main.post {
      val entry = entries[id] ?: return@post
      block(entry)
      emit(entry, force = true)
    }
  }

  private fun replaceQueue(request: AstryxAudioSeamQueueRequest, promise: AstryxSeamPromise<AstryxAudioSeamQueueResult>) {
    val start = request.startIndex
    if (request.items.isEmpty() || start < 0 || start >= request.items.size || start != Math.floor(start)) {
      promise.resolve(AstryxAudioSeamQueueResult("error", "invalid-option", "items: at least one; startIndex: one of them"))
      return
    }
    main.post {
      val entry = entries[request.playerId] ?: return@post promise.resolve(AstryxAudioSeamQueueResult("error", "not-found", "No such player"))
      val (items, refused) = mediaItemsOf(entry.id, request.items, entry.contentType, entry.drm)
      if (items == null) return@post promise.resolve(AstryxAudioSeamQueueResult("error", "bad-source", "Not a URL or bundled asset: $refused"))
      entry.queue = request.items
      entry.player.setMediaItems(items, start.toInt(), (request.startPosition.coerceAtLeast(0.0) * 1000).toLong())
      emit(entry, force = true)
      promise.resolve(AstryxAudioSeamQueueResult("ok", "", ""))
    }
  }

  @OptIn(UnstableApi::class)
  private fun openPlayer(request: AstryxAudioSeamOpenRequest, promise: AstryxSeamPromise<AstryxAudioSeamResult>) {
    val id = request.playerId
    val queue = request.queue?.takeIf { it.isNotEmpty() } ?: listOf(AstryxAudioSeamQueueItem(request.uri, request.title, request.artist, request.album, request.artworkUri))
    val startIndex = request.startIndex?.toInt() ?: 0
    if (startIndex < 0 || startIndex >= queue.size) {
      promise.resolve(AstryxAudioSeamResult(false, "error", "startIndex is outside the queue"))
      return
    }
    // Feature `drm`: Widevine or ClearKey (Android has no FairPlay), with its license URL and headers.
    val drm =
        when (request.drmType.orEmpty()) {
          "" -> null
          "widevine", "clearkey" -> {
            val license = request.drmLicenseUri?.takeIf { it.isNotEmpty() }
            if (license == null) {
              promise.resolve(AstryxAudioSeamResult(false, "bad-source", "${request.drmType} needs drmLicenseUri"))
              return
            }
            MediaItem.DrmConfiguration.Builder(if (request.drmType == "widevine") C.WIDEVINE_UUID else C.CLEARKEY_UUID)
                .setLicenseUri(license)
                .setLicenseRequestHeaders(request.drmHeaders.orEmpty().associate { it.name to it.value })
                .build()
          }
          else -> {
            promise.resolve(AstryxAudioSeamResult(false, "bad-source", "${request.drmType} plays on iOS; Android plays Widevine and ClearKey"))
            return
          }
        }
    val (items, refused) = mediaItemsOf(id, queue, request.contentType, drm)
    if (items == null) {
      promise.resolve(AstryxAudioSeamResult(false, "bad-source", "Not a URL or bundled asset: $refused"))
      return
    }
    val uri = items[startIndex].localConfiguration?.uri ?: Uri.EMPTY
    main.post {
      teardown(id)
      // Ids are JavaScript's: one held by another runtime's player (the app's, from a project) is refused, never shadowed.
      if (players.isHeldByAnother(id, this)) {
        promise.resolve(AstryxAudioSeamResult(false, "busy", "That playerId is in use by another runtime"))
        return@post
      }
      val skipMs = (request.skipInterval * 1000).toLong().coerceAtLeast(1000)
      val builder =
          ExoPlayer.Builder(context)
              .setSeekBackIncrementMs(skipMs)
              .setSeekForwardIncrementMs(skipMs)
              .setHandleAudioBecomingNoisy(true)
      // Feature `cache`: the app's media cache (a namespaced runtime's `cache` is ignored).
      if (request.cache == true && host.namespace == "app") builder.setMediaSourceFactory(DefaultMediaSourceFactory(MediaCache.dataSourceFactory(context)))
      // Feature `forward-buffer`: the most buffered ahead (and no more than that kept before playback starts).
      request.forwardBuffer?.takeIf { it > 0 }?.let { seconds ->
        val maxMs = (seconds * 1000).toInt().coerceAtLeast(DefaultLoadControl.DEFAULT_BUFFER_FOR_PLAYBACK_AFTER_REBUFFER_MS)
        builder.setLoadControl(
            DefaultLoadControl.Builder()
                .setBufferDurationsMs(minOf(DefaultLoadControl.DEFAULT_MIN_BUFFER_MS, maxMs), maxMs, DefaultLoadControl.DEFAULT_BUFFER_FOR_PLAYBACK_MS, DefaultLoadControl.DEFAULT_BUFFER_FOR_PLAYBACK_AFTER_REBUFFER_MS)
                .build())
      }
      val player = builder.build()
      applyAudioMode(player)
      // Feature `tracks`: captions follow the system's captioning settings until the app selects a track.
      player.trackSelectionParameters = player.trackSelectionParameters.buildUpon().setPreferredTextLanguageAndRoleFlagsToCaptioningManagerSettings(context).build()
      request.maxBitrate?.let { MediaTracks.setMaxBitrate(player, it) }
      player.setMediaItems(items, startIndex, 0L)
      val rate = if (request.rate > 0) request.rate else 1.0
      player.playbackParameters = PlaybackParameters(rate.toFloat())
      val entry =
          Entry(
              id,
              player,
              background = request.background,
              nowPlaying = request.nowPlaying,
              rate = rate,
              video = request.video == true)
      // Version 3's keys; a version-2 JavaScript sends none: full volume, unmuted, once.
      request.volume?.let { entry.volume = MediaControls.clampVolume(it) }
      request.isMuted?.let { entry.muted = it }
      request.isLooping?.let { entry.looping = it }
      request.resumesAfterInterruption?.let { entry.resumesAfterInterruption = it }
      entry.queue = queue
      entry.contentType = request.contentType
      entry.drm = drm
      if (request.repeatMode == "one") entry.looping = true
      entry.repeatAll = request.repeatMode == "all"
      applyControls(entry)
      val listener =
          object : Player.Listener {
            override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
              if (!playWhenReady) {
                entry.reason =
                    when {
                      reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_FOCUS_LOSS -> "interruption".also { reportInterruption(began = true, shouldResume = false) }
                      reason == Player.PLAY_WHEN_READY_CHANGE_REASON_AUDIO_BECOMING_NOISY -> "route"
                      reason == Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM -> ""
                      !entry.localCommand -> "remote"
                      else -> entry.reason
                    }
              } else {
                entry.hasPlayed = true
                if (!entry.localCommand) entry.reason = ""
              }
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
              if (isPlaying) startTicker()
            }

            // Feature `tracks`: the item's caption and audio tracks, once known and after every selection.
            override fun onTracksChanged(tracks: Tracks) {
              fun rowsOf(type: Int) = MediaTracks.rows(tracks, type).map { AstryxAudioSeamTrack(it.id, it.label, it.language, it.selected) }
              eventSink?.onTracks(id, rowsOf(C.TRACK_TYPE_TEXT), rowsOf(C.TRACK_TYPE_AUDIO))
            }

            // ExoPlayer's own focus: a transient loss suppresses playback (playWhenReady stays) and regaining focus lifts it.
            override fun onPlaybackSuppressionReasonChanged(playbackSuppressionReason: Int) {
              val was = entry.suppression
              entry.suppression = playbackSuppressionReason
              if (playbackSuppressionReason == Player.PLAYBACK_SUPPRESSION_REASON_TRANSIENT_AUDIO_FOCUS_LOSS) {
                reportInterruption(began = true, shouldResume = false)
                if (!entry.resumesAfterInterruption && entry.player.playWhenReady) {
                  entry.reason = "interruption"
                  local(entry) { entry.player.pause() }
                }
              } else if (was == Player.PLAYBACK_SUPPRESSION_REASON_TRANSIENT_AUDIO_FOCUS_LOSS) {
                reportInterruption(began = false, shouldResume = true)
              }
            }

            override fun onEvents(player: Player, events: Player.Events) {
              if (events.contains(Player.EVENT_PLAY_WHEN_READY_CHANGED)) updateOwnFocus()
              emit(entry, force = false)
            }

            override fun onPlayerError(error: PlaybackException) {
              Log.w(TAG, "player $id: ${error.errorCodeName}: ${LogRedaction.text(error.message)}")
              emit(entry, force = true)
            }
          }
      entry.listener = listener
      player.addListener(listener)
      entries[id] = entry
      publish(id, player, owner = this)
      player.prepare()
      // The source as scheme and host only: a media URL may be signed (LogRedaction).
      Log.d(TAG, "open $id ${LogRedaction.url(uri)} (background ${entry.background}, nowPlaying ${entry.nowPlaying})")
      emit(entry, force = true)
      promise.resolve(AstryxAudioSeamResult(true, "", ""))
    }
  }

  private fun playPlayer(id: String) {
    main.post {
      val entry = entries[id] ?: return@post
      if (entry.player.playbackState == Player.STATE_ENDED) entry.player.seekTo(0)
      entry.reason = ""
      entry.hasPlayed = true
      local(entry) { entry.player.play() }
      if (entry.nowPlaying) AstryxAudioService.attach(context, entry.player)
      emit(entry, force = true)
    }
  }

  private fun pausePlayer(id: String) {
    main.post {
      val entry = entries[id] ?: return@post
      entry.reason = ""
      local(entry) { entry.player.pause() }
      emit(entry, force = true)
    }
  }

  private fun seekPlayer(id: String, position: Double) {
    main.post {
      val entry = entries[id] ?: return@post
      entry.player.seekTo((position.coerceAtLeast(0.0) * 1000).toLong())
      emit(entry, force = true)
    }
  }

  private fun setPlayerRate(id: String, rate: Double) {
    if (rate <= 0) return
    main.post {
      val entry = entries[id] ?: return@post
      entry.rate = rate
      entry.player.playbackParameters = PlaybackParameters(rate.toFloat())
      emit(entry, force = true)
    }
  }

  private fun setPlayerVolume(id: String, volume: Double) {
    main.post {
      val entry = entries[id] ?: return@post
      entry.volume = MediaControls.clampVolume(volume)
      applyControls(entry)
      emit(entry, force = true)
    }
  }

  private fun setPlayerMuted(id: String, muted: Boolean) {
    main.post {
      val entry = entries[id] ?: return@post
      entry.muted = muted
      applyControls(entry)
      emit(entry, force = true)
    }
  }

  private fun setPlayerLooping(id: String, looping: Boolean) {
    main.post {
      val entry = entries[id] ?: return@post
      entry.looping = looping
      applyControls(entry)
      emit(entry, force = true)
    }
  }

  private fun closePlayer(id: String) {
    main.post { teardown(id) }
  }

  // Lifecycle: a player without `background` pauses when the activity leaves the foreground — and so does one with it
  // when the host cannot do background playback (BackgroundPlayback: the service never starts there), as iOS pauses
  // when the host lacks the audio background mode.
  /** The engine's runtime left the foreground (see above). */
  fun onHostPause() {
    // Picture in picture pauses the app's activity too (the window is its own activity): a video it shows keeps playing.
    main.post {
      val hostAllows = isBackgroundAvailable()
      for (entry in entries.values) {
        if (entry.video && AstryxVideoView.isInPictureInPicture(entry.id)) continue
        if ((entry.background && hostAllows) || !entry.player.playWhenReady) continue
        entry.reason = "background"
        local(entry) { entry.player.pause() }
        emit(entry, force = true)
      }
    }
  }

  private fun readLevels(request: AstryxAudioSeamLevelsRequest, promise: AstryxSeamPromise<AstryxAudioSeamLevelsResult>) {
    val requestId = request.requestId
    val raw = request.uri
    val perSamples = request.perSamples
    val progress = request.progress
    if (!(perSamples >= 1) || perSamples != Math.floor(perSamples) || perSamples > Int.MAX_VALUE) {
      promise.resolve(levelsFailure("invalid-option", "perSamples must be a whole number of 1 or more"))
      return
    }
    if (request.bytes == true) {
      if (levelReads.containsKey(requestId)) {
        promise.resolve(levelsFailure("error", "That requestId is already reading"))
        return
      }
      // Version 5: the bytes `appendLevelsBytes` staged, handed to the reader (memory only) and let go of here.
      val slices = levelBytes.remove(requestId)
      if (slices.isNullOrEmpty()) {
        promise.resolve(levelsFailure("bad-source", "No bytes were staged for this read"))
        return
      }
      startLevels(requestId, AudioLevelsReader(context, null, perSamples.toInt(), if (progress) LEVELS_CHUNK else 0, synchronized(slices) { slices.toList() }), progress, promise)
      return
    }
    // Local sources only (a bundled asset is a raw resource or an asset file in the app's package): never a remote URL.
    val scheme = Uri.parse(raw).scheme?.lowercase()
    if (scheme != null && scheme !in LOCAL_SCHEMES) {
      promise.resolve(levelsFailure("bad-source", "Levels read only local files, content URIs and bundled assets"))
      return
    }
    val uri = if (scheme == "asset") Uri.parse(raw) else resolveUri(raw)
    if (uri == null || (scheme == "asset" && !AstryxProjectFiles.isAllowedLocalUri(context, host.namespace, raw))) {
      promise.resolve(levelsFailure("bad-source", "Not a local file or bundled asset this runtime may read"))
      return
    }
    startLevels(requestId, AudioLevelsReader(context, uri, perSamples.toInt(), if (progress) LEVELS_CHUNK else 0), progress, promise)
  }

  private fun startLevels(requestId: String, reader: AudioLevelsReader, progress: Boolean, promise: AstryxSeamPromise<AstryxAudioSeamLevelsResult>) {
    if (levelReads.putIfAbsent(requestId, reader) != null) {
      promise.resolve(levelsFailure("error", "That requestId is already reading"))
      return
    }
    levelsExecutor.execute {
      val chunk: ((FloatArray, Double) -> Unit)? =
          if (progress) { levels, fraction ->
            if (levelReads[requestId] === reader) eventSink?.onLevels(requestId, levels.map { it.toDouble() }, fraction)
          } else null
      val result = reader.read(chunk)
      levelReads.remove(requestId, reader)
      if (result.reason.isNotEmpty()) {
        promise.resolve(levelsFailure(result.reason, result.message))
      } else {
        Log.d(TAG, "levels $requestId: ${result.count} at ${result.sampleRate} Hz")
        promise.resolve(AstryxAudioSeamLevelsResult("ok", "", "", result.levels.map { it.toDouble() }, result.sampleRate.toDouble(), result.count.toDouble()))
      }
    }
  }

  private fun cancelLevelRead(requestId: String) {
    levelBytes.remove(requestId)
    levelReads[requestId]?.cancel()
  }

  private fun stageLevelBytes(request: AstryxAudioSeamLevelsBytesRequest, promise: AstryxSeamPromise<AstryxAudioSeamLevelsBytesResult>) {
    val requestId = request.requestId
    val slice =
        try {
          android.util.Base64.decode(request.base64, android.util.Base64.DEFAULT)
        } catch (_: IllegalArgumentException) {
          null
        }
    val refusal =
        when {
          slice == null -> "The slice is not base64"
          requestId.isEmpty() -> "No requestId"
          levelReads.containsKey(requestId) -> "That requestId is already reading"
          else -> null
        }
    if (refusal != null || slice == null) {
      promise.resolve(AstryxAudioSeamLevelsBytesResult("error", "bad-source", refusal ?: ""))
      return
    }
    val slices = levelBytes.getOrPut(requestId) { mutableListOf() }
    synchronized(slices) { slices.add(slice) }
    promise.resolve(AstryxAudioSeamLevelsBytesResult("ok", "", ""))
  }

  private fun levelsFailure(reason: String, message: String) =
      AstryxAudioSeamLevelsResult(if (reason == "cancelled") "cancelled" else "error", if (reason == "cancelled") "" else reason, message, emptyList(), 0.0, 0.0)

  /** The runtime went away: level reads stop, every player of this runtime is released. */
  fun invalidate() {
    levelReads.values.forEach { it.cancel() }
    levelReads.clear()
    levelBytes.clear()
    main.post {
      entries.keys.toList().forEach { teardown(it) }
      abandonOwnFocus()
    }
    runCatching { audioManager.unregisterAudioDeviceCallback(deviceCallback) }
  }

  private inline fun local(entry: Entry, block: () -> Unit) {
    entry.localCommand = true
    try {
      block()
    } finally {
      entry.localCommand = false
    }
  }

  private fun startTicker() {
    main.removeCallbacks(ticker)
    main.postDelayed(ticker, TICK_MS)
  }

  /** Version 3: the entry's volume, mute and loop onto its player (MediaControls.kt). Main thread. */
  private fun applyControls(entry: Entry) {
    entry.player.volume = MediaControls.effectiveVolume(entry.volume, entry.muted)
    entry.player.repeatMode = if (entry.repeatAll && !entry.looping) Player.REPEAT_MODE_ALL else MediaControls.repeatMode(entry.looping)
  }

  private fun teardown(id: String) {
    val entry = entries.remove(id) ?: return
    // Only this runtime's entry leaves the process-wide table (PlayerTable removes nothing another owner holds).
    publish(id, null, owner = this)
    entry.listener?.let { entry.player.removeListener(it) }
    AstryxAudioService.detach(context, entry.player)
    entry.player.release()
    updateOwnFocus()
  }

  private fun statusOf(entry: Entry): String {
    val player = entry.player
    if (player.playerError != null) return "error"
    return when (player.playbackState) {
      Player.STATE_ENDED -> "ended"
      Player.STATE_BUFFERING -> "loading"
      Player.STATE_READY ->
          when {
            player.isPlaying -> "playing"
            player.playWhenReady -> "loading"
            entry.hasPlayed -> "paused"
            else -> "ready"
          }
      else -> if (entry.hasPlayed) "paused" else "loading"
    }
  }

  private fun emit(entry: Entry, force: Boolean) {
    if (entries[entry.id] !== entry) return
    val player = entry.player
    val status = statusOf(entry)
    val position = player.currentPosition.coerceAtLeast(0) / 1000.0
    val duration = player.duration.let { if (it == C.TIME_UNSET || it < 0) 0.0 else it / 1000.0 }
    val buffered = player.bufferedPosition.coerceAtLeast(0) / 1000.0
    val index = player.currentMediaItemIndex
    val repeat = if (entry.looping) "one" else if (entry.repeatAll) "all" else "off"
    val key = "$status|${"%.2f".format(position)}|${"%.2f".format(duration)}|${entry.rate}|${entry.reason}|${entry.volume}|${entry.muted}|${entry.looping}|$index|${player.mediaItemCount}|$repeat"
    if (!force && key == entry.lastSent) return
    entry.lastSent = key
    // Version 3's volume, mute and loop ride every event (a version-2 JavaScript ignores the three).
    eventSink?.onState(entry.id, status, position, duration, buffered, entry.rate, entry.reason, player.playerError?.message ?: "", entry.volume, entry.muted, entry.looping, index.toDouble(), player.mediaItemCount.toDouble(), repeat)
  }

  /**
   * A URL as is; a bare name is a bundled asset (Metro's release build on Android resolves `require('./x.m4a')` to the
   * raw resource's name, e.g. `src_audioplayer_assets_arpeggio`), played from res/raw. Null when it is neither.
   */
  private fun resolveUri(uri: String): Uri? {
    if (uri.isEmpty()) return null
    val parsed = Uri.parse(uri)
    if (!parsed.scheme.isNullOrEmpty()) {
      // A namespaced runtime plays only local files it may read (network/AstryxProjectFiles.kt).
      return if (AstryxProjectFiles.isAllowedLocalUri(context, host.namespace, uri)) parsed else null
    }
    val context = context
    @Suppress("DiscouragedApi")
    val id = context.resources.getIdentifier(uri, "raw", context.packageName)
    // android.resource://<package>/<id>: the raw resource by numeric id, as Media3's RawResourceDataSource reads it (its
    // own buildRawResourceUri is deprecated).
    return if (id != 0) Uri.Builder().scheme(ContentResolver.SCHEME_ANDROID_RESOURCE).authority(context.packageName).path(id.toString()).build() else null
  }

  internal companion object {
    const val MODULE_VERSION = 1
    /** Levels per `onLevels` chunk (or every 250 ms, whichever comes first). */
    private const val LEVELS_CHUNK = 2048
    private val LOCAL_SCHEMES = setOf("file", "content", "android.resource", "asset")
    /** Level reads run here, two at a time, never on the main thread (process-wide). */
    /** Feature `cache`: the media cache's disk work (preload, size, clear), off the main thread. */
    private val cacheWork = Executors.newSingleThreadExecutor { runnable -> Thread(runnable, "AstryxMediaCache").apply { isDaemon = true } }
    private val levelsExecutor = Executors.newFixedThreadPool(2) { runnable -> Thread(runnable, "AstryxAudioLevels").apply { isDaemon = true } }
    private const val TAG = "AstryxAudio"
    private const val TICK_MS = 250L

    /** Feature `audio-mode`: the process's audio policy (the app runtime's last `setAudioMode`; null = media focus as usual). */
    @Volatile private var mode: AstryxAudioSeamModeRequest? = null

    // The players by id and owning module for AstryxVideoView (main thread; PlayerTable), and the views waiting for one.
    private val players = PlayerTable<ExoPlayer, AstryxAudioWork>()
    private val watchers = mutableSetOf<(String) -> Unit>()

    /**
     * The open player named `id`, whichever runtime opened it, or null. Main thread. For the process-wide questions
     * only (the picture-in-picture window, which a view of the owning runtime started); a view asks with its runtime.
     */
    fun playerFor(id: String): ExoPlayer? = players.playerFor(id)

    /**
     * The open player named `id` when the runtime that opened it is `runtime` (AstryxModuleHost.runtime, compared by
     * identity), else null: a namespaced runtime's video view naming the app's player id attaches nothing, and the app's view
     * never shows a project's player. Main thread.
     */
    fun playerFor(id: String, runtime: Any): ExoPlayer? = players.playerFor(id) { owner -> owner.runtime === runtime }

    /** The runtime whose player is under `id`, or null (no such player). Main thread. */
    fun runtimeOf(id: String): Any? = players.ownerOf(id)?.runtime

    /** Calls `watcher(id)` whenever a player opens or closes. Main thread. */
    fun watch(watcher: (String) -> Unit) {
      watchers.add(watcher)
    }

    fun unwatch(watcher: (String) -> Unit) {
      watchers.remove(watcher)
    }

    /** `owner`'s player under `id` opens (`player`) or closes (null); the table changes only for `owner`'s own entry. */
    private fun publish(id: String, player: ExoPlayer?, owner: AstryxAudioWork) {
      val changed = if (player != null) players.add(id, player, owner) else players.remove(id, owner)
      if (changed) watchers.toList().forEach { it(id) }
    }
  }
}

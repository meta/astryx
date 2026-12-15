// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The media session service for AstryxAudioModule's `nowPlaying` player: Media3's
// MediaSessionService posts the media notification (title, artist, artwork, play/pause, ±skip, a seek bar), takes
// lock-screen, Bluetooth and headphone commands through the session, and runs as a foreground service of type
// mediaPlayback while the player plays, so playback continues with the screen off or the app in the background.
//
// The modules keep their players (one module per runtime: the app's, and each project Astryx Preview runs); each hands
// the `nowPlaying` player that last started here (`attach`) and takes it back when it frees it (`detach`). The session
// shows the player that started last among those attached (NowPlayingCandidates): detaching it re-points the session to
// the next one, so a project's teardown never takes the app's media controls away (iOS:
// AstryxAudioRegistry). The service starts on the first attach and stops when no attached player is left or, after the
// task is swiped away, when nothing plays. Declared in the package's AndroidManifest.xml (merged into the app).
package org.astryx.platform.media

import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.media3.common.Player
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import org.astryx.platform.LogRedaction

/** Public: a manifest component (a Service the system instantiates by name). */
public class AstryxAudioService : MediaSessionService() {
  private var session: MediaSession? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
    val player = pending
    pending = null
    // Started for a player that was detached before the service came up: nothing to show, so do not linger.
    if (player != null) bind(player) else stopSelf()
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

  override fun onTaskRemoved(rootIntent: Intent?) {
    // Media3's guidance: keep playing after the task is swiped away only while something actually plays — any attached
    // player's, not only the session's (another runtime's older player may still be playing behind a paused current one).
    if (!candidates.any { isPlaying(it) }) stopSelf()
  }

  private fun isPlaying(player: Player): Boolean = player.playWhenReady && player.mediaItemCount > 0 && player.playbackState != Player.STATE_ENDED

  override fun onDestroy() {
    session?.release()
    session = null
    if (instance === this) instance = null
    super.onDestroy()
  }

  private fun bind(player: Player) {
    val current = session
    if (current == null) {
      val created = MediaSession.Builder(this, player).setId(SESSION_ID).build()
      session = created
      addSession(created)
    } else if (current.player !== player) {
      current.player = player
    }
    Log.d(TAG, "session player: ${player.mediaMetadata.title}")
  }

  /** `player` left the candidates: the session moves to `next` (the one that started last) or ends with none. */
  private fun unbind(player: Player, next: Player?) {
    val current = session ?: return
    if (current.player !== player) return
    if (next != null) {
      current.player = next
      Log.d(TAG, "session player: ${next.mediaMetadata.title} (the detached one's runtime closed)")
      return
    }
    removeSession(current)
    current.release()
    session = null
    stopSelf()
  }

  internal companion object {
    private const val TAG = "AstryxAudioService"
    private const val SESSION_ID = "astryx-audio"
    private var instance: AstryxAudioService? = null
    private var pending: Player? = null
    /** Every attached player across runtimes, in the order they last started; the last is the session's. */
    private val candidates = NowPlayingCandidates<Player>()

    /** The host declaration background playback was found missing, logged once per process (BackgroundPlayback). */
    @Volatile private var warnedMissing: String? = null

    /**
     * Hands `player` to the session (starting the service the first time). Main thread. When the host did not declare
     * what the foreground service needs (BackgroundPlayback: the component, FOREGROUND_SERVICE on API 28+,
     * FOREGROUND_SERVICE_MEDIA_PLAYBACK on API 34+ — the app's to declare) it does nothing and logs once:
     * the player keeps playing inline, without the notification, the remote controls or background continuation
     * (`isBackgroundAvailable()` is false, so JavaScript knows beforehand). Starting the service would have Media3's
     * MediaNotificationManager call startForeground, which the framework refuses with a SecurityException — swallowed by
     * Media3 on API 29+ behind a misleading log, with the service left running without foreground status until the
     * system stops it; fatal on API 28 (BackgroundPlayback.kt has the measurements).
     */
    fun attach(context: Context, player: Player) {
      val missing = BackgroundPlayback.missingDeclaration(context)
      if (missing != null) {
        if (warnedMissing != missing) {
          warnedMissing = missing
          Log.w(TAG, "not started: the app does not declare $missing; the media notification, lock-screen controls and background playback are off (AstryxAudio.isBackgroundAvailable() is false)")
        }
        return
      }
      candidates.start(player)
      val service = instance
      if (service != null) {
        service.bind(player)
        return
      }
      pending = player
      try {
        context.startService(Intent(context, AstryxAudioService::class.java))
      } catch (error: Exception) {
        // Not allowed from the background on Android 12+ without a foreground start: playback goes on without the
        // notification; the next attach from the foreground starts it.
        Log.w(TAG, "start: ${LogRedaction.text(error.message)}")
        pending = null
      }
    }

    /**
     * Takes `player` back: if the session holds it, the session moves to the attached player that started last (another
     * runtime's, as likely as not), and the service stops only when none is left. Main thread.
     */
    fun detach(context: Context, player: Player) {
      val wasCurrent = candidates.remove(player)
      val next = candidates.current
      if (pending === player) pending = next
      if (wasCurrent) instance?.unbind(player, next)
    }
  }
}

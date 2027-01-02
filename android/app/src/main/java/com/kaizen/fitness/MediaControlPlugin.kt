package com.kaizen.fitness

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.SystemClock
import android.provider.Settings
import android.view.KeyEvent
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "MediaControl")
class MediaControlPlugin : Plugin() {
    private fun listenerComponent(): ComponentName {
        return ComponentName(context.applicationContext, KaizenMediaListenerService::class.java)
    }

    private fun hasNotificationListenerAccess(): Boolean {
        return try {
            val flat = Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners"
            ) ?: return false
            val target = listenerComponent().flattenToString()
            flat.split(":").any { it.equals(target, ignoreCase = true) || it.contains(context.packageName) }
        } catch (_: Exception) {
            false
        }
    }

    private fun isSystemMusicActive(): Boolean {
        return try {
            val audioManager =
                context.applicationContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
                    ?: return false
            audioManager.isMusicActive
        } catch (_: Exception) {
            false
        }
    }

    private fun isActivelyPlayingState(state: Int?): Boolean {
        return state == PlaybackState.STATE_PLAYING ||
            state == PlaybackState.STATE_BUFFERING ||
            state == PlaybackState.STATE_FAST_FORWARDING ||
            state == PlaybackState.STATE_REWINDING
    }

    private fun getActiveController(): MediaController? {
        if (!hasNotificationListenerAccess()) return null
        return try {
            val manager =
                context.applicationContext.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager
                    ?: return null
            val controllers = manager.getActiveSessions(listenerComponent())
            if (controllers.isNullOrEmpty()) return null
            controllers.firstOrNull { isActivelyPlayingState(it.playbackState?.state) }
                ?: controllers.firstOrNull { controller ->
                    val meta = controller.metadata
                    val title = meta?.getString(MediaMetadata.METADATA_KEY_TITLE)
                        ?: meta?.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE)
                    !title.isNullOrBlank()
                }
                ?: controllers.firstOrNull()
        } catch (_: SecurityException) {
            null
        } catch (_: Exception) {
            null
        }
    }

    private fun dispatchMediaKey(keyCode: Int): Boolean {
        return try {
            val audioManager =
                context.applicationContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
                    ?: return false
            val eventTime = SystemClock.uptimeMillis()
            val downEvent = KeyEvent(eventTime, eventTime, KeyEvent.ACTION_DOWN, keyCode, 0)
            val upEvent = KeyEvent(eventTime, eventTime + 10, KeyEvent.ACTION_UP, keyCode, 0)
            audioManager.dispatchMediaKeyEvent(downEvent)
            audioManager.dispatchMediaKeyEvent(upEvent)
            true
        } catch (_: Exception) {
            false
        }
    }

    @PluginMethod
    fun getNowPlaying(call: PluginCall) {
        val result = JSObject()
        val hasPerm = hasNotificationListenerAccess()
        val systemPlaying = isSystemMusicActive()
        result.put("hasPermission", hasPerm)
        if (!hasPerm) {
            result.put("isPlaying", systemPlaying)
            result.put("title", "")
            result.put("artist", "")
            result.put("album", "")
            result.put("sourceApp", "")
            call.resolve(result)
            return
        }

        val controller = getActiveController()
        if (controller == null) {
            result.put("isPlaying", systemPlaying)
            result.put("title", "")
            result.put("artist", "")
            result.put("album", "")
            result.put("sourceApp", "")
            call.resolve(result)
            return
        }

        val meta = controller.metadata
        val pbState = controller.playbackState?.state
        val isPlaying = if (pbState != null && pbState != PlaybackState.STATE_NONE) {
            isActivelyPlayingState(pbState)
        } else {
            systemPlaying
        }
        val title = meta?.getString(MediaMetadata.METADATA_KEY_TITLE)
            ?: meta?.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE)
            ?: ""
        val artist = meta?.getString(MediaMetadata.METADATA_KEY_ARTIST)
            ?: meta?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
            ?: meta?.getString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE)
            ?: ""
        val album = meta?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: ""
        val sourceApp = controller.packageName ?: ""

        result.put("isPlaying", isPlaying)
        result.put("title", title)
        result.put("artist", artist)
        result.put("album", album)
        result.put("sourceApp", sourceApp)
        call.resolve(result)
    }

    @PluginMethod
    fun openNotificationAccessSettings(call: PluginCall) {
        try {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Could not open notification access settings.", e)
        }
    }

    @PluginMethod
    fun playPause(call: PluginCall) {
        val controller = getActiveController()
        if (controller != null) {
            val state = controller.playbackState?.state
            val currentlyPlaying = if (state != null && state != PlaybackState.STATE_NONE) {
                isActivelyPlayingState(state)
            } else {
                isSystemMusicActive()
            }
            if (currentlyPlaying) {
                controller.transportControls.pause()
            } else {
                controller.transportControls.play()
            }
            call.resolve()
            return
        }
        dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
        call.resolve()
    }

    @PluginMethod
    fun next(call: PluginCall) {
        val controller = getActiveController()
        if (controller != null) {
            controller.transportControls.skipToNext()
            call.resolve()
            return
        }
        dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_NEXT)
        call.resolve()
    }

    @PluginMethod
    fun previous(call: PluginCall) {
        val controller = getActiveController()
        if (controller != null) {
            controller.transportControls.skipToPrevious()
            call.resolve()
            return
        }
        dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PREVIOUS)
        call.resolve()
    }
}

package com.kaizen.fitness

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.net.Uri
import android.os.SystemClock
import android.provider.Settings
import android.util.Base64
import android.view.KeyEvent
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

@CapacitorPlugin(name = "MediaControl")
class MediaControlPlugin : Plugin() {
    private var lastArtworkKey: String? = null
    private var lastArtworkDataUri: String? = null

    private companion object {
        const val ARTWORK_MAX_PX = 96
        const val ARTWORK_JPEG_QUALITY = 80
    }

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

    private fun calculateInSampleSize(rawWidth: Int, rawHeight: Int, reqSize: Int): Int {
        var inSampleSize = 1
        if (rawHeight > reqSize || rawWidth > reqSize) {
            val halfHeight = rawHeight / 2
            val halfWidth = rawWidth / 2
            while (halfHeight / inSampleSize >= reqSize && halfWidth / inSampleSize >= reqSize) {
                inSampleSize *= 2
            }
        }
        return inSampleSize
    }

    private fun decodeUriBitmap(uriString: String): Bitmap? {
        return try {
            val uri = Uri.parse(uriString)
            val scheme = uri.scheme?.lowercase() ?: return null
            if (scheme != "content" && scheme != "file" && scheme != "android.resource") {
                return null
            }

            val boundsOptions = BitmapFactory.Options().apply {
                inJustDecodeBounds = true
            }
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, boundsOptions)
            } ?: return null

            if (boundsOptions.outWidth <= 0 || boundsOptions.outHeight <= 0) {
                return null
            }

            val decodeOptions = BitmapFactory.Options().apply {
                inSampleSize = calculateInSampleSize(
                    boundsOptions.outWidth,
                    boundsOptions.outHeight,
                    ARTWORK_MAX_PX
                )
            }
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, decodeOptions)
            }
        } catch (_: Exception) {
            null
        } catch (_: OutOfMemoryError) {
            null
        }
    }

    private fun encodeScaledJpegDataUri(source: Bitmap, recycleSource: Boolean): String? {
        var scaled: Bitmap? = null
        return try {
            val maxDim = max(source.width, source.height)
            val target = if (maxDim > ARTWORK_MAX_PX && maxDim > 0) {
                val scale = ARTWORK_MAX_PX.toFloat() / maxDim.toFloat()
                val w = max(1, (source.width * scale).roundToInt())
                val h = max(1, (source.height * scale).roundToInt())
                Bitmap.createScaledBitmap(source, w, h, true).also {
                    if (it !== source) scaled = it
                }
            } else {
                source
            }
            val out = ByteArrayOutputStream()
            target.compress(Bitmap.CompressFormat.JPEG, ARTWORK_JPEG_QUALITY, out)
            val encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
            if (encoded.isNullOrEmpty()) null else "data:image/jpeg;base64,$encoded"
        } catch (_: Exception) {
            null
        } finally {
            scaled?.let {
                if (!it.isRecycled) it.recycle()
            }
            if (recycleSource && !source.isRecycled) {
                source.recycle()
            }
        }
    }

    private fun drawableToPngDataUri(drawable: Drawable): String? {
        var bitmap: Bitmap? = null
        var ownsBitmap = false
        var scaled: Bitmap? = null
        return try {
            val source = if (drawable is BitmapDrawable && drawable.bitmap != null) {
                drawable.bitmap
            } else {
                ownsBitmap = true
                Bitmap.createBitmap(ARTWORK_MAX_PX, ARTWORK_MAX_PX, Bitmap.Config.ARGB_8888).also {
                    bitmap = it
                    val canvas = Canvas(it)
                    drawable.setBounds(0, 0, canvas.width, canvas.height)
                    drawable.draw(canvas)
                }
            }
            val maxDim = max(source.width, source.height)
            val target = if (maxDim > ARTWORK_MAX_PX && maxDim > 0) {
                val scale = ARTWORK_MAX_PX.toFloat() / maxDim.toFloat()
                val w = max(1, (source.width * scale).roundToInt())
                val h = max(1, (source.height * scale).roundToInt())
                Bitmap.createScaledBitmap(source, w, h, true).also {
                    if (it !== source) scaled = it
                }
            } else {
                source
            }
            val out = ByteArrayOutputStream()
            target.compress(Bitmap.CompressFormat.PNG, 100, out)
            val encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
            if (encoded.isNullOrEmpty()) null else "data:image/png;base64,$encoded"
        } catch (_: Exception) {
            null
        } finally {
            scaled?.let {
                if (!it.isRecycled) it.recycle()
            }
            if (ownsBitmap) {
                bitmap?.let {
                    if (!it.isRecycled) it.recycle()
                }
            }
        }
    }

    private fun extractArtworkDataUri(
        controller: MediaController,
        meta: MediaMetadata?,
        cacheKey: String
    ): String? {
        if (cacheKey == lastArtworkKey && !lastArtworkDataUri.isNullOrEmpty()) {
            return lastArtworkDataUri
        }

        val embeddedBitmap = try {
            meta?.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
                ?: meta?.getBitmap(MediaMetadata.METADATA_KEY_ART)
        } catch (_: Exception) {
            null
        }

        val encoded: String? = if (embeddedBitmap != null && !embeddedBitmap.isRecycled) {
            encodeScaledJpegDataUri(embeddedBitmap, recycleSource = false)
        } else {
            val uriString = meta?.getString(MediaMetadata.METADATA_KEY_ALBUM_ART_URI)
                ?: meta?.getString(MediaMetadata.METADATA_KEY_ART_URI)
            val uriBitmap = if (!uriString.isNullOrBlank()) decodeUriBitmap(uriString) else null
            if (uriBitmap != null) {
                encodeScaledJpegDataUri(uriBitmap, recycleSource = true)
            } else {
                try {
                    val pkg = controller.packageName
                    if (!pkg.isNullOrBlank()) {
                        val icon = context.packageManager.getApplicationIcon(pkg)
                        drawableToPngDataUri(icon)
                    } else {
                        null
                    }
                } catch (_: Exception) {
                    null
                }
            }
        }

        lastArtworkKey = cacheKey
        lastArtworkDataUri = encoded
        return encoded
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
            result.put("artwork", "")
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
            result.put("artwork", "")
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
        val cacheKey = "$sourceApp|$title|$artist|$album"
        val artwork = extractArtworkDataUri(controller, meta, cacheKey) ?: ""

        result.put("isPlaying", isPlaying)
        result.put("title", title)
        result.put("artist", artist)
        result.put("album", album)
        result.put("sourceApp", sourceApp)
        result.put("artwork", artwork)
        call.resolve(result)
    }

    @PluginMethod
    fun launchMusicApp(call: PluginCall) {
        val requestedPkg = call.getString("packageName")?.trim().orEmpty()
        val pkg = requestedPkg.ifEmpty { getActiveController()?.packageName.orEmpty() }
        val url = call.getString("url")?.trim().orEmpty()

        var launched = false

        if (url.isNotEmpty() && Regex("^(https?://|spotify:|youtubemusic:|music:)", RegexOption.IGNORE_CASE).containsMatchIn(url)) {
            try {
                val viewIntent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(viewIntent)
                launched = true
            } catch (_: Exception) {
                launched = false
            }
        }

        if (!launched && pkg.isNotEmpty()) {
            try {
                val launchIntent = context.packageManager.getLaunchIntentForPackage(pkg)?.apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (launchIntent != null) {
                    context.startActivity(launchIntent)
                    launched = true
                }
            } catch (_: Exception) {
                launched = false
            }
        }

        if (!launched) {
            try {
                val musicIntent = Intent.makeMainSelectorActivity(
                    Intent.ACTION_MAIN,
                    Intent.CATEGORY_APP_MUSIC
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(musicIntent)
                launched = true
            } catch (_: Exception) {
                launched = false
            }
        }

        call.resolve(JSObject().put("launched", launched))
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

    override fun handleOnDestroy() {
        lastArtworkKey = null
        lastArtworkDataUri = null
        super.handleOnDestroy()
    }
}

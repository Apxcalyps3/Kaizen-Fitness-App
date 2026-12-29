package com.kaizen.fitness

import android.content.Context
import android.media.AudioManager
import android.os.SystemClock
import android.view.KeyEvent
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "MediaControl")
class MediaControlPlugin : Plugin() {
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
    fun playPause(call: PluginCall) {
        dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
        call.resolve()
    }

    @PluginMethod
    fun next(call: PluginCall) {
        dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_NEXT)
        call.resolve()
    }

    @PluginMethod
    fun previous(call: PluginCall) {
        dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PREVIOUS)
        call.resolve()
    }
}

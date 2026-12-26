package com.kaizen.fitness

import android.speech.tts.TextToSpeech
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.Locale

@CapacitorPlugin(name = "VoiceCoach")
class VoiceCoachPlugin : Plugin(), TextToSpeech.OnInitListener {
    private var tts: TextToSpeech? = null
    private var isReady: Boolean = false
    private var pendingUtterance: String? = null
    private var pendingRate: Float = 1.02f

    override fun load() {
        super.load()
        try {
            tts = TextToSpeech(context.applicationContext, this)
        } catch (_: Exception) {
            tts = null
            isReady = false
        }
    }

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) {
            isReady = false
            pendingUtterance = null
            return
        }
        val engine = tts ?: return
        val localeResult = engine.setLanguage(Locale.getDefault())
        if (
            localeResult == TextToSpeech.LANG_MISSING_DATA ||
            localeResult == TextToSpeech.LANG_NOT_SUPPORTED
        ) {
            engine.setLanguage(Locale.US)
        }
        isReady = true
        val queued = pendingUtterance
        if (!queued.isNullOrBlank()) {
            pendingUtterance = null
            speakInternal(queued, pendingRate)
        }
    }

    private fun speakInternal(text: String, rate: Float) {
        val engine = tts ?: return
        engine.setSpeechRate(rate.coerceIn(0.6f, 1.6f))
        engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, "kaizen_voice_cue")
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        call.resolve(JSObject().put("available", true))
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text")?.trim().orEmpty()
        if (text.isEmpty()) {
            call.resolve()
            return
        }
        val rate = call.getDouble("rate")?.toFloat() ?: 1.02f
        if (!isReady) {
            pendingUtterance = text
            pendingRate = rate
            call.resolve()
            return
        }
        try {
            speakInternal(text, rate)
        } catch (_: Exception) {
            // Ignore TTS engine errors safely.
        }
        call.resolve()
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        pendingUtterance = null
        try {
            tts?.stop()
        } catch (_: Exception) {
            // Ignore TTS stop errors safely.
        }
        call.resolve()
    }

    override fun handleOnDestroy() {
        pendingUtterance = null
        isReady = false
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Exception) {
            // Ignore cleanup errors safely.
        }
        tts = null
        super.handleOnDestroy()
    }
}

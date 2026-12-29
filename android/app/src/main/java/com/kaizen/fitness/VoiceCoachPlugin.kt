package com.kaizen.fitness

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.Locale

@CapacitorPlugin(name = "VoiceCoach")
class VoiceCoachPlugin : Plugin(), TextToSpeech.OnInitListener {
    private var tts: TextToSpeech? = null
    private var audioManager: AudioManager? = null
    private var focusRequest: AudioFocusRequest? = null
    private var isReady: Boolean = false
    private var pendingUtterance: String? = null
    private var pendingRate: Float = 1.02f
    private var pendingGender: String = "system"

    override fun load() {
        super.load()
        try {
            audioManager =
                context.applicationContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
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
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) {
                abandonAudioFocus()
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                abandonAudioFocus()
            }

            override fun onError(utteranceId: String?, errorCode: Int) {
                abandonAudioFocus()
            }
        })
        isReady = true
        val queued = pendingUtterance
        if (!queued.isNullOrBlank()) {
            pendingUtterance = null
            speakInternal(queued, pendingRate, pendingGender)
        }
    }

    private fun requestDuckFocus() {
        val manager = audioManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
                val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attrs)
                    .setWillPauseWhenDucked(false)
                    .setAcceptsDelayedFocusGain(false)
                    .build()
                focusRequest = req
                manager.requestAudioFocus(req)
            } else {
                @Suppress("DEPRECATION")
                manager.requestAudioFocus(
                    null,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                )
            }
        } catch (_: Exception) {
            // Ignore audio focus failures safely.
        }
    }

    private fun abandonAudioFocus() {
        val manager = audioManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                focusRequest?.let { manager.abandonAudioFocusRequest(it) }
                focusRequest = null
            } else {
                @Suppress("DEPRECATION")
                manager.abandonAudioFocus(null)
            }
        } catch (_: Exception) {
            // Ignore safely.
        }
    }

    private fun pickVoiceForGender(engine: TextToSpeech, gender: String): Voice? {
        if (gender == "system") return null
        val voices = try {
            engine.voices
        } catch (_: Exception) {
            null
        } ?: return null

        val lang = Locale.getDefault().language.lowercase(Locale.ROOT)
        val langVoices = voices.filter {
            it.locale.language.lowercase(Locale.ROOT) == lang
        }.ifEmpty {
            voices.filter { it.locale.language.lowercase(Locale.ROOT) == "en" }
        }

        val maleHints = listOf("male", "iom", "rjs", "tpd", "david", "daniel", "guy", "matthew", "alex", "-m")
        val femaleHints = listOf("female", "iof", "sfg", "tpc", "samantha", "karen", "victoria", "aria", "jenny", "zira", "-f")

        val hints = if (gender == "male") maleHints else femaleHints
        val excludeHints = if (gender == "male") listOf("female") else listOf("male")

        return langVoices.firstOrNull { voice ->
            val n = voice.name.lowercase(Locale.ROOT)
            hints.any { h -> n.contains(h) } && excludeHints.none { ex -> n.contains(ex) }
        } ?: langVoices.firstOrNull { voice ->
            val n = voice.name.lowercase(Locale.ROOT)
            hints.any { h -> n.contains(h) }
        }
    }

    private fun speakInternal(text: String, rate: Float, gender: String) {
        val engine = tts ?: return
        pickVoiceForGender(engine, gender)?.let {
            try {
                engine.voice = it
            } catch (_: Exception) {}
        }
        requestDuckFocus()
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
        val gender = call.getString("gender")?.lowercase(Locale.ROOT) ?: "system"
        if (!isReady) {
            pendingUtterance = text
            pendingRate = rate
            pendingGender = gender
            call.resolve()
            return
        }
        try {
            speakInternal(text, rate, gender)
        } catch (_: Exception) {
            abandonAudioFocus()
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
        abandonAudioFocus()
        call.resolve()
    }

    override fun handleOnDestroy() {
        pendingUtterance = null
        isReady = false
        abandonAudioFocus()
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

package com.kaizen.fitness

import android.service.notification.NotificationListenerService

/**
 * Lightweight NotificationListenerService enabling Kaizen's MediaControlPlugin
 * to query active MediaSession metadata (Now Playing title, artist, playback state)
 * and control transport directly once the user grants Notification Access.
 */
class KaizenMediaListenerService : NotificationListenerService()

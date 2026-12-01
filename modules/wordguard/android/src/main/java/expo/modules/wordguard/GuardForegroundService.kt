package expo.modules.wordguard

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

class GuardForegroundService : Service() {
  override fun onCreate() {
    super.onCreate()
    running = true
    Prefs.init(this)
    ensureChannel(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    Prefs.init(this)
    if (!Prefs.keepAlive || !Prefs.monitoring) {
      running = false
      stopSelf()
      return START_NOT_STICKY
    }
    running = true
    val notif = buildNotification(this)
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NOTIF_ID, notif)
    }
    return START_STICKY
  }

  override fun onTaskRemoved(rootIntent: Intent?) {
    super.onTaskRemoved(rootIntent)
    Prefs.init(this)
    if (Prefs.keepAlive && Prefs.monitoring) {
      updateNotification(this)
    }
  }

  override fun onDestroy() {
    running = false
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  companion object {
    const val CH = "wordguard_status"
    const val NOTIF_ID = 1001
    @Volatile var running = false

    private fun ensureChannel(c: Context) {
      if (Build.VERSION.SDK_INT >= 26) {
        val nm = c.getSystemService(NotificationManager::class.java)
        if (nm?.getNotificationChannel(CH) == null) {
          val ch = NotificationChannel(CH, "WordGuard background protection", NotificationManager.IMPORTANCE_LOW).apply {
            setShowBadge(false)
            enableVibration(false)
            setSound(null, null)
          }
          nm?.createNotificationChannel(ch)
        }
      }
    }

    @Suppress("DEPRECATION")
    private fun buildNotification(c: Context): Notification {
      val activeRules = try {
        Db.get(c).rules().count { it.enabled }
      } catch (_: Exception) {
        0
      }
      val isPaused = Prefs.pausedUntil > System.currentTimeMillis()
      val title = when {
        !WordGuardService.connected -> "WordGuard needs Accessibility"
        isPaused -> "WordGuard is paused"
        else -> "WordGuard is active"
      }
      val body = when {
        !WordGuardService.connected -> "Tap to enable Accessibility Service"
        isPaused -> "Tap to resume word protection"
        else -> "Protecting $activeRules ${if (activeRules == 1) "rule" else "rules"} on-device"
      }
      val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(c, CH) else Notification.Builder(c)
      b.setSmallIcon(R.drawable.ic_notification)
        .setColor(0xFF3B82F6.toInt())
        .setContentTitle(title)
        .setContentText(body)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
      c.packageManager.getLaunchIntentForPackage(c.packageName)?.let {
        it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        b.setContentIntent(
          PendingIntent.getActivity(c, 1, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        )
      }
      return b.build()
    }

    fun updateNotification(c: Context) {
      if (!running) return
      val app = c.applicationContext
      Prefs.init(app)
      if (!Prefs.keepAlive || !Prefs.monitoring) return
      ensureChannel(app)
      try {
        app.getSystemService(NotificationManager::class.java)?.notify(NOTIF_ID, buildNotification(app))
      } catch (_: Exception) {}
    }

    fun sync(c: Context) {
      val app = c.applicationContext
      Prefs.init(app)
      val intent = Intent(app, GuardForegroundService::class.java)
      if (Prefs.keepAlive && Prefs.monitoring) {
        if (running) {
          updateNotification(app)
          return
        }
        try {
          if (Build.VERSION.SDK_INT >= 26) app.startForegroundService(intent)
          else app.startService(intent)
        } catch (_: Exception) {}
      } else {
        running = false
        try {
          app.stopService(intent)
        } catch (_: Exception) {}
      }
    }
  }
}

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
    Prefs.init(this)
    if (Build.VERSION.SDK_INT >= 26) {
      val nm = getSystemService(NotificationManager::class.java)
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

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    Prefs.init(this)
    if (!Prefs.keepAlive || !Prefs.monitoring) {
      stopSelf()
      return START_NOT_STICKY
    }
    promoteForeground()
    return START_STICKY
  }

  override fun onTaskRemoved(rootIntent: Intent?) {
    super.onTaskRemoved(rootIntent)
    Prefs.init(this)
    if (Prefs.keepAlive && Prefs.monitoring) {
      promoteForeground()
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  @Suppress("DEPRECATION")
  private fun promoteForeground() {
    val activeRules = try {
      Db.get(this).rules().count { it.enabled }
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
    val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CH) else Notification.Builder(this)
    b.setSmallIcon(R.drawable.ic_notification)
      .setColor(0xFF3B82F6.toInt())
      .setContentTitle(title)
      .setContentText(body)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      b.setContentIntent(
        PendingIntent.getActivity(this, 1, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      )
    }
    val notif = b.build()
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NOTIF_ID, notif)
    }
  }

  companion object {
    const val CH = "wordguard_status"
    const val NOTIF_ID = 1001

    fun sync(c: Context) {
      val app = c.applicationContext
      Prefs.init(app)
      val intent = Intent(app, GuardForegroundService::class.java)
      if (Prefs.keepAlive && Prefs.monitoring) {
        try {
          if (Build.VERSION.SDK_INT >= 26) app.startForegroundService(intent)
          else app.startService(intent)
        } catch (_: Exception) {}
      } else {
        try {
          app.stopService(intent)
        } catch (_: Exception) {}
      }
    }
  }
}

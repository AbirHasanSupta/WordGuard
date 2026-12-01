package expo.modules.wordguard

import android.accessibilityservice.AccessibilityService
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.text.Normalizer

class WordGuardService : AccessibilityService() {
  private val hd = Handler(Looper.getMainLooper())
  private val pending = HashMap<Int, Runnable>()
  private val seen = HashMap<Int, MutableSet<String>>()

  override fun onServiceConnected() {
    super.onServiceConnected()
    Prefs.init(this)
    if (Build.VERSION.SDK_INT >= 26) {
      val ch = NotificationChannel(CH, "WordGuard alerts", NotificationManager.IMPORTANCE_HIGH)
      ch.enableVibration(false)
      getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
    }
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    hd.removeCallbacksAndMessages(null)
    pending.clear()
    super.onDestroy()
  }

  override fun onAccessibilityEvent(e: AccessibilityEvent?) {
    if (e == null || e.eventType != AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED) return
    Prefs.init(this)
    val pkg = e.packageName?.toString() ?: ""
    if (pkg == packageName || !Prefs.active() || !Prefs.appOn(pkg)) return
    val node = e.source ?: return
    val key = node.hashCode()
    pending.remove(key)?.let { hd.removeCallbacks(it) }
    val r = Runnable {
      pending.remove(key)
      process(node, pkg, key)
    }
    pending[key] = r
    hd.postDelayed(r, DELAY)
  }

  private fun read(node: AccessibilityNodeInfo): String? {
    if (!node.refresh()) return null
    return node.text?.toString()?.let { Normalizer.normalize(it, Normalizer.Form.NFC) }
  }

  private fun del(t: String, pkg: String): List<Hit> =
    Matcher.find(t, Db.get(this).rules(), Prefs.variations, pkg).filter { it.rule.mode != "alert" }

  private fun process(node: AccessibilityNodeInfo, pkg: String, key: Int) {
    if (!Prefs.active() || !Prefs.appOn(pkg)) return
    if (!node.refresh() || node.isPassword) return
    if (Build.VERSION.SDK_INT >= 26 && node.isShowingHintText) return
    val text = node.text?.toString()?.let { Normalizer.normalize(it, Normalizer.Form.NFC) } ?: return
    val db = Db.get(this)
    val hits = Matcher.find(text, db.rules(), Prefs.variations, pkg)
    if (seen.size > 64) seen.clear()
    val set = seen.getOrPut(key) { mutableSetOf() }
    if (hits.isEmpty()) {
      set.clear()
      return
    }
    val counts = HashMap<Long, Int>()
    val tagged = hits.map { x ->
      val n = (counts[x.rule.id] ?: 0) + 1
      counts[x.rule.id] = n
      x to "${x.rule.id}#$n"
    }
    val fresh = tagged.filter { it.second !in set }
    set.clear()
    set.addAll(tagged.map { it.second })
    val ao = Prefs.alertOnly(pkg)
    val targets = if (ao) emptyList() else hits.filter { it.rule.mode != "alert" }
    if (fresh.isEmpty() && targets.isEmpty()) return

    val finish = { ok: Boolean ->
      fresh.forEach { (x, _) ->
        val m = if (ao) "alert" else x.rule.mode
        val good = m == "alert" || ok
        if (m != "restrict" || !good) alert(x.rule.word, !good)
        db.log(x.rule.word, pkg, m, good)
      }
    }
    if (targets.isEmpty()) finish(true) else remove(node, text, targets, pkg, finish)
  }

  private fun ranges(text: String, hits: List<Hit>): List<IntArray> {
    val out = ArrayList<IntArray>()
    for (x in hits.sortedBy { it.start }) {
      val l = out.lastOrNull()
      if (l != null && x.start <= l[1]) l[1] = maxOf(l[1], x.end) else out.add(intArrayOf(x.start, x.end))
    }
    for (r in out) {
      if (r[1] < text.length && text[r[1]] == ' ' && (r[0] == 0 || text[r[0] - 1] == ' ')) r[1]++
    }
    return out
  }

  private fun select(node: AccessibilityNodeInfo, s: Int, e: Int) {
    val b = Bundle().apply {
      putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, s)
      putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, e)
    }
    node.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, b)
  }

  private fun cut(node: AccessibilityNodeInfo, pkg: String): Boolean {
    if (!Prefs.cut) return false
    val t = read(node) ?: return false
    val targets = del(t, pkg)
    if (targets.isEmpty()) return true
    var all = true
    for (r in ranges(t, targets).asReversed()) {
      select(node, r[0], r[1])
      all = node.performAction(AccessibilityNodeInfo.ACTION_CUT) && all
    }
    return all
  }

  private fun remove(node: AccessibilityNodeInfo, text: String, hits: List<Hit>, pkg: String, done: (Boolean) -> Unit) {
    val rs = ranges(text, hits)
    val sb = StringBuilder(text)
    for (r in rs.asReversed()) sb.delete(r[0], r[1])
    val sel = node.textSelectionStart
    val pos = if (sel < 0) sb.length
    else (sel - rs.sumOf { (minOf(it[1], sel) - it[0]).coerceAtLeast(0) }).coerceIn(0, sb.length)
    val a = Bundle().apply {
      putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, sb.toString())
    }
    if (node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, a)) {
      select(node, pos, pos)
      hd.postDelayed({
        val t = read(node)
        if (t == null || del(t, pkg).isEmpty()) done(true) else done(cut(node, pkg))
      }, VERIFY)
    } else {
      done(cut(node, pkg))
    }
  }

  @Suppress("DEPRECATION")
  private fun alert(word: String, failed: Boolean) {
    if (Prefs.notif) {
      val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CH) else Notification.Builder(this)
      b.setSmallIcon(R.drawable.ic_notification)
        .setColor(0xFF3B82F6.toInt())
        .setContentTitle("WordGuard")
        .setContentText(if (failed) "Could not remove: $word" else "Restricted word: $word")
        .setAutoCancel(true)
      packageManager.getLaunchIntentForPackage(packageName)?.let {
        b.setContentIntent(PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
      }
      getSystemService(NotificationManager::class.java)?.notify(word.lowercase().hashCode(), b.build())
    }
    if (Prefs.vib) {
      val v = if (Build.VERSION.SDK_INT >= 31) {
        getSystemService(VibratorManager::class.java)?.defaultVibrator
      } else {
        getSystemService(Vibrator::class.java)
      } ?: return
      if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(250, VibrationEffect.DEFAULT_AMPLITUDE))
      else v.vibrate(250)
    }
  }

  companion object {
    const val CH = "wordguard_alerts"
    const val DELAY = 300L
    const val VERIFY = 250L
  }
}

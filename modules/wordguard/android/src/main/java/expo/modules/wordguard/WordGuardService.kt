package expo.modules.wordguard

import android.accessibilityservice.AccessibilityService
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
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
  private var lastPkg = ""
  private var lastSetKey = 0
  private var lastSetValue = ""
  private var lastSetAt = 0L

  override fun onServiceConnected() {
    super.onServiceConnected()
    connected = true
    Prefs.init(this)
    hd.removeCallbacksAndMessages(null)
    pending.clear()
    seen.clear()
    if (Build.VERSION.SDK_INT >= 26) {
      val ch = NotificationChannel(CH, "WordGuard alerts", NotificationManager.IMPORTANCE_HIGH)
      ch.enableVibration(false)
      getSystemService(NotificationManager::class.java)?.createNotificationChannel(ch)
    }
    GuardForegroundService.sync(this)
  }

  override fun onUnbind(intent: Intent?): Boolean {
    connected = false
    hd.removeCallbacksAndMessages(null)
    pending.clear()
    seen.clear()
    GuardForegroundService.updateNotification(this)
    return super.onUnbind(intent)
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    connected = false
    hd.removeCallbacksAndMessages(null)
    pending.clear()
    seen.clear()
    GuardForegroundService.updateNotification(this)
    super.onDestroy()
  }

  override fun onAccessibilityEvent(e: AccessibilityEvent?) {
    if (e == null) return
    Prefs.init(this)

    when (e.eventType) {
      AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
        val pkg = e.packageName?.toString() ?: ""
        if (pkg.isNotEmpty() && pkg != lastPkg) {
          lastPkg = pkg
          seen.clear()
        }
        return
      }
      AccessibilityEvent.TYPE_VIEW_CLICKED -> {
        val pkg = e.packageName?.toString() ?: ""
        if (pkg.isEmpty() || pkg == packageName || !Prefs.active() || !Prefs.appOn(pkg)) return
        if (pending.isNotEmpty()) {
          val jobs = pending.values.toList()
          pending.clear()
          jobs.forEach {
            hd.removeCallbacks(it)
            it.run()
          }
        } else {
          val focused = rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: return
          if (!focused.isPassword) {
            process(focused, pkg, focused.hashCode(), null, editDistanceAtEnd = true)
          }
        }
        return
      }
      AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED -> Unit
      else -> return
    }

    val pkg = e.packageName?.toString() ?: ""
    if (pkg.isEmpty() || pkg == packageName || !Prefs.active() || !Prefs.appOn(pkg)) return

    val node = e.source ?: rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: return
    if (node.isPassword) return
    val key = node.hashCode()

    if (Build.VERSION.SDK_INT >= 26 && node.isShowingHintText) {
      pending.remove(key)?.let { hd.removeCallbacks(it) }
      seen[key]?.clear()
      return
    }

    val raw = node.text?.toString()?.takeIf { it.isNotEmpty() } ?: e.text?.joinToString("") ?: return
    val text = Normalizer.normalize(raw, Normalizer.Form.NFC)
    if (key == lastSetKey && text == lastSetValue && System.currentTimeMillis() - lastSetAt < 350L) {
      if (Matcher.find(text, Db.get(this).rules(), Prefs.variations, pkg, editDistanceAtEnd = false).isEmpty()) {
        seen[key]?.clear()
      }
      return
    }

    val hits = Matcher.find(text, Db.get(this).rules(), Prefs.variations, pkg, editDistanceAtEnd = false)
    if (hits.isEmpty()) {
      pending.remove(key)?.let { hd.removeCallbacks(it) }
      seen[key]?.clear()
      return
    }

    pending.remove(key)?.let { hd.removeCallbacks(it) }
    val ao = Prefs.alertOnly(pkg)
    val restrictHits = if (ao) emptyList() else hits.filter { it.rule.mode != "alert" }
    val immediate = restrictHits.isNotEmpty() && (
      e.addedCount > 1 || restrictHits.any { it.end < text.length }
    )

    if (immediate) {
      process(node, pkg, key, text, editDistanceAtEnd = false)
      return
    }

    val delay = if (restrictHits.isNotEmpty()) Prefs.delayMs.toLong() else maxOf(200L, Prefs.delayMs.toLong())
    val r = Runnable {
      pending.remove(key)
      process(node, pkg, key, null, editDistanceAtEnd = false)
    }
    pending[key] = r
    hd.postDelayed(r, delay)
  }

  private fun read(node: AccessibilityNodeInfo): String? {
    if (!node.refresh()) return null
    return node.text?.toString()?.let { Normalizer.normalize(it, Normalizer.Form.NFC) }
  }

  private fun del(t: String, pkg: String): List<Hit> =
    Matcher.find(t, Db.get(this).rules(), Prefs.variations, pkg, editDistanceAtEnd = true).filter { it.rule.mode != "alert" }

  private fun process(
    node: AccessibilityNodeInfo,
    pkg: String,
    key: Int,
    preReadText: String?,
    editDistanceAtEnd: Boolean
  ) {
    if (!Prefs.active() || !Prefs.appOn(pkg)) return
    var activeNode = node
    val text = if (preReadText != null) {
      preReadText
    } else {
      if (!activeNode.refresh()) {
        activeNode = rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: return
      }
      if (activeNode.isPassword) return
      if (Build.VERSION.SDK_INT >= 26 && activeNode.isShowingHintText) return
      activeNode.text?.toString()?.let { Normalizer.normalize(it, Normalizer.Form.NFC) } ?: return
    }
    if (key == lastSetKey && text == lastSetValue && System.currentTimeMillis() - lastSetAt < 350L) return

    val db = Db.get(this)
    val hits = Matcher.find(text, db.rules(), Prefs.variations, pkg, editDistanceAtEnd = editDistanceAtEnd)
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
        if (Prefs.logHistory) db.log(x.rule.word, pkg, m, good)
      }
    }
    if (targets.isEmpty()) finish(true) else remove(activeNode, text, targets, pkg, finish)
  }

  private fun ranges(text: String, hits: List<Hit>, eatSpace: Boolean): List<IntArray> {
    val out = ArrayList<IntArray>()
    for (x in hits.sortedBy { it.start }) {
      val l = out.lastOrNull()
      if (l != null && x.start <= l[1]) l[1] = maxOf(l[1], x.end) else out.add(intArrayOf(x.start, x.end))
    }
    if (eatSpace) {
      for (r in out) {
        if (r[1] < text.length && text[r[1]] == ' ' && (r[0] == 0 || text[r[0] - 1] == ' ')) r[1]++
      }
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
    for (r in ranges(t, targets, eatSpace = true).asReversed()) {
      select(node, r[0], r[1])
      all = node.performAction(AccessibilityNodeInfo.ACTION_CUT) && all
    }
    return all
  }

  private fun remove(node: AccessibilityNodeInfo, text: String, hits: List<Hit>, pkg: String, done: (Boolean) -> Unit) {
    val isMask = Prefs.replaceAction == "mask"
    val repl = if (isMask) Prefs.replaceText else ""
    val rs = ranges(text, hits, eatSpace = !isMask)
    val sb = StringBuilder(text)
    for (r in rs.asReversed()) {
      if (isMask) sb.replace(r[0], r[1], repl) else sb.delete(r[0], r[1])
    }
    val nextText = sb.toString()
    val sel = node.textSelectionStart
    val pos = if (sel < 0) {
      nextText.length
    } else {
      var shift = 0
      for (r in rs) {
        if (sel >= r[1]) {
          shift += repl.length - (r[1] - r[0])
        } else if (sel > r[0]) {
          shift += (r[0] + repl.length) - sel
        }
      }
      (sel + shift).coerceIn(0, nextText.length)
    }
    val a = Bundle().apply {
      putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, nextText)
    }
    lastSetKey = node.hashCode()
    lastSetValue = nextText
    lastSetAt = System.currentTimeMillis()
    if (node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, a)) {
      select(node, pos, pos)
      hd.postDelayed({
        val t = read(node)
        if (t == null || del(t, pkg).isEmpty() || (isMask && t == nextText)) {
          seen[node.hashCode()]?.clear()
          done(true)
        } else {
          done(cut(node, pkg))
        }
      }, VERIFY)
    } else {
      done(cut(node, pkg))
    }
  }

  @Suppress("DEPRECATION")
  private fun alert(word: String, failed: Boolean) {
    if (Prefs.notif) {
      val isMask = Prefs.replaceAction == "mask"
      val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CH) else Notification.Builder(this)
      b.setSmallIcon(R.drawable.ic_notification)
        .setColor(0xFF3B82F6.toInt())
        .setContentTitle("WordGuard")
        .setContentText(
          when {
            failed -> "Could not remove: $word"
            isMask -> "Masked word: $word"
            else -> "Restricted word: $word"
          }
        )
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
    @Volatile var connected = false
    const val CH = "wordguard_alerts"
    const val VERIFY = 75L
  }
}

package expo.modules.wordguard

import android.accessibilityservice.AccessibilityServiceInfo
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.text.Normalizer

class WordGuardModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  private fun db(): Db {
    Prefs.init(ctx)
    return Db.get(ctx)
  }

  private fun appInfoIntent(): Intent =
    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))

  private fun go(i: Intent, fallback: Intent? = null) {
    try {
      ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (_: ActivityNotFoundException) {
      fallback?.let {
        try {
          ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Exception) {}
      }
    }
  }

  private fun isAccessibilityEnabledInSettings(): Boolean {
    val s = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: ""
    val me = ComponentName(ctx, WordGuardService::class.java)
    if (s.split(':').any { ComponentName.unflattenFromString(it) == me }) return true
    val am = ctx.getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager ?: return false
    return am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
      .any { it.resolveInfo?.serviceInfo?.let { si -> si.packageName == ctx.packageName && si.name == WordGuardService::class.java.name } == true }
  }

  override fun definition() = ModuleDefinition {
    Name("WordGuard")

    Function("isEnabled") { isAccessibilityEnabledInSettings() }

    Function("isServiceConnected") { WordGuardService.connected }

    Function("areNotificationsEnabled") {
      if (Build.VERSION.SDK_INT >= 24) {
        ctx.getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() ?: true
      } else true
    }

    Function("isBatteryUnrestricted") {
      if (Build.VERSION.SDK_INT >= 23) {
        ctx.getSystemService(PowerManager::class.java)?.isIgnoringBatteryOptimizations(ctx.packageName) ?: true
      } else true
    }

    Function("openAccessibility") { go(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS), appInfoIntent()) }

    Function("openAppInfo") { go(appInfoIntent()) }

    Function("openBattery") { go(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS), appInfoIntent()) }

    Function("getSettings") {
      Prefs.init(ctx)
      Prefs.json()
    }

    Function("setSetting") { k: String, v: Boolean ->
      Prefs.init(ctx)
      Prefs.set(k, v)
      if (k == "monitoring" || k == "keepAlive") {
        GuardForegroundService.sync(ctx)
      }
    }

    Function("setStringSetting") { k: String, v: String ->
      Prefs.init(ctx)
      when (k) {
        "replaceAction" -> Prefs.replaceAction = v
        "replaceText" -> Prefs.replaceText = v
      }
    }

    Function("setIntSetting") { k: String, v: Int ->
      Prefs.init(ctx)
      when (k) {
        "delayMs" -> Prefs.delayMs = v
        "historyRetentionDays" -> {
          Prefs.historyRetentionDays = v
          db().pruneHistory(Prefs.historyRetentionDays)
        }
      }
    }

    Function("setPin") { pin: String ->
      Prefs.init(ctx)
      Prefs.setPin(pin)
    }

    Function("verifyPin") { pin: String ->
      Prefs.init(ctx)
      Prefs.verifyPin(pin)
    }

    Function("clearPin") {
      Prefs.init(ctx)
      Prefs.clearPin()
    }

    Function("ensureBackgroundService") {
      Prefs.init(ctx)
      GuardForegroundService.sync(ctx)
    }

    Function("setDelayMs") { ms: Int ->
      Prefs.init(ctx)
      Prefs.delayMs = ms
    }

    AsyncFunction("getInstalledApps") {
      val pm = ctx.packageManager
      val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      @Suppress("DEPRECATION")
      val list = if (Build.VERSION.SDK_INT >= 33) pm.queryIntentActivities(i, PackageManager.ResolveInfoFlags.of(0))
      else pm.queryIntentActivities(i, 0)
      val seen = HashSet<String>()
      val out = list.mapNotNull { ri ->
        val a = ri.activityInfo ?: return@mapNotNull null
        val pkg = a.packageName
        if (pkg == ctx.packageName || !seen.add(pkg)) return@mapNotNull null
        val sys = (a.applicationInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0
        val label = ri.loadLabel(pm).toString().ifBlank { pkg }
        Triple(pkg, label, sys)
      }.sortedBy { it.second.lowercase() }
      val arr = JSONArray()
      out.forEach { arr.put(JSONObject().put("pkg", it.first).put("name", it.second).put("system", it.third)) }
      arr.toString()
    }

    Function("setAllApps") { v: Boolean ->
      Prefs.init(ctx)
      Prefs.setAll(v)
    }

    Function("getApps") {
      Prefs.init(ctx)
      Prefs.appsJson()
    }

    Function("setAppEnabled") { pkg: String, v: Boolean ->
      Prefs.init(ctx)
      Prefs.setAppOn(pkg, v)
    }

    Function("setAlertOnly") { pkg: String, v: Boolean ->
      Prefs.init(ctx)
      Prefs.setAlertOnly(pkg, v)
    }

    Function("pause") { minutes: Int ->
      Prefs.init(ctx)
      Prefs.pausedUntil = if (minutes <= 0) 0L else System.currentTimeMillis() + minutes * 60000L
      GuardForegroundService.sync(ctx)
    }

    Function("testText") { t: String ->
      val hits = Matcher.find(Normalizer.normalize(t, Normalizer.Form.NFC), db().rules(), Prefs.variations, "", editDistanceAtEnd = true)
      JSONArray(hits.map { it.rule.word }.distinct()).toString()
    }

    Function("testTextDetailed") { t: String ->
      val hits = Matcher.find(Normalizer.normalize(t, Normalizer.Form.NFC), db().rules(), Prefs.variations, "", editDistanceAtEnd = true)
      val seen = HashSet<Long>()
      val arr = JSONArray()
      hits.forEach { h ->
        if (seen.add(h.rule.id)) {
          arr.put(JSONObject().put("word", h.rule.word).put("mode", h.rule.mode))
        }
      }
      arr.toString()
    }

    Function("testPreview") { t: String ->
      val norm = Normalizer.normalize(t, Normalizer.Form.NFC)
      val hits = Matcher.find(norm, db().rules(), Prefs.variations, "", editDistanceAtEnd = true)
      val seen = HashSet<Long>()
      val arr = JSONArray()
      hits.forEach { h ->
        if (seen.add(h.rule.id)) {
          arr.put(JSONObject().put("word", h.rule.word).put("mode", h.rule.mode))
        }
      }
      val isMask = Prefs.replaceAction == "mask"
      val repl = if (isMask) Prefs.replaceText else ""
      val ranges = ArrayList<IntArray>()
      for (x in hits.filter { it.rule.mode != "alert" }.sortedBy { it.start }) {
        val l = ranges.lastOrNull()
        if (l != null && x.start <= l[1]) l[1] = maxOf(l[1], x.end) else ranges.add(intArrayOf(x.start, x.end))
      }
      if (!isMask) {
        for (r in ranges) {
          if (r[1] < norm.length && norm[r[1]] == ' ' && (r[0] == 0 || norm[r[0] - 1] == ' ')) r[1]++
        }
      }
      val sb = StringBuilder(norm)
      for (r in ranges.asReversed()) {
        if (isMask) sb.replace(r[0], r[1], repl) else sb.delete(r[0], r[1])
      }
      JSONObject().put("matches", arr).put("cleaned", sb.toString()).toString()
    }

    Function("getRules") { db().rulesJson() }
    Function("saveRule") { json: String ->
      db().saveRule(json)
      GuardForegroundService.sync(ctx)
    }
    Function("deleteRule") { id: Int ->
      db().deleteRule(id.toLong())
      GuardForegroundService.sync(ctx)
    }
    Function("deleteRules") { json: String ->
      val a = JSONArray(json)
      db().deleteRules((0 until a.length()).map { a.getLong(it) })
      GuardForegroundService.sync(ctx)
    }
    Function("setRuleEnabled") { id: Int, v: Boolean ->
      db().setEnabled(id.toLong(), v)
      GuardForegroundService.sync(ctx)
    }
    Function("setRulesEnabled") { json: String, v: Boolean ->
      val a = JSONArray(json)
      db().setRulesEnabled((0 until a.length()).map { a.getLong(it) }, v)
      GuardForegroundService.sync(ctx)
    }
    Function("getHistory") { limit: Int -> db().historyJson(limit) }
    Function("clearHistory") { db().clearHistory() }
    Function("getStats") { db().statsJson() }
  }
}

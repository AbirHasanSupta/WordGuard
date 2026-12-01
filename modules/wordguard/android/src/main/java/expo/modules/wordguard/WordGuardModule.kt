package expo.modules.wordguard

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.net.Uri
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.text.Normalizer
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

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

  override fun definition() = ModuleDefinition {
    Name("WordGuard")

    Function("isEnabled") {
      val s = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: ""
      val me = ComponentName(ctx, WordGuardService::class.java)
      s.split(':').any { ComponentName.unflattenFromString(it) == me }
    }

    Function("areNotificationsEnabled") {
      if (Build.VERSION.SDK_INT >= 24) {
        ctx.getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() ?: true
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
    }

    Function("testText") { t: String ->
      val hits = Matcher.find(Normalizer.normalize(t, Normalizer.Form.NFC), db().rules(), Prefs.variations, "")
      JSONArray(hits.map { it.rule.word }.distinct()).toString()
    }

    Function("getRules") { db().rulesJson() }
    Function("saveRule") { json: String -> db().saveRule(json) }
    Function("deleteRule") { id: Int -> db().deleteRule(id.toLong()) }
    Function("setRuleEnabled") { id: Int, v: Boolean -> db().setEnabled(id.toLong(), v) }
    Function("getHistory") { limit: Int -> db().historyJson(limit) }
    Function("clearHistory") { db().clearHistory() }
    Function("getStats") { db().statsJson() }
  }
}

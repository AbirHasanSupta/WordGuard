package expo.modules.wordguard

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

object Prefs {
  private var p: SharedPreferences? = null

  @Synchronized
  fun init(c: Context) {
    if (p == null) p = c.applicationContext.getSharedPreferences("wordguard", Context.MODE_PRIVATE)
  }

  private fun get(k: String, d: Boolean) = p?.getBoolean(k, d) ?: d
  private fun put(k: String, v: Boolean) { p?.edit()?.putBoolean(k, v)?.apply() }
  private val cache = HashMap<String, Set<String>>()

  @Synchronized
  private fun strs(k: String): Set<String> {
    val sp = p ?: return emptySet()
    return cache.getOrPut(k) { HashSet(sp.getStringSet(k, emptySet()) ?: emptySet()) }
  }

  @Synchronized
  private fun store(k: String, s: Set<String>) {
    cache[k] = s
    p?.edit()?.putStringSet(k, HashSet(s))?.apply()
  }

  private fun toggle(k: String, pkg: String, on: Boolean) {
    val s = strs(k).toMutableSet()
    if (on) s.add(pkg) else s.remove(pkg)
    store(k, s)
  }

  var monitoring: Boolean
    get() = get("monitoring", true)
    set(v) = put("monitoring", v)

  var vib: Boolean
    get() = get("vib", true)
    set(v) = put("vib", v)

  var notif: Boolean
    get() = get("notif", true)
    set(v) = put("notif", v)

  var cut: Boolean
    get() = get("cut", true)
    set(v) = put("cut", v)

  var variations: Boolean
    get() = get("variations", true)
    set(v) = put("variations", v)

  var keepAlive: Boolean
    get() = get("keepAlive", true)
    set(v) = put("keepAlive", v)

  var delayMs: Int
    get() = (p?.getInt("delayMs", 90) ?: 90).coerceIn(0, 500)
    set(v) { p?.edit()?.putInt("delayMs", v.coerceIn(0, 500))?.apply() }

  var pausedUntil: Long
    get() = p?.getLong("paused", 0L) ?: 0L
    set(v) { p?.edit()?.putLong("paused", v)?.apply() }

  fun active() = monitoring && System.currentTimeMillis() >= pausedUntil

  var defaultOn: Boolean
    get() = get("defon", true)
    set(v) = put("defon", v)

  fun appOn(pkg: String): Boolean = when {
    pkg in strs("off") -> false
    pkg in strs("on") -> true
    else -> defaultOn
  }

  fun alertOnly(pkg: String) = pkg in strs("ao")

  fun setAppOn(pkg: String, v: Boolean) {
    toggle("on", pkg, v)
    toggle("off", pkg, !v)
  }

  fun setAll(v: Boolean) {
    defaultOn = v
    store("on", emptySet())
    store("off", emptySet())
  }

  fun setAlertOnly(pkg: String, v: Boolean) = toggle("ao", pkg, v)

  fun appsJson(): String = JSONObject()
    .put("off", JSONArray(strs("off")))
    .put("on", JSONArray(strs("on")))
    .put("defaultOn", defaultOn)
    .put("alertOnly", JSONArray(strs("ao")))
    .toString()

  fun json(): String = JSONObject()
    .put("monitoring", monitoring)
    .put("vibrate", vib)
    .put("notify", notif)
    .put("cutFallback", cut)
    .put("variations", variations)
    .put("keepAlive", keepAlive)
    .put("pausedUntil", pausedUntil)
    .put("delayMs", delayMs)
    .toString()

  fun set(k: String, v: Boolean) {
    when (k) {
      "monitoring" -> monitoring = v
      "vibrate" -> vib = v
      "notify" -> notif = v
      "cutFallback" -> cut = v
      "variations" -> variations = v
      "keepAlive" -> keepAlive = v
    }
  }
}

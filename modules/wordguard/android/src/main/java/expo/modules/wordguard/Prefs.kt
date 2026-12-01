package expo.modules.wordguard

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.security.SecureRandom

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
    get() = (p?.getInt("delayMs", 220) ?: 220).coerceIn(60, 600)
    set(v) { p?.edit()?.putInt("delayMs", v.coerceIn(60, 600))?.apply() }

  var replaceAction: String
    get() = (p?.getString("replaceAction", "delete") ?: "delete").let { if (it == "mask") "mask" else "delete" }
    set(v) { p?.edit()?.putString("replaceAction", if (v == "mask") "mask" else "delete")?.apply() }

  var replaceText: String
    get() = p?.getString("replaceText", "****")?.takeIf { it.isNotEmpty() } ?: "****"
    set(v) { p?.edit()?.putString("replaceText", v.take(32).ifEmpty { "****" })?.apply() }

  var logHistory: Boolean
    get() = get("logHistory", true)
    set(v) = put("logHistory", v)

  var historyRetentionDays: Int
    get() = (p?.getInt("historyRetentionDays", 0) ?: 0).let { if (it == 7 || it == 30) it else 0 }
    set(v) { p?.edit()?.putInt("historyRetentionDays", if (v == 7 || v == 30) v else 0)?.apply() }

  var lockEnabled: Boolean
    get() = get("lockEnabled", false)
    set(v) = put("lockEnabled", v)

  var lockBiometric: Boolean
    get() = get("lockBiometric", true)
    set(v) = put("lockBiometric", v)

  private var pinHash: String
    get() = p?.getString("pinHash", "") ?: ""
    set(v) { p?.edit()?.putString("pinHash", v)?.apply() }

  fun hasPin(): Boolean = pinHash.contains(":")

  private fun sha256(salt: String, pin: String): String {
    val bytes = MessageDigest.getInstance("SHA-256").digest("$salt:$pin".toByteArray(Charsets.UTF_8))
    return bytes.joinToString("") { "%02x".format(it) }
  }

  fun setPin(pin: String) {
    val clean = pin.trim()
    if (clean.length < 4) return
    val buf = ByteArray(8)
    SecureRandom().nextBytes(buf)
    val salt = buf.joinToString("") { "%02x".format(it) }
    pinHash = "$salt:${sha256(salt, clean)}"
  }

  fun verifyPin(pin: String): Boolean {
    val stored = pinHash
    val parts = stored.split(':', limit = 2)
    if (parts.size != 2) return false
    return sha256(parts[0], pin.trim()) == parts[1]
  }

  fun clearPin() {
    pinHash = ""
    lockEnabled = false
  }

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
    .put("replaceAction", replaceAction)
    .put("replaceText", replaceText)
    .put("logHistory", logHistory)
    .put("historyRetentionDays", historyRetentionDays)
    .put("lockEnabled", lockEnabled)
    .put("lockBiometric", lockBiometric)
    .put("hasPin", hasPin())
    .toString()

  fun set(k: String, v: Boolean) {
    when (k) {
      "monitoring" -> monitoring = v
      "vibrate" -> vib = v
      "notify" -> notif = v
      "cutFallback" -> cut = v
      "variations" -> variations = v
      "keepAlive" -> keepAlive = v
      "logHistory" -> logHistory = v
      "lockEnabled" -> lockEnabled = v
      "lockBiometric" -> lockBiometric = v
    }
  }
}

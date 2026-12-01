package expo.modules.wordguard

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

data class Rule(
  val id: Long,
  val word: String,
  val mode: String,
  val misspell: Boolean,
  val variants: List<String>,
  val apps: List<String>,
  val enabled: Boolean
)

class Db private constructor(c: Context) : SQLiteOpenHelper(c.applicationContext, "wordguard.db", null, 2) {
  @Volatile private var cache: List<Rule>? = null

  override fun onCreate(d: SQLiteDatabase) {
    d.execSQL("CREATE TABLE rules(id INTEGER PRIMARY KEY AUTOINCREMENT, word TEXT NOT NULL, mode TEXT NOT NULL, misspell INTEGER NOT NULL, variants TEXT NOT NULL, apps TEXT NOT NULL DEFAULT '[]', enabled INTEGER NOT NULL)")
    d.execSQL("CREATE TABLE history(id INTEGER PRIMARY KEY AUTOINCREMENT, word TEXT NOT NULL, pkg TEXT NOT NULL, action TEXT NOT NULL, ok INTEGER NOT NULL, ts INTEGER NOT NULL)")
    d.execSQL("CREATE INDEX idx_history_ts ON history(ts)")
  }

  override fun onUpgrade(d: SQLiteDatabase, o: Int, n: Int) {
    if (o < 2) d.execSQL("ALTER TABLE rules ADD COLUMN apps TEXT NOT NULL DEFAULT '[]'")
  }

  private fun strs(j: String): List<String> {
    val a = JSONArray(j)
    return (0 until a.length()).map { a.getString(it) }
  }

  @Synchronized
  fun rules(): List<Rule> {
    cache?.let { return it }
    val out = ArrayList<Rule>()
    readableDatabase.rawQuery("SELECT id,word,mode,misspell,variants,apps,enabled FROM rules ORDER BY id DESC", null).use { c ->
      while (c.moveToNext()) {
        out.add(
          Rule(
            c.getLong(0), c.getString(1), c.getString(2), c.getInt(3) == 1,
            strs(c.getString(4)), strs(c.getString(5)), c.getInt(6) == 1
          )
        )
      }
    }
    cache = out
    return out
  }

  fun rulesJson(): String {
    val a = JSONArray()
    rules().forEach {
      a.put(
        JSONObject().put("id", it.id).put("word", it.word).put("mode", it.mode)
          .put("misspell", it.misspell).put("variants", JSONArray(it.variants)).put("apps", JSONArray(it.apps)).put("enabled", it.enabled)
      )
    }
    return a.toString()
  }

  @Synchronized
  fun saveRule(json: String) {
    val o = JSONObject(json)
    val word = o.optString("word", "").trim()
    if (word.isEmpty()) return
    val mode = o.optString("mode", "both").takeIf { it == "alert" || it == "restrict" || it == "both" } ?: "both"
    val cv = ContentValues().apply {
      put("word", word)
      put("mode", mode)
      put("misspell", if (o.optBoolean("misspell")) 1 else 0)
      put("variants", (o.optJSONArray("variants") ?: JSONArray()).toString())
      put("apps", (o.optJSONArray("apps") ?: JSONArray()).toString())
      put("enabled", if (o.optBoolean("enabled", true)) 1 else 0)
    }
    val id = o.optLong("id", 0)
    if (id > 0) writableDatabase.update("rules", cv, "id=?", arrayOf(id.toString()))
    else writableDatabase.insert("rules", null, cv)
    cache = null
  }

  @Synchronized
  fun deleteRule(id: Long) {
    writableDatabase.delete("rules", "id=?", arrayOf(id.toString()))
    cache = null
  }

  @Synchronized
  fun deleteRules(ids: List<Long>) {
    if (ids.isEmpty()) return
    val d = writableDatabase
    d.beginTransaction()
    try {
      for (id in ids) d.delete("rules", "id=?", arrayOf(id.toString()))
      d.setTransactionSuccessful()
    } finally {
      d.endTransaction()
    }
    cache = null
  }

  @Synchronized
  fun setEnabled(id: Long, v: Boolean) {
    writableDatabase.execSQL("UPDATE rules SET enabled=? WHERE id=?", arrayOf<Any>(if (v) 1 else 0, id))
    cache = null
  }

  @Synchronized
  fun setRulesEnabled(ids: List<Long>, v: Boolean) {
    if (ids.isEmpty()) return
    val d = writableDatabase
    d.beginTransaction()
    try {
      val flag = if (v) 1 else 0
      for (id in ids) d.execSQL("UPDATE rules SET enabled=? WHERE id=?", arrayOf<Any>(flag, id))
      d.setTransactionSuccessful()
    } finally {
      d.endTransaction()
    }
    cache = null
  }

  fun log(word: String, pkg: String, action: String, ok: Boolean) {
    if (!Prefs.logHistory) return
    val d = writableDatabase
    d.insert("history", null, ContentValues().apply {
      put("word", word)
      put("pkg", pkg)
      put("action", action)
      put("ok", if (ok) 1 else 0)
      put("ts", System.currentTimeMillis())
    })
    pruneHistory(Prefs.historyRetentionDays)
    d.execSQL("DELETE FROM history WHERE id <= (SELECT MAX(id) FROM history) - 2000")
  }

  fun pruneHistory(days: Int) {
    if (days <= 0) return
    val cutoff = System.currentTimeMillis() - days * 86400000L
    writableDatabase.delete("history", "ts < ?", arrayOf(cutoff.toString()))
  }

  fun clearHistory() {
    writableDatabase.delete("history", null, null)
  }

  fun historyJson(limit: Int): String {
    pruneHistory(Prefs.historyRetentionDays)
    val a = JSONArray()
    readableDatabase.rawQuery("SELECT word,pkg,action,ok,ts FROM history ORDER BY id DESC LIMIT ${limit.coerceIn(1, 2000)}", null).use { c ->
      while (c.moveToNext()) {
        a.put(
          JSONObject().put("word", c.getString(0)).put("pkg", c.getString(1))
            .put("action", c.getString(2)).put("ok", c.getInt(3) == 1).put("ts", c.getLong(4))
        )
      }
    }
    return a.toString()
  }

  private fun count(sql: String): Int =
    readableDatabase.rawQuery(sql, null).use { if (it.moveToFirst()) it.getInt(0) else 0 }

  private fun top(sql: String): JSONArray {
    val a = JSONArray()
    readableDatabase.rawQuery(sql, null).use { c ->
      while (c.moveToNext()) a.put(JSONObject().put("k", c.getString(0)).put("n", c.getInt(1)))
    }
    return a
  }

  fun statsJson(): String {
    pruneHistory(Prefs.historyRetentionDays)
    val base = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    val daily = JSONArray()
    var week = 0
    var today = 0
    for (i in 6 downTo 0) {
      val s = (base.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, -i) }
      val e = (s.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, 1) }
      val n = count("SELECT COUNT(*) FROM history WHERE ts>=${s.timeInMillis} AND ts<${e.timeInMillis}")
      week += n
      if (i == 0) today = n
      daily.put(JSONObject().put("ts", s.timeInMillis).put("count", n))
    }
    return JSONObject()
      .put("today", today)
      .put("week", week)
      .put("total", count("SELECT COUNT(*) FROM history"))
      .put("failed", count("SELECT COUNT(*) FROM history WHERE ok=0"))
      .put("daily", daily)
      .put("words", top("SELECT word,COUNT(*) c FROM history GROUP BY word ORDER BY c DESC LIMIT 5"))
      .put("apps", top("SELECT pkg,COUNT(*) c FROM history GROUP BY pkg ORDER BY c DESC LIMIT 500"))
      .toString()
  }

  companion object {
    @Volatile private var inst: Db? = null
    fun get(c: Context): Db = inst ?: synchronized(this) { inst ?: Db(c).also { inst = it } }
  }
}

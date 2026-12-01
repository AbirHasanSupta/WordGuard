package expo.modules.wordguard

import java.text.Normalizer

data class Hit(val rule: Rule, val start: Int, val end: Int)

object Matcher {
  private const val B = "[\\p{L}\\p{M}\\p{N}]"
  private val latin = Regex("^[A-Za-z]+$")
  private val tokenRe = Regex("[\\p{L}\\p{M}\\p{N}@\$!*#%?]+")
  private val spacedRunRe = Regex("(?<!$B)[\\p{L}\\p{N}@\$!*#%?](?:[ ._*\\-]+[\\p{L}\\p{N}@\$!*#%?]){3,}(?!$B)")
  private val diacritics = Regex("\\p{M}+")
  private val suffixes = listOf("ers", "ing", "ed", "er", "es", "in", "s", "y")
  private val leet = mapOf(
    'a' to "a@4", 'b' to "b8", 'e' to "e3", 'g' to "g9", 'i' to "i1!|",
    'l' to "l1|", 'o' to "o0", 's' to "s\$5", 't' to "t7", 'u' to "uv"
  )

  private var src: List<Rule>? = null
  private var sfx = true
  private var compiled: List<Pair<Rule, Regex>> = emptyList()
  private var fuzzyTargets: List<Pair<Rule, List<String>>> = emptyList()

  private fun norm(s: String) = Normalizer.normalize(s.trim(), Normalizer.Form.NFC)

  private fun fold(s: String): String {
    val ascii = diacritics.replace(Normalizer.normalize(s.trim(), Normalizer.Form.NFD), "").lowercase()
    val sb = StringBuilder(ascii.length)
    var i = 0
    while (i < ascii.length) {
      val c = ascii[i]
      if (c == 'p' && i + 1 < ascii.length && ascii[i + 1] == 'h') {
        sb.append('f')
        i += 2
        continue
      }
      sb.append(
        when (c) {
          '@', '4' -> 'a'
          '8' -> 'b'
          '3' -> 'e'
          '9' -> 'g'
          '1', '!', '|' -> 'i'
          '0' -> 'o'
          '$', '5' -> 's'
          '7' -> 't'
          else -> c
        }
      )
      i++
    }
    return sb.toString()
  }

  private fun squeeze(s: String): String {
    if (s.length <= 1) return s
    val sb = StringBuilder(s.length)
    var prev = '\u0000'
    for (c in s) {
      if (c != prev) {
        sb.append(c)
        prev = c
      }
    }
    return sb.toString()
  }

  private fun isSingleTransposition(a: String, b: String): Boolean {
    if (a.length != b.length || a.length < 2) return false
    val diffs = ArrayList<Int>(3)
    for (i in a.indices) {
      if (a[i] != b[i]) {
        diffs.add(i)
        if (diffs.size > 2) return false
      }
    }
    return diffs.size == 2 &&
      diffs[1] == diffs[0] + 1 &&
      a[diffs[0]] == b[diffs[1]] &&
      a[diffs[1]] == b[diffs[0]]
  }

  private fun osa(a: String, b: String, limit: Int): Int {
    val n = a.length
    val m = b.length
    if (kotlin.math.abs(n - m) > limit) return limit + 1
    val d = Array(n + 1) { IntArray(m + 1) }
    for (i in 0..n) d[i][0] = i
    for (j in 0..m) d[0][j] = j
    for (i in 1..n) {
      var rowMin = Int.MAX_VALUE
      for (j in 1..m) {
        val cost = if (a[i - 1] == b[j - 1]) 0 else 1
        var v = minOf(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
        if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) {
          v = minOf(v, d[i - 2][j - 2] + cost)
        }
        d[i][j] = v
        if (v < rowMin) rowMin = v
      }
      if (rowMin > limit) return limit + 1
    }
    return d[n][m]
  }

  private fun matchesToken(token: String, target: String, suffix: Boolean): Boolean {
    val ww = fold(target)
    if (ww.length <= 2) return false
    val ws = squeeze(ww)
    val candidates = ArrayList<String>(4)
    val rawFold = fold(token)
    candidates.add(rawFold)
    if (suffix && rawFold.length > 3) {
      for (sx in suffixes) {
        if (rawFold.endsWith(sx) && rawFold.length - sx.length >= 3) {
          val stem = rawFold.substring(0, rawFold.length - sx.length)
          candidates.add(stem)
          if (stem.length >= 4 && stem.last() == stem[stem.length - 2]) {
            candidates.add(stem.substring(0, stem.length - 1))
          }
          break
        }
      }
    }
    for (tw in candidates) {
      val ts = squeeze(tw)
      if (ts == ws) return true
      when {
        ww.length == 3 -> {
          if (isSingleTransposition(tw, ww)) return true
          if (tw.length >= 4 && osa(tw, ww, 1) <= 1 && tw.firstOrNull() == ww.first()) return true
        }
        ww.length == 4 -> {
          if (isSingleTransposition(tw, ww)) return true
          if (tw.length >= 3 && osa(tw, ww, 1) <= 1 && tw.firstOrNull() == ww.first()) return true
          if (ts.length >= 3 && osa(ts, ws, 1) <= 1 && ts.firstOrNull() == ws.first()) return true
        }
        ww.length in 5..7 -> {
          if (osa(tw, ww, 1) <= 1 || osa(ts, ws, 1) <= 1) return true
        }
        else -> {
          if (osa(tw, ww, 2) <= 2 || osa(ts, ws, 2) <= 2) return true
        }
      }
    }
    return false
  }

  private fun build(w: String, fuzzy: Boolean, suffix: Boolean): String {
    val core = if (fuzzy) {
      w.mapIndexed { idx, c ->
        val cls = leet[c.lowercaseChar()]
        val base = if (cls != null) "[$cls]" else Regex.escape(c.toString())
        if (idx > 0 && idx < w.lastIndex && w.length >= 3 && c != ' ') "(?:$base+|[*@#%\$?!])" else "$base+"
      }.joinToString("[*._\\-]?")
    } else Regex.escape(w)
    val tail = if (suffix && latin.matches(w))
      "(?:${Regex.escape(w.last().toString())}?(?:ing|ers|ed|er|es|in|s|y))?"
    else ""
    return core + tail
  }

  private fun compile(r: Rule, suffix: Boolean): Regex {
    val words = (listOf(r.word) + r.variants).map { norm(it) }.filter { it.isNotEmpty() }.distinct()
    val body = words.joinToString("|") { build(it, r.misspell, suffix) }
    return try {
      Regex("(?<!$B)(?:$body)(?!$B)", RegexOption.IGNORE_CASE)
    } catch (_: Exception) {
      val fallback = words.joinToString("|") { Regex.escape(it) }
      Regex("(?<!$B)(?:$fallback)(?!$B)", RegexOption.IGNORE_CASE)
    }
  }

  @Synchronized
  fun find(text: String, rules: List<Rule>, suffix: Boolean, pkg: String): List<Hit> {
    if (src !== rules || sfx != suffix) {
      val active = rules.filter { it.enabled && it.word.isNotBlank() }
      compiled = active.map { it to compile(it, suffix) }
      fuzzyTargets = active
        .filter { it.misspell }
        .mapNotNull { r ->
          val singles = (listOf(r.word) + r.variants).map { norm(it) }.filter { it.length >= 3 && !it.contains(' ') }.distinct()
          if (singles.isEmpty()) null else r to singles
        }
      src = rules
      sfx = suffix
    }

    val hits = ArrayList<Hit>()
    for ((r, re) in compiled) {
      if (pkg.isEmpty() || r.apps.isEmpty() || pkg in r.apps) {
        re.findAll(text).forEach { hits.add(Hit(r, it.range.first, it.range.last + 1)) }
      }
    }

    val activeFuzzy = fuzzyTargets.filter { (r, _) -> pkg.isEmpty() || r.apps.isEmpty() || pkg in r.apps }
    if (activeFuzzy.isNotEmpty()) {
      tokenRe.findAll(text).forEach { m ->
        var s = m.range.first
        var e = m.range.last + 1
        while (s < e && text[s] in "!#%?") s++
        while (e > s && text[e - 1] in "!#%?") e--
        if (e - s < 3) return@forEach
        val tok = text.substring(s, e)
        for ((r, words) in activeFuzzy) {
          val already = hits.any { it.rule.id == r.id && it.start <= e && s <= it.end }
          if (!already && words.any { w -> matchesToken(tok, w, suffix) }) {
            hits.add(Hit(r, s, e))
          }
        }
      }
      spacedRunRe.findAll(text).forEach { m ->
        val collapsed = m.value.replace(Regex("[ ._*\\-]+"), "")
        val s = m.range.first
        val e = m.range.last + 1
        for ((r, words) in activeFuzzy) {
          val already = hits.any { it.rule.id == r.id && it.start <= e && s <= it.end }
          if (!already && words.any { w -> matchesToken(collapsed, w, suffix) }) {
            hits.add(Hit(r, s, e))
          }
        }
      }
    }

    return hits.sortedBy { it.start }
  }
}

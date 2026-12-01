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

  private fun leetFold(s: String): String {
    val ascii = diacritics.replace(Normalizer.normalize(s.trim(), Normalizer.Form.NFD), "").lowercase()
    val sb = StringBuilder(ascii.length)
    for (c in ascii) {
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
    }
    return sb.toString()
  }

  private fun phoneticFold(s: String): String {
    val lf = leetFold(s)
    val sb = StringBuilder(lf.length)
    var i = 0
    while (i < lf.length) {
      val c = lf[i]
      val next = if (i + 1 < lf.length) lf[i + 1] else '\u0000'
      when {
        c == 'p' && next == 'h' -> { sb.append('f'); i += 2 }
        c == 'b' && next == 'h' -> { sb.append('v'); i += 2 }
        c == 'k' && next == 'h' -> { sb.append('k'); i += 2 }
        c == 'g' && next == 'h' -> { sb.append('g'); i += 2 }
        c == 'd' && next == 'h' -> { sb.append('d'); i += 2 }
        c == 't' && next == 'h' -> { sb.append('t'); i += 2 }
        c == 'c' && next == 'k' -> { sb.append('k'); i += 2 }
        c == 'o' && next == 'o' -> { sb.append('u'); i += 2 }
        c == 'e' && next == 'e' -> { sb.append('i'); i += 2 }
        c == 'z' -> { sb.append('j'); i++ }
        c == 'q' -> { sb.append('k'); i++ }
        else -> { sb.append(c); i++ }
      }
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

  private fun isOneDeletedChar(shorter: String, longer: String): Boolean {
    if (longer.length - shorter.length != 1) return false
    var i = 0
    var j = 0
    var skipped = false
    while (i < shorter.length && j < longer.length) {
      if (shorter[i] == longer[j]) {
        i++
        j++
      } else if (!skipped) {
        skipped = true
        j++
      } else {
        return false
      }
    }
    return true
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

  private fun stemCandidates(folded: String, suffix: Boolean): List<String> {
    val out = ArrayList<String>(3)
    out.add(folded)
    if (suffix && folded.length > 3) {
      for (sx in suffixes) {
        if (folded.endsWith(sx) && folded.length - sx.length >= 3) {
          val stem = folded.substring(0, folded.length - sx.length)
          out.add(stem)
          if (stem.length >= 4 && stem.last() == stem[stem.length - 2]) {
            out.add(stem.substring(0, stem.length - 1))
          }
          break
        }
      }
    }
    return out
  }

  private fun matchesToken(token: String, target: String, suffix: Boolean, allowEditDistance: Boolean): Boolean {
    val lw = leetFold(target)
    if (lw.length <= 2) return false
    val lws = squeeze(lw)
    val pw = phoneticFold(target)
    val pws = squeeze(pw)

    val leetCands = stemCandidates(leetFold(token), suffix)
    val phonCands = stemCandidates(phoneticFold(token), suffix)

    for (tw in leetCands) {
      val ts = squeeze(tw)
      if (ts == lws) return true
      if (!allowEditDistance) continue
      if (isSingleTransposition(tw, lw)) return true
      when {
        lw.length == 3 -> {
          if (tw.length >= 4 && isOneDeletedChar(lw, tw) && tw.firstOrNull() == lw.first()) return true
        }
        lw.length == 4 -> {
          if (isOneDeletedChar(tw, lw) && tw.firstOrNull() == lw.first()) return true
          if (isOneDeletedChar(lw, tw) && tw.firstOrNull() == lw.first()) return true
        }
        lw.length == 5 -> {
          if (isOneDeletedChar(tw, lw) && tw.firstOrNull() == lw.first()) return true
          if (osa(tw, lw, 1) <= 1 && tw.firstOrNull() == lw.first()) return true
        }
        lw.length in 6..7 -> {
          if (minOf(tw.length, lw.length) >= 5 && osa(tw, lw, 1) <= 1) return true
          if (minOf(ts.length, lws.length) >= 5 && osa(ts, lws, 1) <= 1) return true
        }
        else -> {
          if (minOf(tw.length, lw.length) >= 6 && osa(tw, lw, 2) <= 2) return true
          if (minOf(ts.length, lws.length) >= 6 && osa(ts, lws, 2) <= 2) return true
        }
      }
    }

    for (tp in phonCands) {
      val tps = squeeze(tp)
      if (tps == pws) return true
      if (!allowEditDistance) continue
      if (isSingleTransposition(tp, pw)) return true
      if (lw.length >= 6 && minOf(tp.length, pw.length) >= 5 && (osa(tp, pw, 1) <= 1 || (minOf(tps.length, pws.length) >= 5 && osa(tps, pws, 1) <= 1))) return true
      if (lw.length >= 8 && minOf(tp.length, pw.length) >= 6 && (osa(tp, pw, 2) <= 2 || (minOf(tps.length, pws.length) >= 6 && osa(tps, pws, 2) <= 2))) return true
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
  fun find(
    text: String,
    rules: List<Rule>,
    suffix: Boolean,
    pkg: String,
    editDistanceAtEnd: Boolean = true
  ): List<Hit> {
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
        val allowEditsForToken = editDistanceAtEnd || e < text.length
        for ((r, words) in activeFuzzy) {
          val already = hits.any { it.rule.id == r.id && it.start <= e && s <= it.end }
          if (!already && words.any { w -> matchesToken(tok, w, suffix, allowEditsForToken) }) {
            hits.add(Hit(r, s, e))
          }
        }
      }
      spacedRunRe.findAll(text).forEach { m ->
        val collapsed = m.value.replace(Regex("[ ._*\\-]+"), "")
        val s = m.range.first
        val e = m.range.last + 1
        val allowEditsForToken = editDistanceAtEnd || e < text.length
        for ((r, words) in activeFuzzy) {
          val already = hits.any { it.rule.id == r.id && it.start <= e && s <= it.end }
          if (!already && words.any { w -> matchesToken(collapsed, w, suffix, allowEditsForToken) }) {
            hits.add(Hit(r, s, e))
          }
        }
      }
    }

    return hits.sortedBy { it.start }
  }
}

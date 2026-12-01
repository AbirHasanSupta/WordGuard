package expo.modules.wordguard

import java.text.Normalizer

data class Hit(val rule: Rule, val start: Int, val end: Int)

object Matcher {
  private const val B = "[\\p{L}\\p{M}\\p{N}]"
  private val latin = Regex("^[A-Za-z]+$")
  private val leet = mapOf(
    'a' to "a@4", 'b' to "b8", 'e' to "e3", 'g' to "g9", 'i' to "i1!|",
    'l' to "l1|", 'o' to "o0", 's' to "s\$5", 't' to "t7", 'u' to "uv"
  )

  private var src: List<Rule>? = null
  private var sfx = true
  private var compiled: List<Pair<Rule, Regex>> = emptyList()

  private fun norm(s: String) = Normalizer.normalize(s.trim(), Normalizer.Form.NFC)

  private fun build(w: String, fuzzy: Boolean, suffix: Boolean): String {
    val core = if (fuzzy) {
      w.map { c ->
        val cls = leet[c.lowercaseChar()]
        (if (cls != null) "[$cls]" else Regex.escape(c.toString())) + "+"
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
      compiled = rules.filter { it.enabled && it.word.isNotBlank() }.map { it to compile(it, suffix) }
      src = rules
      sfx = suffix
    }
    return compiled
      .filter { (r, _) -> pkg.isEmpty() || r.apps.isEmpty() || pkg in r.apps }
      .flatMap { (r, re) -> re.findAll(text).map { Hit(r, it.range.first, it.range.last + 1) }.toList() }
      .sortedBy { it.start }
  }
}

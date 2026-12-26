import { KANJI_NAME_READINGS, SUFFIX_READINGS } from '../data/characterReadings.js'

// カタカナ(U+30A1-U+30F6) → ひらがな(U+3041-U+3096) は距離0x60固定
function katakanaToHiragana(str) {
  return str.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
}

/**
 * 既存保存データとの互換用正規化。
 * - 空白を除去
 * - 半角括弧 () を全角括弧 （） に統一
 * - アスタリスク系記号を全角 ＊ に統一
 */
export function normalizeName(str) {
  return String(str ?? '')
    .replace(/\s+/g, '')
    .replace(/\(/g, '（')
    .replace(/\)/g, '）')
    .replace(/[*✱✳×]/g, '＊')
    .trim()
}

/**
 * ba-timeline 側のデータ（characters.json / skillCards.json）参照用。
 * 全角括弧 （） を半角括弧 () に変換する。
 */
export function toHalfParens(str) {
  return String(str ?? '')
    .replace(/\s+/g, '')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/[*✱✳×]/g, '＊')
    .trim()
}

/**
 * キャラ名を本体名と衣装名（括弧内）に分離する。半角・全角どちらの括弧にも対応。
 */
export function splitActorName(name) {
  const half = toHalfParens(name)
  const m = half.match(/^(.*?)\(([^()]*)\)(.*)$/)
  return m ? { main: `${m[1]}${m[3]}`, sub: m[2] } : { main: half, sub: '' }
}

/**
 * 検索比較用の正規化: 全角/半角括弧を半角へ統一し、カタカナをひらがな化する。
 */
export function normalizeForSearch(str) {
  return katakanaToHiragana(toHalfParens(str))
}

/**
 * キャラ名のひらがな読みを返す（漢字混じり名と衣装接尾辞に対応）。
 */
export function characterReading(name) {
  const key = toHalfParens(name)
  if (KANJI_NAME_READINGS[key]) return KANJI_NAME_READINGS[key]
  let base = key
  for (const [kanji, reading] of Object.entries(SUFFIX_READINGS)) {
    base = base.split(kanji).join(reading)
  }
  return normalizeForSearch(base)
}

/**
 * キャラ名が検索文字列にマッチするか（ひらがな・カタカナ・漢字・衣装読みに対応）。
 */
export function matchesNameQuery(name, query) {
  const rawQuery = String(query ?? '').trim()
  if (!rawQuery) return true
  const normName = toHalfParens(name)
  const normQuery = toHalfParens(rawQuery)
  if (normName.includes(normQuery)) return true
  return characterReading(normName).includes(normalizeForSearch(normQuery))
}

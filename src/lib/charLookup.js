import { normalizeName, toHalfParens } from './kana.js'

/**
 * 旧保存データや略称ゆれを ba-timeline 側の正式登録名へ紐づける辞書。
 * 保存データの文字列自体は書き換えず、画像・属性・役割の参照時のみ使う。
 */
export const CHAR_NAME_ALIASES = {
  'ホシノ（臨戦）': 'ホシノ（臨戦）1番',
  'ホシノ（臨戦・防御）': 'ホシノ（臨戦）1番',
  'ホシノ（臨戦・タンク）': 'ホシノ（臨戦）1番',
  'ホシノ（臨戦・攻撃）': 'ホシノ（臨戦）2番',
  'ホシノ（臨戦・アタッカー）': 'ホシノ（臨戦）2番',
}

/**
 * skillCards.json のキーを normalizeName で揃えた Map に変換する。
 * `トキ(バニーガール）` のような括弧の半角/全角混在も吸収する。
 */
export function buildNormalizedCardMap(rawCards = {}) {
  const map = new Map()
  for (const [key, value] of Object.entries(rawCards)) {
    const norm = normalizeName(key)
    if (norm && !map.has(norm)) {
      map.set(norm, value)
    }
  }
  return map
}

/**
 * キャラ名から辞書参照用の候補名リストを優先順で返す。
 */
export function getLookupCandidates(name) {
  const norm = normalizeName(name)
  if (!norm) return []
  const candidates = [norm]
  const alias = CHAR_NAME_ALIASES[norm]
  if (alias && !candidates.includes(alias)) {
    candidates.push(alias)
  }
  if (norm.endsWith('（バニー）')) {
    const bunny = norm.replace(/（バニー）$/, '（バニーガール）')
    if (!candidates.includes(bunny)) candidates.push(bunny)
  }
  const withForm1 = `${norm}1番`
  if (!candidates.includes(withForm1)) {
    candidates.push(withForm1)
  }
  return candidates
}

/**
 * 候補順にキャラ情報（画像・ポートレート・属性・役割）を解決する。
 * 該当なしの場合は null / 空文字 / 'Normal' を返し、別キャラへ誤結合しない。
 */
export function resolveCharInfo(name, charByNormName, cardByNormName, assetBase = '') {
  const norm = normalizeName(name)
  const candidates = getLookupCandidates(name)

  if (charByNormName) {
    for (const key of candidates) {
      const hit = charByNormName.get(key)
      if (hit) return hit
    }
  }

  if (cardByNormName) {
    for (const key of candidates) {
      const card = cardByNormName.get(key)
      if (card) {
        return {
          normName: norm,
          name: toHalfParens(name),
          role: '',
          image: null,
          portraitUrl: card[0] ? `${assetBase}/portraits/${card[0]}.webp` : null,
          attribute: card[1] || 'Normal',
        }
      }
    }
  }

  return {
    normName: norm,
    name: toHalfParens(name),
    role: '',
    image: null,
    portraitUrl: null,
    attribute: 'Normal',
  }
}

/**
 * 候補順に charByNormName を引き、SPECIAL ロールか判定する。
 */
export function resolveIsSpecialRole(name, charByNormName) {
  if (!charByNormName) return false
  for (const key of getLookupCandidates(name)) {
    const hit = charByNormName.get(key)
    if (hit) return hit.role === 'special'
  }
  return false
}

/**
 * 旧別名（例: `ホシノ（臨戦）`）と正式登録名（`ホシノ（臨戦）1番`）を同一視するための正規キーを返す。
 */
export function canonicalCharKey(name, charByNormName) {
  const norm = normalizeName(name)
  if (!norm) return ''
  if (charByNormName) {
    for (const key of getLookupCandidates(name)) {
      if (charByNormName.has(key)) return key
    }
  }
  return CHAR_NAME_ALIASES[norm] || norm
}

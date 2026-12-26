import { normalizeName } from './kana.js'

export const STORAGE_KEY = 'defenseCompRecords'
export const MY_TEAMS_KEY = 'defenseCompMyTeams'
export const SLOT_COUNT = 6
export const ST_SLOT_COUNT = 4

export function emptySlots() {
  return Array.from({ length: SLOT_COUNT }, () => '')
}

/**
 * 非セキュアコンテキスト（LAN IP での実機確認等）でもクラッシュしないID生成。
 */
export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/**
 * 編成配列を固定6枠（0..3 = STRIKER, 4..5 = SPECIAL）に正規化する。
 *
 * - 既に長さ6（途中空欄あり）の場合は位置をそのまま保持して正規化名にする。
 * - 旧データ（空欄を詰めて長さ6未満にした配列）で isSpecialRole が渡された場合は、
 *   SPキャラを枠4..5へ、STキャラを枠0..3へ配置し直して集計ズレを軽減する。
 * - 辞書未ロード等で isSpecialRole が無い場合は先頭から並べて空文字で6枠まで埋める。
 */
export function normalizeSlots(raw, isSpecialRole) {
  const arr = Array.isArray(raw) ? raw : []
  const cleaned = arr.slice(0, SLOT_COUNT).map((item) => {
    const s = String(item ?? '').trim()
    return s ? normalizeName(s) : ''
  })

  if (arr.length >= SLOT_COUNT) {
    return cleaned
  }

  // 長さ6未満の旧データ
  const nonEmpty = cleaned.filter(Boolean)
  if (typeof isSpecialRole !== 'function') {
    while (cleaned.length < SLOT_COUNT) cleaned.push('')
    return cleaned
  }

  const out = emptySlots()
  let stIdx = 0
  let spIdx = ST_SLOT_COUNT
  for (const name of nonEmpty) {
    if (isSpecialRole(name)) {
      if (spIdx < SLOT_COUNT) {
        out[spIdx++] = name
      } else if (stIdx < ST_SLOT_COUNT) {
        out[stIdx++] = name
      }
    } else {
      if (stIdx < ST_SLOT_COUNT) {
        out[stIdx++] = name
      } else if (spIdx < SLOT_COUNT) {
        out[spIdx++] = name
      }
    }
  }
  return out
}

export function hasAnyCharacter(slots) {
  return Array.isArray(slots) && slots.some((name) => typeof name === 'string' && name.trim().length > 0)
}

function cloneRawShortArray(raw) {
  if (!Array.isArray(raw)) return null
  if (raw.length >= SLOT_COUNT) return null
  return raw.map((item) => String(item ?? '').trim()).filter(Boolean)
}

export function normalizeRecord(raw, isSpecialRole) {
  const opponentName = typeof raw?.opponent === 'string'
    ? raw.opponent.trim()
    : String(raw?.opponent?.name ?? '').trim()

  const defenseResult =
    raw?.defenseResult === 'Win' || raw?.defenseResult === 'Lose'
      ? raw.defenseResult
      : null

  const needsRoleCheck = typeof isSpecialRole !== 'function'
  const rawCharsShort = needsRoleCheck ? cloneRawShortArray(raw?.characters) : null
  const rawMyCharsShort = needsRoleCheck ? cloneRawShortArray(raw?.myCharacters) : null

  const record = {
    id: raw?.id || generateId(),
    savedAt: raw?.savedAt || new Date().toISOString(),
    kind: raw?.kind === 'oppDefense' ? 'oppDefense' : 'oppAttack',
    opponent: { name: opponentName },
    defenseResult,
    characters: normalizeSlots(raw?.characters, isSpecialRole),
    myCharacters: normalizeSlots(raw?.myCharacters, isSpecialRole),
    notes: String(raw?.notes ?? '').trim(),
  }

  // 辞書ロード前の短縮配列を保持し、未解決のまま localStorage を上書きして永久破損させない
  const legacyRaw = {}
  if (rawCharsShort && rawCharsShort.length > 0) legacyRaw.characters = rawCharsShort
  if (rawMyCharsShort && rawMyCharsShort.length > 0) legacyRaw.myCharacters = rawMyCharsShort
  if (Object.keys(legacyRaw).length > 0) {
    record._legacyRaw = legacyRaw
  }

  return record
}

/**
 * localStorage 書き出し用に内部メタ `_legacyRaw` を除去し、
 * ロール未解決の短縮配列フィールドは元の配列のまま保護する。
 */
export function serializeRecord(record) {
  const { _legacyRaw, ...clean } = record || {}
  if (!_legacyRaw) return clean
  return {
    ...clean,
    characters: _legacyRaw.characters ? [..._legacyRaw.characters] : clean.characters,
    myCharacters: _legacyRaw.myCharacters ? [..._legacyRaw.myCharacters] : clean.myCharacters,
  }
}

/**
 * 既存メモリ上のレコード（id や編集済み内容を維持したまま）のうち、
 * `_legacyRaw` を持つ旧短縮配列レコードだけをロール辞書で再配置する。
 */
export function reconcileRecordsWithRoles(records, isSpecialRole) {
  if (!Array.isArray(records) || typeof isSpecialRole !== 'function') return records
  let changed = false
  const next = records.map((rec) => {
    if (!rec?._legacyRaw) return rec
    changed = true
    const { _legacyRaw, ...rest } = rec
    return {
      ...rest,
      characters: _legacyRaw.characters
        ? normalizeSlots(_legacyRaw.characters, isSpecialRole)
        : rest.characters,
      myCharacters: _legacyRaw.myCharacters
        ? normalizeSlots(_legacyRaw.myCharacters, isSpecialRole)
        : rest.myCharacters,
    }
  })
  return changed ? next : records
}

export function loadRecords(isSpecialRole) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map((r) => normalizeRecord(r, isSpecialRole))
  } catch {
    return []
  }
}

export function saveRecords(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify((list || []).map(serializeRecord)))
}

export function loadMyTeamDefaults(isSpecialRole) {
  try {
    const raw = localStorage.getItem(MY_TEAMS_KEY)
    if (!raw) return { defense: emptySlots(), attack: emptySlots() }
    const parsed = JSON.parse(raw)
    const needsRoleCheck = typeof isSpecialRole !== 'function'
    const rawDefShort = needsRoleCheck ? cloneRawShortArray(parsed?.defense) : null
    const rawAtkShort = needsRoleCheck ? cloneRawShortArray(parsed?.attack) : null
    const result = {
      defense: normalizeSlots(parsed?.defense, isSpecialRole),
      attack: normalizeSlots(parsed?.attack, isSpecialRole),
    }
    const legacyRaw = {}
    if (rawDefShort && rawDefShort.length > 0) legacyRaw.defense = rawDefShort
    if (rawAtkShort && rawAtkShort.length > 0) legacyRaw.attack = rawAtkShort
    if (Object.keys(legacyRaw).length > 0) {
      result._legacyRaw = legacyRaw
    }
    return result
  } catch {
    return { defense: emptySlots(), attack: emptySlots() }
  }
}

export function serializeMyTeamDefaults(defaults) {
  const { _legacyRaw, ...clean } = defaults || {}
  const out = {
    defense: Array.isArray(clean.defense) ? clean.defense : emptySlots(),
    attack: Array.isArray(clean.attack) ? clean.attack : emptySlots(),
  }
  if (!_legacyRaw) return out
  return {
    defense: _legacyRaw.defense ? [..._legacyRaw.defense] : out.defense,
    attack: _legacyRaw.attack ? [..._legacyRaw.attack] : out.attack,
  }
}

export function reconcileMyTeamDefaultsWithRoles(defaults, isSpecialRole) {
  if (!defaults?._legacyRaw || typeof isSpecialRole !== 'function') return defaults
  const { _legacyRaw, ...rest } = defaults
  return {
    defense: _legacyRaw.defense
      ? normalizeSlots(_legacyRaw.defense, isSpecialRole)
      : rest.defense,
    attack: _legacyRaw.attack
      ? normalizeSlots(_legacyRaw.attack, isSpecialRole)
      : rest.attack,
  }
}

export function saveMyTeamDefaults(defaults) {
  localStorage.setItem(MY_TEAMS_KEY, JSON.stringify(serializeMyTeamDefaults(defaults)))
}

/**
 * JSONインポート時のマージ処理。
 * - `{ records, myTeamDefaults }` / `{ records, myTeams }` / 配列形式に対応
 * - 既存と同じ id を持つレコードはスキップする（二重インポートで増えない）
 */
export function mergeImportedData(existingRecords, parsed, isSpecialRole) {
  const incoming = Array.isArray(parsed) ? parsed : parsed?.records
  if (!Array.isArray(incoming)) {
    throw new Error('records配列が見つかりません。')
  }

  const existingIds = new Set(existingRecords.map((r) => r.id))
  const nextRecords = [...existingRecords]
  let addedCount = 0
  let skippedCount = 0

  for (const raw of incoming) {
    if (!raw || !Array.isArray(raw.characters)) {
      skippedCount++
      continue
    }
    const normalized = normalizeRecord(raw, isSpecialRole)
    if (!hasAnyCharacter(normalized.characters)) {
      skippedCount++
      continue
    }
    if (raw.id && existingIds.has(raw.id)) {
      skippedCount++
      continue
    }
    existingIds.add(normalized.id)
    nextRecords.push(normalized)
    addedCount++
  }

  const importedDefaultsRaw = !Array.isArray(parsed)
    ? (parsed?.myTeamDefaults || parsed?.myTeams || null)
    : null

  let importedDefaults = null
  if (importedDefaultsRaw) {
    const nextDef = normalizeSlots(importedDefaultsRaw.defense, isSpecialRole)
    const nextAtk = normalizeSlots(importedDefaultsRaw.attack, isSpecialRole)
    const hasDef = hasAnyCharacter(nextDef)
    const hasAtk = hasAnyCharacter(nextAtk)
    if (hasDef || hasAtk) {
      // 片側が空のJSONを取り込んでも既存の編成を消さないよう、非空の側だけ返す
      importedDefaults = {
        ...(hasDef ? { defense: nextDef } : {}),
        ...(hasAtk ? { attack: nextAtk } : {}),
      }
    }
  }

  return {
    records: nextRecords,
    myTeamDefaults: importedDefaults,
    addedCount,
    skippedCount,
  }
}

export function clearAllStorage() {
  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(MY_TEAMS_KEY)
}

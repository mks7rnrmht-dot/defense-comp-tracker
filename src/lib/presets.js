import { SLOT_COUNT, generateId, hasAnyCharacter, normalizeSlots } from './storage.js'

export const PRESETS_KEY = 'defenseCompPresets'

function cloneRawShortArray(raw) {
  if (!Array.isArray(raw)) return null
  if (raw.length >= SLOT_COUNT) return null
  return raw.map((item) => String(item ?? '').trim()).filter(Boolean)
}

export function normalizePreset(raw, isSpecialRole) {
  const needsRoleCheck = typeof isSpecialRole !== 'function'
  const rawShort = needsRoleCheck ? cloneRawShortArray(raw?.slots) : null
  const nameClean = String(raw?.name ?? '').trim()

  const preset = {
    id: raw?.id || generateId(),
    name: nameClean || '無題の編成',
    category: raw?.category === 'attack' ? 'attack' : 'defense',
    slots: normalizeSlots(raw?.slots, isSpecialRole),
    updatedAt: raw?.updatedAt || new Date().toISOString(),
  }

  if (rawShort && rawShort.length > 0) {
    preset._legacyRaw = { slots: rawShort }
  }

  return preset
}

export function serializePreset(preset) {
  const { _legacyRaw, ...clean } = preset || {}
  if (!_legacyRaw?.slots) return clean
  return {
    ...clean,
    slots: [..._legacyRaw.slots],
  }
}

export function reconcilePresetsWithRoles(list, isSpecialRole) {
  if (!Array.isArray(list) || typeof isSpecialRole !== 'function') return list
  let changed = false
  const next = list.map((preset) => {
    if (!preset?._legacyRaw?.slots) return preset
    changed = true
    const { _legacyRaw, ...rest } = preset
    return {
      ...rest,
      slots: normalizeSlots(_legacyRaw.slots, isSpecialRole),
    }
  })
  return changed ? next : list
}

export function loadPresets(isSpecialRole) {
  try {
    const raw = localStorage.getItem(PRESETS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map((p) => normalizePreset(p, isSpecialRole))
  } catch {
    return []
  }
}

export function savePresets(list) {
  localStorage.setItem(PRESETS_KEY, JSON.stringify((list || []).map(serializePreset)))
}

export function createPreset({ name, category, slots }, isSpecialRole) {
  return normalizePreset(
    {
      id: generateId(),
      name,
      category,
      slots,
      updatedAt: new Date().toISOString(),
    },
    isSpecialRole,
  )
}

export function mergeImportedPresets(existing, incoming, isSpecialRole) {
  if (!Array.isArray(incoming)) {
    return { presets: existing || [], addedCount: 0, skippedCount: 0 }
  }
  const base = Array.isArray(existing) ? existing : []
  const existingIds = new Set(base.map((p) => p.id))
  const nextPresets = [...base]
  let addedCount = 0
  let skippedCount = 0

  for (const raw of incoming) {
    if (!raw || typeof raw !== 'object') {
      skippedCount++
      continue
    }
    if (raw.id && existingIds.has(raw.id)) {
      skippedCount++
      continue
    }
    const preset = normalizePreset(raw, isSpecialRole)
    if (!hasAnyCharacter(preset.slots)) {
      skippedCount++
      continue
    }
    existingIds.add(preset.id)
    nextPresets.push(preset)
    addedCount++
  }

  return { presets: nextPresets, addedCount, skippedCount }
}

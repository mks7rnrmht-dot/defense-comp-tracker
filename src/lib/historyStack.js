export const MAX_HISTORY = 100

function cloneRecord(rec) {
  if (!rec || typeof rec !== 'object') return rec
  const next = {
    ...rec,
    opponent: rec.opponent && typeof rec.opponent === 'object' ? { ...rec.opponent } : rec.opponent,
    characters: Array.isArray(rec.characters) ? [...rec.characters] : rec.characters,
    myCharacters: Array.isArray(rec.myCharacters) ? [...rec.myCharacters] : rec.myCharacters,
  }
  if (rec._legacyRaw && typeof rec._legacyRaw === 'object') {
    const legacy = {}
    if (Array.isArray(rec._legacyRaw.characters)) {
      legacy.characters = [...rec._legacyRaw.characters]
    }
    if (Array.isArray(rec._legacyRaw.myCharacters)) {
      legacy.myCharacters = [...rec._legacyRaw.myCharacters]
    }
    if (Object.keys(legacy).length > 0) {
      next._legacyRaw = legacy
    }
  }
  return next
}

function cloneMyTeams(teams) {
  if (!teams || typeof teams !== 'object') return teams
  const next = {
    defense: Array.isArray(teams.defense) ? [...teams.defense] : teams.defense,
    attack: Array.isArray(teams.attack) ? [...teams.attack] : teams.attack,
  }
  if (teams._legacyRaw && typeof teams._legacyRaw === 'object') {
    const legacy = {}
    if (Array.isArray(teams._legacyRaw.defense)) {
      legacy.defense = [...teams._legacyRaw.defense]
    }
    if (Array.isArray(teams._legacyRaw.attack)) {
      legacy.attack = [...teams._legacyRaw.attack]
    }
    if (Object.keys(legacy).length > 0) {
      next._legacyRaw = legacy
    }
  }
  return next
}

export function cloneSnapshot(snapshot) {
  return {
    records: Array.isArray(snapshot?.records) ? snapshot.records.map(cloneRecord) : [],
    myTeams: cloneMyTeams(snapshot?.myTeams),
  }
}

export function createHistoryState() {
  return { past: [], future: [] }
}

export function pushHistory(state, beforeSnapshot) {
  const past = [...(state?.past || []), cloneSnapshot(beforeSnapshot)]
  if (past.length > MAX_HISTORY) {
    past.splice(0, past.length - MAX_HISTORY)
  }
  return { past, future: [] }
}

export function stepUndo(state, currentSnapshot) {
  const past = state?.past || []
  if (past.length === 0) return null
  const snapshot = past[past.length - 1]
  const nextPast = past.slice(0, -1)
  const nextFuture = [...(state?.future || []), cloneSnapshot(currentSnapshot)]
  return {
    nextState: { past: nextPast, future: nextFuture },
    snapshot: cloneSnapshot(snapshot),
  }
}

export function stepRedo(state, currentSnapshot) {
  const future = state?.future || []
  if (future.length === 0) return null
  const snapshot = future[future.length - 1]
  const nextFuture = future.slice(0, -1)
  const nextPast = [...(state?.past || []), cloneSnapshot(currentSnapshot)]
  if (nextPast.length > MAX_HISTORY) {
    nextPast.splice(0, nextPast.length - MAX_HISTORY)
  }
  return {
    nextState: { past: nextPast, future: nextFuture },
    snapshot: cloneSnapshot(snapshot),
  }
}

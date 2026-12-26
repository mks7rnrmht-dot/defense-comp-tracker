import { ST_SLOT_COUNT, SLOT_COUNT, hasAnyCharacter } from './storage.js'

/**
 * Win / Lose のみから勝率を算出する（勝敗未記録が0件なら null）。
 * 未確定値を 0% や固定値で埋めない。
 */
export function calcWinRate(wins, losses) {
  const decided = wins + losses
  if (decided <= 0) return null
  return (wins / decided) * 100
}

export function formatWinRate(winRate) {
  if (winRate === null || !Number.isFinite(winRate)) return '—'
  return `${winRate.toFixed(1)}%`
}

export function formatPercent(value) {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${value.toFixed(1)}%`
}

/**
 * モードとグローバルフィルタでレコードを絞り込む。
 */
export function filterRecords(records, mode, filters = {}) {
  const resultFilter = filters.result || 'all'
  const oppQuery = String(filters.opponent || '').trim().toLowerCase()
  const oppExact = String(filters.opponentExact || '').trim()
  const charFilter = String(filters.character || '').trim()
  const charSide = filters.characterSide || 'opp' // 'opp' | 'my' | 'either'

  return records.filter((r) => {
    if ((r.kind || 'oppAttack') !== mode) return false
    if (resultFilter === 'Win' && r.defenseResult !== 'Win') return false
    if (resultFilter === 'Lose' && r.defenseResult !== 'Lose') return false
    if (resultFilter === 'none' && (r.defenseResult === 'Win' || r.defenseResult === 'Lose')) return false

    const oppName = String(r.opponent?.name || '')
    if (oppExact) {
      const label = oppName || '(名前なし)'
      if (label !== oppExact) return false
    } else if (oppQuery && !oppName.toLowerCase().includes(oppQuery)) {
      return false
    }

    if (charFilter) {
      const inOpp = (r.characters || []).includes(charFilter)
      const inMy = (r.myCharacters || []).includes(charFilter)
      if (charSide === 'opp' && !inOpp) return false
      if (charSide === 'my' && !inMy) return false
      if (charSide === 'either' && !inOpp && !inMy) return false
    }

    return true
  })
}

/**
 * 全体のKPIサマリー。
 */
export function computeSummary(list) {
  let wins = 0
  let losses = 0
  let undecided = 0
  const stCounts = new Map()
  const spCounts = new Map()
  const oppCounts = new Map()

  for (const r of list) {
    if (r.defenseResult === 'Win') wins++
    else if (r.defenseResult === 'Lose') losses++
    else undecided++

    const chars = r.characters || []
    for (const c of new Set(chars.slice(0, ST_SLOT_COUNT).filter(Boolean))) {
      stCounts.set(c, (stCounts.get(c) || 0) + 1)
    }
    for (const c of new Set(chars.slice(ST_SLOT_COUNT, SLOT_COUNT).filter(Boolean))) {
      spCounts.set(c, (spCounts.get(c) || 0) + 1)
    }

    const oppLabel = r.opponent?.name || '(名前なし)'
    oppCounts.set(oppLabel, (oppCounts.get(oppLabel) || 0) + 1)
  }

  const pickTop = (map) => {
    const entries = [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
    if (!entries.length) return null
    const [name, count] = entries[0]
    return {
      name,
      count,
      rate: list.length ? (count / list.length) * 100 : null,
    }
  }

  return {
    total: list.length,
    wins,
    losses,
    undecided,
    decided: wins + losses,
    winRate: calcWinRate(wins, losses),
    topOppSt: pickTop(stCounts),
    topOppSp: pickTop(spCounts),
    topOpponent: pickTop(oppCounts),
  }
}

/**
 * キャラ別採用数・採用率・勝敗・勝率を集計する。
 */
export function computeCharacterStats(list, characterKey = 'characters', roleFilter = 'all') {
  const total = list.length
  if (!total) return []

  const stats = new Map()
  for (const r of list) {
    const all = r[characterKey] || []
    const slice =
      roleFilter === 'st'
        ? all.slice(0, ST_SLOT_COUNT)
        : roleFilter === 'sp'
          ? all.slice(ST_SLOT_COUNT, SLOT_COUNT)
          : all

    for (const name of new Set(slice.filter(Boolean))) {
      let row = stats.get(name)
      if (!row) {
        row = { name, count: 0, wins: 0, losses: 0, undecided: 0 }
        stats.set(name, row)
      }
      row.count++
      if (r.defenseResult === 'Win') row.wins++
      else if (r.defenseResult === 'Lose') row.losses++
      else row.undecided++
    }
  }

  return [...stats.values()]
    .map((row) => ({
      ...row,
      pickRate: (row.count / total) * 100,
      winRate: calcWinRate(row.wins, row.losses),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'))
}

/**
 * ポジション別（枠0..3 + SPまとめ[4,5]）の使用キャラ集計。
 */
export function computePositionStats(list, stLabels) {
  const total = list.length
  const groups = [
    ...stLabels.map((label, i) => ({ label, indices: [i] })),
    { label: 'SP', indices: [4, 5] },
  ]

  return groups.map((group) => {
    const counts = new Map()
    for (const r of list) {
      const seenInRecord = new Set()
      for (const idx of group.indices) {
        const name = (r.characters || [])[idx]
        if (!name || seenInRecord.has(name)) continue
        seenInRecord.add(name)
        let row = counts.get(name)
        if (!row) {
          row = { name, count: 0, wins: 0, losses: 0 }
          counts.set(name, row)
        }
        row.count++
        if (r.defenseResult === 'Win') row.wins++
        else if (r.defenseResult === 'Lose') row.losses++
      }
    }

    const rows = [...counts.values()]
      .map((row) => ({
        ...row,
        pickRate: total ? (row.count / total) * 100 : null,
        winRate: calcWinRate(row.wins, row.losses),
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'))

    return {
      label: group.label,
      indices: group.indices,
      rows,
    }
  })
}

/**
 * SP組み合わせ集計（左右区別なし）。枠4と枠5の両方が埋まり、かつ別キャラの記録のみ対象。
 */
export function computeSpPairStats(list) {
  const total = list.length
  if (!total) return []

  const counts = new Map()
  for (const r of list) {
    const rawPair = (r.characters || []).slice(ST_SLOT_COUNT, SLOT_COUNT).filter(Boolean)
    if (rawPair.length !== 2 || new Set(rawPair).size !== 2) continue
    const pair = [...rawPair].sort((a, b) => a.localeCompare(b, 'ja'))
    const key = JSON.stringify(pair)
    let row = counts.get(key)
    if (!row) {
      row = { pair, count: 0, wins: 0, losses: 0 }
      counts.set(key, row)
    }
    row.count++
    if (r.defenseResult === 'Win') row.wins++
    else if (r.defenseResult === 'Lose') row.losses++
  }

  return [...counts.values()]
    .map((row) => ({
      ...row,
      pickRate: (row.count / total) * 100,
      winRate: calcWinRate(row.wins, row.losses),
    }))
    .sort((a, b) => b.count - a.count || a.pair.join('').localeCompare(b.pair.join(''), 'ja'))
}

/**
 * 自分の編成ごとの戦績・勝率ランキング。
 * 同じ ST4枠（順序区別）＋ SP2枠（左右区別なし）を同一編成として集計する。
 */
export function computeMyCompWinRates(list) {
  const groups = new Map()

  for (const r of list) {
    const my = r.myCharacters || []
    if (!hasAnyCharacter(my)) continue
    const st = [0, 1, 2, 3].map((i) => my[i] || '')
    const spFilled = [my[4] || '', my[5] || '']
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'ja'))
    const spSorted = [spFilled[0] || '', spFilled[1] || '']
    const key = JSON.stringify({ st, sp: spSorted })

    let row = groups.get(key)
    if (!row) {
      row = {
        key,
        st,
        sp: spSorted,
        count: 0,
        wins: 0,
        losses: 0,
        undecided: 0,
      }
      groups.set(key, row)
    }
    row.count++
    if (r.defenseResult === 'Win') row.wins++
    else if (r.defenseResult === 'Lose') row.losses++
    else row.undecided++
  }

  return [...groups.values()]
    .map((row) => ({
      ...row,
      winRate: calcWinRate(row.wins, row.losses),
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count
      const ar = a.winRate ?? -1
      const br = b.winRate ?? -1
      return br - ar
    })
}

/**
 * 集計行を回数順 / 勝率高い順 / 勝率低い順で並べ替える純粋関数。
 * 勝率ソート時は勝率未確定（null）を常に末尾へ配置する。
 */
export function sortStatsRows(rows, sortBy = 'count') {
  const list = Array.isArray(rows) ? [...rows] : []
  if (sortBy === 'winRateDesc') {
    return list.sort((a, b) => {
      const aNull = a.winRate === null || !Number.isFinite(a.winRate)
      const bNull = b.winRate === null || !Number.isFinite(b.winRate)
      if (aNull !== bNull) return aNull ? 1 : -1
      if (!aNull && b.winRate !== a.winRate) return b.winRate - a.winRate
      return b.count - a.count
    })
  }
  if (sortBy === 'winRateAsc') {
    return list.sort((a, b) => {
      const aNull = a.winRate === null || !Number.isFinite(a.winRate)
      const bNull = b.winRate === null || !Number.isFinite(b.winRate)
      if (aNull !== bNull) return aNull ? 1 : -1
      if (!aNull && a.winRate !== b.winRate) return a.winRate - b.winRate
      return b.count - a.count
    })
  }
  return list.sort((a, b) => b.count - a.count)
}

/**
 * 相手プレイヤー別の遭遇数・勝敗・勝率・主力キャラTOP4を集計する。
 */
export function computeOpponentProfiles(list) {
  const groups = new Map()

  for (const r of list) {
    const label = r.opponent?.name || '(名前なし)'
    let row = groups.get(label)
    if (!row) {
      row = {
        name: label,
        count: 0,
        wins: 0,
        losses: 0,
        undecided: 0,
        charCounts: new Map(),
      }
      groups.set(label, row)
    }
    row.count++
    if (r.defenseResult === 'Win') row.wins++
    else if (r.defenseResult === 'Lose') row.losses++
    else row.undecided++

    for (const c of new Set((r.characters || []).filter(Boolean))) {
      row.charCounts.set(c, (row.charCounts.get(c) || 0) + 1)
    }
  }

  return [...groups.values()]
    .map((row) => ({
      name: row.name,
      count: row.count,
      wins: row.wins,
      losses: row.losses,
      undecided: row.undecided,
      winRate: calcWinRate(row.wins, row.losses),
      topChars: [...row.charCounts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
        .slice(0, 4)
        .map(([name, count]) => ({ name, count })),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'))
}

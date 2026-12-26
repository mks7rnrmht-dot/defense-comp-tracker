import { describe, expect, it } from 'vitest'
import { matchesNameQuery, normalizeName, splitActorName, toHalfParens } from '../kana.js'
import {
  generateId,
  mergeImportedData,
  normalizeRecord,
  normalizeSlots,
  reconcileMyTeamDefaultsWithRoles,
  reconcileRecordsWithRoles,
  serializeMyTeamDefaults,
  serializeRecord,
} from '../storage.js'
import {
  calcWinRate,
  computeCharacterStats,
  computeMyCompWinRates,
  computeOpponentProfiles,
  computePositionStats,
  computeSpPairStats,
  computeSummary,
  filterRecords,
  formatWinRate,
  sortStatsRows,
} from '../analytics.js'
import { buildPageNumbers, HISTORY_PAGE_SIZE, paginateItems } from '../pagination.js'
import {
  buildNormalizedCardMap,
  canonicalCharKey,
  resolveCharInfo,
  resolveIsSpecialRole,
} from '../charLookup.js'
import { CURRENT_ORIGIN, LEGACY_ORIGIN, getOriginKind, isProductionOrigin, shouldShowMoveBanner } from '../migration.js'

const mockIsSpecial = (name) => ['シロコ（水着）', 'ナギサ', 'ヒビキ', '佐天涙子'].includes(name)

describe('kana.js', () => {
  it('normalizes spaces, brackets, and asterisks', () => {
    expect(normalizeName('シロコ (水着)')).toBe('シロコ（水着）')
    expect(normalizeName('シロコ*テラー')).toBe('シロコ＊テラー')
    expect(toHalfParens('シロコ（水着）')).toBe('シロコ(水着)')
  })

  it('splits base name and costume with either bracket width', () => {
    expect(splitActorName('シロコ（水着）')).toEqual({ main: 'シロコ', sub: '水着' })
    expect(splitActorName('ハナコ(水着)')).toEqual({ main: 'ハナコ', sub: '水着' })
    expect(splitActorName('シュン')).toEqual({ main: 'シュン', sub: '' })
  })

  it('matches hiragana, katakana, kanji, and costume readings', () => {
    expect(matchesNameQuery('シロコ（水着）', 'みずぎ')).toBe(true)
    expect(matchesNameQuery('シロコ（水着）', 'しろこ')).toBe(true)
    expect(matchesNameQuery('御坂美琴', 'みさか')).toBe(true)
    expect(matchesNameQuery('ハルナ（正月）', 'しょうがつ')).toBe(true)
    expect(matchesNameQuery('シュン', 'ホシノ')).toBe(false)
  })
})

describe('storage.js', () => {
  it('keeps fixed 6-slot positions even when middle slots are empty', () => {
    const slots = normalizeSlots(['シュン', '', 'ホシノ', '', 'シロコ(水着)', 'ナギサ'], mockIsSpecial)
    expect(slots).toEqual(['シュン', '', 'ホシノ', '', 'シロコ（水着）', 'ナギサ'])
  })

  it('migrates legacy short arrays by placing SP characters into slots 4..5', () => {
    const migrated = normalizeSlots(['シュン', 'ホシノ', 'ナギサ', 'ヒビキ'], mockIsSpecial)
    expect(migrated).toEqual(['シュン', 'ホシノ', '', '', 'ナギサ', 'ヒビキ'])
  })

  it('defaults missing kind to oppAttack', () => {
    const rec = normalizeRecord({
      id: 'legacy-1',
      opponent: { name: '相手A' },
      characters: ['シュン', 'シロコ(水着)'],
    }, mockIsSpecial)
    expect(rec.kind).toBe('oppAttack')
    expect(rec.defenseResult).toBe(null)
    expect(rec.characters).toEqual(['シュン', '', '', '', 'シロコ（水着）', ''])
  })

  it('skips duplicate IDs on JSON import instead of duplicating records', () => {
    const existing = [
      normalizeRecord({
        id: 'dup-1',
        opponent: { name: 'A' },
        characters: ['シュン', '', '', '', 'ナギサ', ''],
      }),
    ]
    const incoming = {
      records: [
        { id: 'dup-1', opponent: { name: 'A' }, characters: ['シュン', '', '', '', 'ナギサ', ''] },
        { id: 'new-1', opponent: { name: 'B' }, characters: ['ホシノ', '', '', '', 'ヒビキ', ''] },
        { id: 'bad-1', opponent: { name: 'C' }, characters: [] },
      ],
      myTeamDefaults: {
        defense: ['シュン', 'ホシノ', '', '', 'ナギサ', ''],
        attack: ['', '', '', '', '', ''],
      },
    }
    const result = mergeImportedData(existing, incoming, mockIsSpecial)
    expect(result.addedCount).toBe(1)
    expect(result.skippedCount).toBe(2)
    expect(result.records).toHaveLength(2)
    expect(result.records[1].id).toBe('new-1')
    expect(result.myTeamDefaults.defense[4]).toBe('ナギサ')
  })

  it('preserves legacy short arrays on serialize before roles are loaded', () => {
    const rec = normalizeRecord({
      id: 'legacy-protect-1',
      opponent: { name: '相手B' },
      characters: ['シュン', 'ホシノ', 'ナギサ', 'ヒビキ'],
      myCharacters: ['ユウカ', 'シロコ(水着)'],
    })
    expect(rec._legacyRaw).toEqual({
      characters: ['シュン', 'ホシノ', 'ナギサ', 'ヒビキ'],
      myCharacters: ['ユウカ', 'シロコ(水着)'],
    })
    const serialized = serializeRecord(rec)
    expect(serialized._legacyRaw).toBeUndefined()
    expect(serialized.characters).toEqual(['シュン', 'ホシノ', 'ナギサ', 'ヒビキ'])
    expect(serialized.myCharacters).toEqual(['ユウカ', 'シロコ(水着)'])
  })

  it('reconciles legacy records with roles while keeping existing IDs intact', () => {
    const initial = [
      normalizeRecord({
        id: 'keep-this-id',
        opponent: { name: '相手C' },
        characters: ['シュン', 'ホシノ', 'ナギサ', 'ヒビキ'],
        myCharacters: ['ユウカ', 'シロコ(水着)'],
      }),
    ]
    const reconciled = reconcileRecordsWithRoles(initial, mockIsSpecial)
    expect(reconciled[0].id).toBe('keep-this-id')
    expect(reconciled[0]._legacyRaw).toBeUndefined()
    expect(reconciled[0].characters).toEqual(['シュン', 'ホシノ', '', '', 'ナギサ', 'ヒビキ'])
    expect(reconciled[0].myCharacters).toEqual(['ユウカ', '', '', '', 'シロコ（水着）', ''])
  })

  it('preserves and reconciles legacy short myTeamDefaults', () => {
    const pending = {
      defense: ['シュン', 'ナギサ', '', '', '', ''],
      attack: ['ユウカ', '', '', '', '', ''],
      _legacyRaw: { defense: ['シュン', 'ナギサ'] },
    }
    const serialized = serializeMyTeamDefaults(pending)
    expect(serialized._legacyRaw).toBeUndefined()
    expect(serialized.defense).toEqual(['シュン', 'ナギサ'])
    const reconciled = reconcileMyTeamDefaultsWithRoles(pending, mockIsSpecial)
    expect(reconciled._legacyRaw).toBeUndefined()
    expect(reconciled.defense).toEqual(['シュン', '', '', '', 'ナギサ', ''])
    expect(reconciled.attack).toEqual(['ユウカ', '', '', '', '', ''])
  })

  it('does not overwrite existing defaults when imported myTeamDefaults are empty', () => {
    const res = mergeImportedData([], {
      records: [],
      myTeamDefaults: {
        defense: ['', '', '', '', '', ''],
        attack: ['', '', '', '', '', ''],
      },
    }, mockIsSpecial)
    expect(res.myTeamDefaults).toBeNull()

    const partial = mergeImportedData([], {
      records: [],
      myTeamDefaults: {
        defense: ['シュン', '', '', '', 'ナギサ', ''],
        attack: ['', '', '', '', '', ''],
      },
    }, mockIsSpecial)
    expect(partial.myTeamDefaults.defense[0]).toBe('シュン')
    expect(partial.myTeamDefaults.attack).toBeUndefined()
  })

  it('generates unique UUID-formatted IDs', () => {
    const a = generateId()
    const b = generateId()
    expect(a).not.toBe(b)
    expect(a).toMatch(/^[0-9a-f-]{36}$/i)
  })
})

describe('analytics.js', () => {
  const records = [
    normalizeRecord({
      id: 'r1',
      kind: 'oppAttack',
      opponent: { name: 'アオイ' },
      defenseResult: 'Win',
      characters: ['シュン', '', 'ユウカ', 'ホシノ', 'シロコ（水着）', 'ナギサ'],
      myCharacters: ['シュン', 'ホシノ', 'ユウカ', 'ツバキ', 'シロコ（水着）', 'ナギサ'],
    }),
    normalizeRecord({
      id: 'r2',
      kind: 'oppAttack',
      opponent: { name: 'アオイ' },
      defenseResult: 'Lose',
      characters: ['イオリ', 'シュン', 'マリナ', 'ユウカ', 'ナギサ', 'シロコ（水着）'],
      myCharacters: ['シュン', 'ホシノ', 'ユウカ', 'ツバキ', 'ナギサ', 'シロコ（水着）'],
    }),
    normalizeRecord({
      id: 'r3',
      kind: 'oppAttack',
      opponent: { name: 'ミナト' },
      defenseResult: null,
      characters: ['マリナ', 'ツバキ', 'ホシノ', 'ユウカ', 'ヒビキ', ''],
      myCharacters: ['ホシノ', 'ツバキ', 'シュン', 'イオリ', 'シロコ（水着）', 'ヒビキ'],
    }),
  ]

  it('returns null win rate when no decided matches exist', () => {
    expect(calcWinRate(0, 0)).toBeNull()
    expect(formatWinRate(null)).toBe('—')
  })

  it('computes summary counts and win rate excluding undecided matches', () => {
    const summary = computeSummary(records)
    expect(summary.total).toBe(3)
    expect(summary.wins).toBe(1)
    expect(summary.losses).toBe(1)
    expect(summary.undecided).toBe(1)
    expect(summary.winRate).toBeCloseTo(50)
    expect(summary.topOpponent.name).toBe('アオイ')
  })

  it('keeps slot positions intact in position stats even with empty A2', () => {
    const pos = computePositionStats(records, ['A1', 'A2', 'A3', 'A4'])
    const a2 = pos.find((p) => p.label === 'A2')
    const a3 = pos.find((p) => p.label === 'A3')
    expect(a2.rows.map((r) => r.name)).toEqual(['シュン', 'ツバキ'])
    expect(a3.rows.map((r) => r.name)).toEqual(['ホシノ', 'マリナ', 'ユウカ'])
  })

  it('merges SP pairs regardless of left/right order and skips single SP records', () => {
    const pairs = computeSpPairStats(records)
    expect(pairs).toHaveLength(1)
    expect(pairs[0].pair).toEqual(['シロコ（水着）', 'ナギサ'])
    expect(pairs[0].count).toBe(2)
    expect(pairs[0].winRate).toBeCloseTo(50)
  })

  it('groups my compositions ignoring SP order', () => {
    const comps = computeMyCompWinRates(records)
    expect(comps).toHaveLength(2)
    expect(comps[0].count).toBe(2)
    expect(comps[0].wins).toBe(1)
    expect(comps[0].losses).toBe(1)
    expect(comps[1].count).toBe(1)
    expect(comps[1].winRate).toBeNull()
  })

  it('filters records consistently by result, opponent, and character', () => {
    expect(filterRecords(records, 'oppAttack', { result: 'Win' })).toHaveLength(1)
    expect(filterRecords(records, 'oppAttack', { opponentExact: 'アオイ' })).toHaveLength(2)
    expect(filterRecords(records, 'oppAttack', { character: 'イオリ', characterSide: 'opp' })).toHaveLength(1)
    expect(filterRecords(records, 'oppAttack', { character: 'イオリ', characterSide: 'my' })).toHaveLength(1)
  })

  it('computes opponent profiles and character stats', () => {
    const profiles = computeOpponentProfiles(records)
    expect(profiles[0].name).toBe('アオイ')
    expect(profiles[0].count).toBe(2)
    expect(profiles[0].winRate).toBeCloseTo(50)
    const oppChars = computeCharacterStats(records, 'characters', 'sp')
    expect(oppChars.find((c) => c.name === 'ナギサ')?.count).toBe(2)
  })

  it('merges single-SP compositions regardless of slot side and excludes duplicate SP pairs', () => {
    const edgeRecords = [
      normalizeRecord({
        id: 'e1',
        kind: 'oppAttack',
        defenseResult: 'Win',
        characters: ['シュン', '', '', '', 'ナギサ', 'ナギサ'],
        myCharacters: ['シュン', 'ホシノ', '', '', 'ナギサ', ''],
      }),
      normalizeRecord({
        id: 'e2',
        kind: 'oppAttack',
        defenseResult: 'Lose',
        characters: ['シュン', '', '', '', 'ヒビキ', ''],
        myCharacters: ['シュン', 'ホシノ', '', '', '', 'ナギサ'],
      }),
    ]
    expect(computeSpPairStats(edgeRecords)).toEqual([])
    const comps = computeMyCompWinRates(edgeRecords)
    expect(comps).toHaveLength(1)
    expect(comps[0].count).toBe(2)
    expect(comps[0].winRate).toBeCloseTo(50)
  })

  it('filters undecided matches including undefined/empty defenseResult and exposes topOppSp', () => {
    const list = [
      { id: 'u1', kind: 'oppAttack', opponent: { name: 'A' }, defenseResult: null, characters: ['シュン', '', '', '', 'シロコ（水着）', ''] },
      { id: 'u2', kind: 'oppAttack', opponent: { name: 'B' }, defenseResult: undefined, characters: ['', '', '', '', 'シロコ（水着）', ''] },
      { id: 'u3', kind: 'oppAttack', opponent: { name: 'C' }, defenseResult: '', characters: ['', '', '', '', 'ナギサ', ''] },
      { id: 'u4', kind: 'oppAttack', opponent: { name: 'D' }, defenseResult: 'Win', characters: ['シュン', '', '', '', 'ナギサ', ''] },
    ]
    expect(filterRecords(list, 'oppAttack', { result: 'none' })).toHaveLength(3)
    const summary = computeSummary(list)
    expect(summary.topOppSp.name).toBe('シロコ（水着）')
    expect(summary.topOppSp.count).toBe(2)
  })

  it('sorts stats rows by count or winRate keeping null winRates at the end', () => {
    const sampleRows = [
      { name: 'A', count: 5, winRate: null },
      { name: 'B', count: 2, winRate: 100 },
      { name: 'C', count: 4, winRate: 25 },
      { name: 'D', count: 3, winRate: 75 },
    ]
    expect(sortStatsRows(sampleRows, 'count').map((r) => r.name)).toEqual(['A', 'C', 'D', 'B'])
    expect(sortStatsRows(sampleRows, 'winRateDesc').map((r) => r.name)).toEqual(['B', 'D', 'C', 'A'])
    expect(sortStatsRows(sampleRows, 'winRateAsc').map((r) => r.name)).toEqual(['C', 'D', 'B', 'A'])
  })
})

describe('pagination.js', () => {
  it('keeps 30 items on a single page and splits 31+ into multiple pages', () => {
    const items30 = Array.from({ length: 30 }, (_, i) => i + 1)
    const p30 = paginateItems(items30, 1, HISTORY_PAGE_SIZE)
    expect(p30.totalPages).toBe(1)
    expect(p30.items).toHaveLength(30)
    expect(p30.startIndex).toBe(1)
    expect(p30.endIndex).toBe(30)

    const items31 = Array.from({ length: 31 }, (_, i) => i + 1)
    const p2 = paginateItems(items31, 2, HISTORY_PAGE_SIZE)
    expect(p2.totalPages).toBe(2)
    expect(p2.items).toEqual([31])
    expect(p2.startIndex).toBe(31)
    expect(p2.endIndex).toBe(31)
  })

  it('clamps out-of-range pages and handles empty arrays', () => {
    const empty = paginateItems([], 3)
    expect(empty.page).toBe(1)
    expect(empty.totalPages).toBe(1)
    expect(empty.startIndex).toBe(0)
    expect(empty.endIndex).toBe(0)

    const items = Array.from({ length: 65 }, (_, i) => i + 1)
    expect(paginateItems(items, 99).page).toBe(3)
    expect(paginateItems(items, 0).page).toBe(1)
  })

  it('builds compact page number lists with ellipsis for many pages', () => {
    expect(buildPageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5])
    expect(buildPageNumbers(1, 12)).toEqual([1, 2, 3, 4, '...', 12])
    expect(buildPageNumbers(6, 12)).toEqual([1, '...', 5, 6, 7, '...', 12])
    expect(buildPageNumbers(12, 12)).toEqual([1, '...', 9, 10, 11, 12])
  })
})

describe('charLookup.js', () => {
  const cardMap = buildNormalizedCardMap({
    'ホシノ(臨戦)1番': ['CH0258', 'Mystic'],
    'ホシノ(臨戦)2番': ['CH0258_01', 'Mystic'],
    'トキ(バニーガール）': ['CH0211', 'Explosion'],
  })
  const charMap = new Map([
    [
      'ホシノ（臨戦）1番',
      {
        normName: 'ホシノ（臨戦）1番',
        role: 'striker',
        image: '/characters/ホシノ_臨戦_1番.png',
        portraitUrl: '/portraits/CH0258.webp',
        attribute: 'Mystic',
      },
    ],
    [
      'ホシノ（臨戦）2番',
      {
        normName: 'ホシノ（臨戦）2番',
        role: 'striker',
        image: '/characters/ホシノ_臨戦_2番.png',
        portraitUrl: '/portraits/CH0258_01.webp',
        attribute: 'Mystic',
      },
    ],
    [
      'トキ（バニーガール）',
      {
        normName: 'トキ（バニーガール）',
        role: 'striker',
        image: '/characters/トキ_バニーガール.png',
        portraitUrl: '/portraits/CH0211.webp',
        attribute: 'Explosion',
      },
    ],
  ])

  it('resolves Hoshino Armed without form suffix to form 1 (CH0258)', () => {
    const info = resolveCharInfo('ホシノ（臨戦）', charMap, cardMap)
    expect(info.portraitUrl).toBe('/portraits/CH0258.webp')
    expect(info.attribute).toBe('Mystic')
    expect(info.role).toBe('striker')
    expect(resolveIsSpecialRole('ホシノ（臨戦）', charMap)).toBe(false)
  })

  it('resolves Hoshino Armed form 2 to CH0258_01', () => {
    const info = resolveCharInfo('ホシノ（臨戦）2番', charMap, cardMap)
    expect(info.portraitUrl).toBe('/portraits/CH0258_01.webp')
  })

  it('resolves Toki Bunny variants across mixed brackets and short suffix', () => {
    expect(resolveCharInfo('トキ（バニーガール）', charMap, cardMap).portraitUrl).toBe('/portraits/CH0211.webp')
    expect(resolveCharInfo('トキ(バニーガール)', charMap, cardMap).portraitUrl).toBe('/portraits/CH0211.webp')
    expect(resolveCharInfo('トキ（バニー）', charMap, cardMap).portraitUrl).toBe('/portraits/CH0211.webp')
    expect(resolveCharInfo('トキ(バニーガール）', null, cardMap).portraitUrl).toBe('/portraits/CH0211.webp')
  })

  it('returns empty image/portrait for unknown character without mis-linking', () => {
    const unknown = resolveCharInfo('未登録の生徒', charMap, cardMap)
    expect(unknown.image).toBeNull()
    expect(unknown.portraitUrl).toBeNull()
    expect(unknown.role).toBe('')
    expect(unknown.attribute).toBe('Normal')
  })

  it('canonicalizes alias names to prevent duplicate party entries', () => {
    expect(canonicalCharKey('ホシノ（臨戦）', charMap)).toBe('ホシノ（臨戦）1番')
    expect(canonicalCharKey('ホシノ（臨戦）1番', charMap)).toBe('ホシノ（臨戦）1番')
    expect(canonicalCharKey('ホシノ（臨戦）2番', charMap)).toBe('ホシノ（臨戦）2番')
  })
})

describe('migration.js', () => {
  it('identifies the production domain and origin kinds accurately', () => {
    expect(isProductionOrigin(CURRENT_ORIGIN)).toBe(true)
    expect(isProductionOrigin(LEGACY_ORIGIN)).toBe(false)
    expect(isProductionOrigin('http://localhost:3777')).toBe(false)
    expect(getOriginKind(CURRENT_ORIGIN)).toBe('production')
    expect(getOriginKind(LEGACY_ORIGIN)).toBe('legacy')
    expect(getOriginKind('http://localhost:3777')).toBe('local')
    expect(getOriginKind('http://192.168.1.15:3777')).toBe('local')
    expect(getOriginKind('https://defense-comp-tracker-git-feat.vercel.app')).toBe('preview')
  })

  it('controls banner visibility with backup priority and dismissal', () => {
    expect(shouldShowMoveBanner({ isProd: true, isDev: false, dismissed: false, hasBackup: false })).toBe(true)
    expect(shouldShowMoveBanner({ isProd: true, isDev: false, dismissed: true, hasBackup: false })).toBe(false)
    expect(shouldShowMoveBanner({ isProd: true, isDev: false, dismissed: true, hasBackup: true })).toBe(true)
    expect(shouldShowMoveBanner({ isProd: false, isDev: true, dismissed: false, hasBackup: false })).toBe(true)
    expect(shouldShowMoveBanner({ isProd: false, isDev: false, dismissed: false, hasBackup: true })).toBe(false)
  })
})

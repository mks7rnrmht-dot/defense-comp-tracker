import { describe, expect, it } from 'vitest'
import skillCardsData from '../../data/skillCards.json'
import { SAMPLE_PRESETS, SAMPLE_TUTORIAL_OPP_SLOTS } from '../../data/sampleRecords.js'
import { TUTORIAL_SEEN_KEY, TUTORIAL_STEPS } from '../../data/tutorialSteps.js'
import { buildNormalizedCardMap } from '../charLookup.js'
import {
  MAX_HISTORY,
  cloneSnapshot,
  createHistoryState,
  pushHistory,
  stepRedo,
  stepUndo,
} from '../historyStack.js'
import { normalizeName } from '../kana.js'
import {
  PRESETS_KEY,
  createPreset,
  mergeImportedPresets,
  normalizePreset,
  reconcilePresetsWithRoles,
  serializePreset,
} from '../presets.js'

const mockIsSpecial = (name) => ['シロコ（水着）', 'ナギサ', 'ヒビキ', '佐天涙子'].includes(name)

function makeSnapshot(tag, extra = {}) {
  return {
    records: [
      {
        id: `rec-${tag}`,
        opponent: { name: `相手-${tag}` },
        defenseResult: 'Win',
        characters: ['シュン', '', '', '', 'ナギサ', ''],
        myCharacters: ['ホシノ', '', '', '', 'シロコ（水着）', ''],
        ...extra,
      },
    ],
    myTeams: {
      defense: ['ホシノ', '', '', '', 'シロコ（水着）', ''],
      attack: ['シュン', '', '', '', 'ナギサ', ''],
    },
  }
}

describe('historyStack.js', () => {
  it('pushes snapshots, steps undo/redo, and clears redo on new push', () => {
    let state = createHistoryState()
    const s0 = makeSnapshot('0')
    const s1 = makeSnapshot('1')
    const s2 = makeSnapshot('2')

    expect(stepUndo(state, s0)).toBeNull()
    expect(stepRedo(state, s0)).toBeNull()

    state = pushHistory(state, s0)
    state = pushHistory(state, s1)
    expect(state.past).toHaveLength(2)
    expect(state.future).toHaveLength(0)

    const undone1 = stepUndo(state, s2)
    expect(undone1.snapshot.records[0].id).toBe('rec-1')
    expect(undone1.nextState.past).toHaveLength(1)
    expect(undone1.nextState.future).toHaveLength(1)

    const undone2 = stepUndo(undone1.nextState, undone1.snapshot)
    expect(undone2.snapshot.records[0].id).toBe('rec-0')
    expect(undone2.nextState.past).toHaveLength(0)
    expect(undone2.nextState.future).toHaveLength(2)

    const redone1 = stepRedo(undone2.nextState, undone2.snapshot)
    expect(redone1.snapshot.records[0].id).toBe('rec-1')
    expect(redone1.nextState.past).toHaveLength(1)
    expect(redone1.nextState.future).toHaveLength(1)

    // 新しい変更を積むと future がクリアされる
    const branched = pushHistory(redone1.nextState, redone1.snapshot)
    expect(branched.future).toHaveLength(0)
    expect(branched.past).toHaveLength(2)
  })

  it('caps past stack at MAX_HISTORY', () => {
    let state = createHistoryState()
    for (let i = 0; i < MAX_HISTORY + 15; i++) {
      state = pushHistory(state, makeSnapshot(String(i)))
    }
    expect(state.past).toHaveLength(MAX_HISTORY)
    expect(state.past[0].records[0].id).toBe('rec-15')
    expect(state.past[MAX_HISTORY - 1].records[0].id).toBe(`rec-${MAX_HISTORY + 14}`)
  })

  it('deep-clones snapshots and preserves _legacyRaw metadata', () => {
    const original = makeSnapshot('raw', {
      _legacyRaw: { characters: ['シュン', 'ナギサ'] },
    })
    original.myTeams._legacyRaw = { defense: ['ホシノ', 'シロコ（水着）'] }

    const cloned = cloneSnapshot(original)
    cloned.records[0].characters[0] = 'ユウカ'
    cloned.records[0].opponent.name = '変更後'
    cloned.records[0]._legacyRaw.characters.push('ヒビキ')
    cloned.myTeams.defense[0] = 'ツバキ'
    cloned.myTeams._legacyRaw.defense.push('ナギサ')

    expect(original.records[0].characters[0]).toBe('シュン')
    expect(original.records[0].opponent.name).toBe('相手-raw')
    expect(original.records[0]._legacyRaw.characters).toEqual(['シュン', 'ナギサ'])
    expect(original.myTeams.defense[0]).toBe('ホシノ')
    expect(original.myTeams._legacyRaw.defense).toEqual(['ホシノ', 'シロコ（水着）'])
  })
})

describe('presets.js', () => {
  it('uses an independent localStorage key', () => {
    expect(PRESETS_KEY).toBe('defenseCompPresets')
    expect(TUTORIAL_SEEN_KEY).toBe('defenseCompTutorialSeen')
  })

  it('normalizes preset fields and falls back invalid category to defense', () => {
    const p = normalizePreset({
      id: 'p1',
      name: '  テスト編成  ',
      category: 'unknown',
      slots: ['シュン', '', 'ホシノ', '', 'シロコ(水着)', 'ナギサ'],
    }, mockIsSpecial)
    expect(p.id).toBe('p1')
    expect(p.name).toBe('テスト編成')
    expect(p.category).toBe('defense')
    expect(p.slots).toEqual(['シュン', '', 'ホシノ', '', 'シロコ（水着）', 'ナギサ'])

    const blankName = createPreset({ name: '   ', category: 'attack', slots: ['シュン', '', '', '', '', ''] }, mockIsSpecial)
    expect(blankName.name).toBe('無題の編成')
    expect(blankName.category).toBe('attack')
    expect(blankName.id).toMatch(/^[0-9a-f-]{36}$/i)
  })

  it('protects legacy short preset arrays on serialize and reconciles with roles', () => {
    const pending = normalizePreset({
      id: 'legacy-p1',
      name: '旧編成',
      category: 'defense',
      slots: ['シュン', 'ナギサ'],
    })
    expect(pending._legacyRaw).toEqual({ slots: ['シュン', 'ナギサ'] })

    const serialized = serializePreset(pending)
    expect(serialized._legacyRaw).toBeUndefined()
    expect(serialized.slots).toEqual(['シュン', 'ナギサ'])

    const reconciled = reconcilePresetsWithRoles([pending], mockIsSpecial)
    expect(reconciled[0]._legacyRaw).toBeUndefined()
    expect(reconciled[0].slots).toEqual(['シュン', '', '', '', 'ナギサ', ''])
  })

  it('merges imported presets while skipping duplicate IDs and empty compositions', () => {
    const existing = [
      normalizePreset({
        id: 'keep-1',
        name: '既存',
        category: 'defense',
        slots: ['シュン', '', '', '', 'ナギサ', ''],
      }, mockIsSpecial),
    ]
    const incoming = [
      { id: 'keep-1', name: '重複', category: 'defense', slots: ['ホシノ', '', '', '', '', ''] },
      { id: 'empty-1', name: '空編成', category: 'attack', slots: ['', '', '', '', '', ''] },
      { id: 'add-1', name: '新規', category: 'attack', slots: ['イオリ', 'シュン', '', '', 'ヒビキ', ''] },
      null,
    ]
    const res = mergeImportedPresets(existing, incoming, mockIsSpecial)
    expect(res.addedCount).toBe(1)
    expect(res.skippedCount).toBe(3)
    expect(res.presets).toHaveLength(2)
    expect(res.presets[1].id).toBe('add-1')
    expect(res.presets[1].slots[4]).toBe('ヒビキ')
  })
})

describe('tutorialSteps.js and sample presets', () => {
  it('defines valid tutorial steps with titles, bodies, and unique selectors for targeted steps', () => {
    expect(TUTORIAL_STEPS.length).toBeGreaterThanOrEqual(5)
    expect(TUTORIAL_STEPS[0].selector).toBeNull()
    const selectors = new Set()
    for (const step of TUTORIAL_STEPS) {
      expect(step.title.trim().length).toBeGreaterThan(0)
      expect(step.body.trim().length).toBeGreaterThan(0)
      if (step.selector) {
        expect(selectors.has(step.selector)).toBe(false)
        selectors.add(step.selector)
      }
    }
  })

  it('uses only existing characters in SAMPLE_PRESETS and SAMPLE_TUTORIAL_OPP_SLOTS', () => {
    const cardMap = buildNormalizedCardMap(skillCardsData.cards || {})
    expect(SAMPLE_PRESETS).toHaveLength(3)
    expect(SAMPLE_TUTORIAL_OPP_SLOTS).toHaveLength(6)
    const allNames = [
      ...SAMPLE_PRESETS.flatMap((p) => p.slots),
      ...SAMPLE_TUTORIAL_OPP_SLOTS,
    ].filter(Boolean)
    for (const name of allNames) {
      expect(cardMap.has(normalizeName(name))).toBe(true)
    }
  })
})

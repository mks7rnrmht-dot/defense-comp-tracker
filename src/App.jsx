import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import skillCardsData from './data/skillCards.json'
import {
  SAMPLE_MY_TEAM_DEFAULTS,
  SAMPLE_PRESETS,
  SAMPLE_RECORDS,
  SAMPLE_TUTORIAL_OPP_SLOTS,
} from './data/sampleRecords.js'
import { TUTORIAL_STEPS, isTutorialSeen, markTutorialSeen } from './data/tutorialSteps.js'
import { filterRecords } from './lib/analytics.js'
import {
  buildNormalizedCardMap,
  resolveCharInfo,
  resolveIsSpecialRole,
} from './lib/charLookup.js'
import { createHistoryState, pushHistory, stepRedo, stepUndo } from './lib/historyStack.js'
import { normalizeName } from './lib/kana.js'
import {
  CURRENT_ORIGIN,
  LEGACY_ORIGIN,
  MOVE_BACKUP_KEY,
  MOVE_MANAGE_PATH,
  dismissMoveBanner,
  getOriginKind,
  hasMoveBackup,
  isMoveBannerDismissed,
  shouldShowMoveBanner,
} from './lib/migration.js'
import {
  PRESETS_KEY,
  createPreset,
  loadPresets,
  mergeImportedPresets,
  reconcilePresetsWithRoles,
  savePresets,
} from './lib/presets.js'
import {
  MY_TEAMS_KEY,
  STORAGE_KEY,
  clearAllStorage,
  emptySlots,
  generateId,
  hasAnyCharacter,
  loadMyTeamDefaults,
  loadRecords,
  mergeImportedData,
  normalizeSlots,
  reconcileMyTeamDefaultsWithRoles,
  reconcileRecordsWithRoles,
  saveMyTeamDefaults,
  saveRecords,
} from './lib/storage.js'
import EntryForm from './components/EntryForm.jsx'
import HistorySection from './components/HistorySection.jsx'
import AnalyticsView from './components/AnalyticsView.jsx'
import PartySelectorModal from './components/PartySelectorModal.jsx'
import BackupModal from './components/BackupModal.jsx'
import AboutModal from './components/AboutModal.jsx'
import PresetManagerModal from './components/PresetManagerModal.jsx'
import TutorialTour from './components/TutorialTour.jsx'
import MigrationBanner from './components/MigrationBanner.jsx'
import ConfirmDialog from './components/ConfirmDialog.jsx'

const MODE_CONFIG = {
  oppAttack: {
    id: 'oppAttack',
    shortLabel: '防衛ログ',
    title: '相手の攻撃編成',
    modeHint: '自分が防衛側（相手の攻撃編成を記録）',
    oppLabels: ['A1', 'A2', 'A3', 'A4'],
    myLabels: ['D1', 'D2', 'D3', 'D4'],
    myTitle: '自分の防衛編成',
    myTeamKey: 'defense',
    resultLabel: '防衛結果',
  },
  oppDefense: {
    id: 'oppDefense',
    shortLabel: '攻撃ログ',
    title: '相手の防衛編成',
    modeHint: '自分が攻撃側（相手の防衛編成を記録）',
    oppLabels: ['D1', 'D2', 'D3', 'D4'],
    myLabels: ['A1', 'A2', 'A3', 'A4'],
    myTitle: '自分の攻撃編成',
    myTeamKey: 'attack',
    resultLabel: '攻略結果',
  },
}

const CHAR_SOURCE_URL =
  import.meta.env.DEV ? '/characters.json' : 'https://ba-timeline.kivotact.com/characters.json'
const ASSET_BASE = import.meta.env.DEV ? '' : 'https://ba-timeline.kivotact.com'
const CARD_BY_NORM_NAME = buildNormalizedCardMap(skillCardsData.cards || {})

const INITIAL_FILTERS = {
  result: 'all',
  opponent: '',
  opponentExact: '',
  character: '',
  characterSide: 'opp',
}

const SECTIONS = [
  { id: 'sec-entry', label: '入力' },
  { id: 'sec-summary', label: '概要' },
  { id: 'sec-chars', label: '使用キャラ' },
  { id: 'sec-position', label: '配置別' },
  { id: 'sec-sp-pair', label: 'SPペア' },
  { id: 'sec-my-comps', label: '自分編成' },
  { id: 'sec-opponents', label: '相手別' },
  { id: 'sec-history', label: '履歴' },
]

function formatLocalDateStamp() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export default function App() {
  const [dataSource, setDataSource] = useState(import.meta.env.DEV ? 'sample' : 'saved')
  const [mode, setMode] = useState('oppAttack')
  const [activeSection, setActiveSection] = useState('sec-entry')
  const [historyPage, setHistoryPage] = useState(1)

  const [characters, setCharacters] = useState([])
  const [charLoadError, setCharLoadError] = useState(null)

  const [savedRecords, setSavedRecords] = useState(() => loadRecords())
  const [savedMyTeams, setSavedMyTeams] = useState(() => loadMyTeamDefaults())
  const [savedPresets, setSavedPresets] = useState(() => loadPresets())

  const [sampleRecords, setSampleRecords] = useState(() => SAMPLE_RECORDS)
  const [sampleMyTeams, setSampleMyTeams] = useState(() => SAMPLE_MY_TEAM_DEFAULTS)
  const [samplePresets, setSamplePresets] = useState(() => SAMPLE_PRESETS)

  const [historyState, setHistoryState] = useState(() => createHistoryState())
  const [toast, setToast] = useState(null)

  const [opponentName, setOpponentName] = useState('')
  const [defenseResult, setDefenseResult] = useState('')
  const [oppSlots, setOppSlots] = useState(() => emptySlots())
  const [mySlots, setMySlots] = useState(() =>
    import.meta.env.DEV ? SAMPLE_MY_TEAM_DEFAULTS.defense : loadMyTeamDefaults().defense,
  )
  const [notes, setNotes] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [statusType, setStatusType] = useState('info')

  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [pickerState, setPickerState] = useState(null)
  const [presetOpen, setPresetOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [confirmState, setConfirmState] = useState(null)
  const closeAboutModal = useCallback(() => setAboutOpen(false), [])
  const closePresetModal = useCallback(() => setPresetOpen(false), [])
  const [bannerDismissed, setBannerDismissed] = useState(() => isMoveBannerDismissed())
  const [hasBackup, setHasBackup] = useState(() => hasMoveBackup())

  const originKind = typeof location !== 'undefined' ? getOriginKind(location.origin) : 'preview'
  const [tutorialOpen, setTutorialOpen] = useState(() => originKind !== 'legacy' && !isTutorialSeen())
  const [tutorialStep, setTutorialStep] = useState(0)

  const headerRef = useRef(null)
  const toastTimerRef = useRef(null)
  const tutorialPrevScrollRef = useRef(0)
  const mySlotsDirtyRef = useRef(false)
  const modeRef = useRef(mode)
  const editingIdRef = useRef(editingId)
  const isSampleRef = useRef(dataSource === 'sample')
  const roleCheckerRef = useRef(null)
  const undoHandlerRef = useRef(null)
  const redoHandlerRef = useRef(null)
  const modalOpenRef = useRef(false)

  useEffect(() => {
    modeRef.current = mode
    editingIdRef.current = editingId
    isSampleRef.current = dataSource === 'sample'
  }, [mode, editingId, dataSource])

  useEffect(() => {
    modalOpenRef.current = Boolean(
      pickerState || presetOpen || backupOpen || aboutOpen || confirmState || tutorialOpen,
    )
  }, [pickerState, presetOpen, backupOpen, aboutOpen, confirmState, tutorialOpen])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  const showMoveBanner = shouldShowMoveBanner({
    isProd: originKind === 'production' || originKind === 'legacy',
    isDev: import.meta.env.DEV,
    dismissed: bannerDismissed,
    hasBackup,
  })

  // 固定ヘッダーの実高さを CSS 変数 --header-h に同期（スマホでの見出し隠れ防止）
  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const syncHeight = () => {
      const h = Math.ceil(el.getBoundingClientRect().height)
      if (h > 0) document.documentElement.style.setProperty('--header-h', `${h}px`)
    }
    syncHeight()
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(syncHeight)
      observer.observe(el)
      return () => observer.disconnect()
    }
    window.addEventListener('resize', syncHeight)
    return () => window.removeEventListener('resize', syncHeight)
  }, [])

  // 別タブでの保存データ変更・移行控え変更を検知して同期する
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === MOVE_BACKUP_KEY) {
        setHasBackup(hasMoveBackup())
        return
      }
      if (e.key === STORAGE_KEY) {
        setSavedRecords(loadRecords(roleCheckerRef.current || undefined))
        setHistoryState(createHistoryState())
      } else if (e.key === MY_TEAMS_KEY) {
        const nextTeams = loadMyTeamDefaults(roleCheckerRef.current || undefined)
        setSavedMyTeams(nextTeams)
        setHistoryState(createHistoryState())
        if (!isSampleRef.current && !editingIdRef.current && !mySlotsDirtyRef.current) {
          setMySlots(nextTeams[MODE_CONFIG[modeRef.current].myTeamKey] || emptySlots())
        }
      } else if (e.key === PRESETS_KEY) {
        setSavedPresets(loadPresets(roleCheckerRef.current || undefined))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // キャラ一覧取得
  useEffect(() => {
    let active = true
    async function fetchChars() {
      try {
        const res = await fetch(CHAR_SOURCE_URL)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const list = await res.json()
        if (!active) return
        const enriched = list.map((c) => {
          const normName = normalizeName(c.name)
          const card = CARD_BY_NORM_NAME.get(normName) || null
          return {
            ...c,
            normName,
            image: c.image ? `${ASSET_BASE}${c.image}` : null,
            portraitUrl: card?.[0] ? `${ASSET_BASE}/portraits/${card[0]}.webp` : null,
            attribute: card?.[1] || 'Normal',
          }
        })
        enriched.sort((a, b) => a.normName.localeCompare(b.normName, 'ja'))
        const roleCharMap = new Map(enriched.map((c) => [c.normName, c]))
        const checkSpecial = (name) => resolveIsSpecialRole(name, roleCharMap)
        roleCheckerRef.current = checkSpecial
        setCharacters(enriched)
        setSavedRecords((prev) => reconcileRecordsWithRoles(prev, checkSpecial))
        setSavedPresets((prev) => reconcilePresetsWithRoles(prev, checkSpecial))
        setSavedMyTeams((prev) => {
          const reconciled = reconcileMyTeamDefaultsWithRoles(prev, checkSpecial)
          if (!mySlotsDirtyRef.current && !isSampleRef.current && !editingIdRef.current) {
            const key = MODE_CONFIG[modeRef.current].myTeamKey
            setMySlots(reconciled[key] || emptySlots())
          }
          return reconciled
        })
        setCharLoadError(null)
      } catch (err) {
        if (!active) return
        setCharLoadError(err.message || '生徒一覧の取得に失敗しました')
      }
    }
    fetchChars()
    return () => { active = false }
  }, [])

  const charByNormName = useMemo(() => {
    const map = new Map()
    for (const c of characters) {
      map.set(c.normName, c)
    }
    return map
  }, [characters])

  const getCharInfo = useCallback(
    (name) => resolveCharInfo(name, charByNormName, CARD_BY_NORM_NAME, ASSET_BASE),
    [charByNormName],
  )

  const isSpecialRole = useCallback(
    (name) => resolveIsSpecialRole(name, charByNormName),
    [charByNormName],
  )

  const isSample = dataSource === 'sample'
  const activeRecords = isSample ? sampleRecords : savedRecords
  const activeMyTeams = isSample ? sampleMyTeams : savedMyTeams
  const activePresets = isSample ? samplePresets : savedPresets
  const modeConfig = MODE_CONFIG[mode]

  // チュートリアル中は実データを変更せず、読み取り専用のサンプル状態で描画する
  const effectiveMode = tutorialOpen ? 'oppAttack' : mode
  const effectiveModeConfig = MODE_CONFIG[effectiveMode]
  const effectiveRecords = tutorialOpen ? SAMPLE_RECORDS : activeRecords
  const effectivePresets = tutorialOpen ? SAMPLE_PRESETS : activePresets
  const effectiveFilters = tutorialOpen ? INITIAL_FILTERS : filters
  const effectiveOppSlots = tutorialOpen ? SAMPLE_TUTORIAL_OPP_SLOTS : oppSlots
  const effectiveMySlots = tutorialOpen ? SAMPLE_MY_TEAM_DEFAULTS.defense : mySlots
  const effectiveEditingId = tutorialOpen ? null : editingId
  const effectiveIsSample = tutorialOpen ? true : isSample
  const effectiveHistoryPage = tutorialOpen ? 1 : historyPage
  const effectiveOpponentName = tutorialOpen ? 'ミナト' : opponentName
  const effectiveDefenseResult = tutorialOpen ? 'Win' : defenseResult
  const effectiveNotes = tutorialOpen ? '' : notes

  const canUndo = !tutorialOpen && historyState.past.length > 0
  const canRedo = !tutorialOpen && historyState.future.length > 0

  const modeRecords = useMemo(
    () => effectiveRecords.filter((r) => (r.kind || 'oppAttack') === effectiveMode),
    [effectiveRecords, effectiveMode],
  )

  const pickerCharacters = useMemo(() => {
    if (characters.length > 0) return characters
    const names = new Set()
    for (const r of savedRecords) {
      for (const n of [...(r.characters || []), ...(r.myCharacters || [])]) {
        if (n) names.add(normalizeName(n))
      }
    }
    for (const n of [...(savedMyTeams.defense || []), ...(savedMyTeams.attack || [])]) {
      if (n) names.add(normalizeName(n))
    }
    for (const p of savedPresets) {
      for (const n of p.slots || []) {
        if (n) names.add(normalizeName(n))
      }
    }
    return [...names]
      .sort((a, b) => a.localeCompare(b, 'ja'))
      .map((normName) => {
        const info = resolveCharInfo(normName, charByNormName, CARD_BY_NORM_NAME, ASSET_BASE)
        return {
          id: `saved-${normName}`,
          ...info,
          normName,
          name: normName,
        }
      })
  }, [characters, savedRecords, savedMyTeams, savedPresets, charByNormName])

  const filteredRecords = useMemo(
    () => filterRecords(effectiveRecords, effectiveMode, effectiveFilters),
    [effectiveRecords, effectiveMode, effectiveFilters],
  )

  const hasAnyFilter =
    effectiveFilters.result !== 'all' ||
    Boolean(effectiveFilters.opponent.trim()) ||
    Boolean(effectiveFilters.opponentExact) ||
    Boolean(effectiveFilters.character)

  const opponentSuggestions = useMemo(() => {
    const set = new Set()
    for (const r of modeRecords) {
      const name = r.opponent?.name?.trim()
      if (name) set.add(name)
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'ja'))
  }, [modeRecords])

  const allOpponentLabels = useMemo(() => {
    const set = new Set()
    for (const r of modeRecords) {
      set.add(r.opponent?.name || '(名前なし)')
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'ja'))
  }, [modeRecords])

  function notify(msg, type = 'info') {
    setStatusMsg(msg)
    setStatusType(type)
  }

  function showToast(text, type = 'info') {
    setToast({ text, type })
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, 2600)
  }

  function recordUndoSnapshot(beforeSnapshot) {
    setHistoryState((prev) => pushHistory(prev, beforeSnapshot))
  }

  // 書き込みを先に実行し、成功したときだけ画面状態を更新する（不整合防止）
  function commitRecords(nextList) {
    if (isSample) {
      setSampleRecords(nextList)
      return true
    }
    try {
      saveRecords(nextList)
      setSavedRecords(nextList)
      return true
    } catch (err) {
      notify(`ブラウザへの保存に失敗しました（空き容量や保存許可を確認してください）: ${err.message}`, 'error')
      return false
    }
  }

  function commitMyTeams(nextDefaults, clearedKey) {
    let cleaned = nextDefaults
    if (clearedKey && nextDefaults?._legacyRaw) {
      const nextLegacy = { ...nextDefaults._legacyRaw }
      delete nextLegacy[clearedKey]
      const { _legacyRaw, ...rest } = nextDefaults
      void _legacyRaw
      cleaned = Object.keys(nextLegacy).length > 0 ? { ...rest, _legacyRaw: nextLegacy } : rest
    }
    if (isSample) {
      setSampleMyTeams(cleaned)
      return true
    }
    try {
      saveMyTeamDefaults(cleaned)
      setSavedMyTeams(cleaned)
      return true
    } catch (err) {
      notify(`自分の編成の保存に失敗しました（空き容量や保存許可を確認してください）: ${err.message}`, 'error')
      return false
    }
  }

  function commitPresets(nextList) {
    if (isSample) {
      setSamplePresets(nextList)
      return true
    }
    try {
      savePresets(nextList)
      setSavedPresets(nextList)
      return true
    } catch (err) {
      notify(`プリセットの保存に失敗しました（空き容量や保存許可を確認してください）: ${err.message}`, 'error')
      return false
    }
  }

  function applyHistorySnapshot(snapshot, label) {
    const nextRecords = snapshot.records
    const nextMyTeams = snapshot.myTeams || { defense: emptySlots(), attack: emptySlots() }
    if (isSample) {
      setSampleRecords(nextRecords)
      setSampleMyTeams(nextMyTeams)
    } else {
      try {
        saveRecords(nextRecords)
        saveMyTeamDefaults(nextMyTeams)
      } catch (err) {
        const msg = `元に戻す処理の保存に失敗しました: ${err.message}`
        notify(msg, 'error')
        showToast(msg, 'error')
        return false
      }
      setSavedRecords(nextRecords)
      setSavedMyTeams(nextMyTeams)
    }

    if (editingId) {
      const stillExists = nextRecords.some((r) => r.id === editingId)
      if (!stillExists) {
        setEditingId(null)
        mySlotsDirtyRef.current = false
        setMySlots(nextMyTeams[modeConfig.myTeamKey] || emptySlots())
      }
    } else {
      mySlotsDirtyRef.current = false
      setMySlots(nextMyTeams[modeConfig.myTeamKey] || emptySlots())
    }

    notify(label, 'ok')
    showToast(label, 'ok')
    return true
  }

  function handleUndo() {
    if (tutorialOpen) return
    const result = stepUndo(historyState, { records: activeRecords, myTeams: activeMyTeams })
    if (!result) return
    if (!applyHistorySnapshot(result.snapshot, '操作を元に戻しました')) return
    setHistoryState(result.nextState)
  }

  function handleRedo() {
    if (tutorialOpen) return
    const result = stepRedo(historyState, { records: activeRecords, myTeams: activeMyTeams })
    if (!result) return
    if (!applyHistorySnapshot(result.snapshot, '操作をやり直しました')) return
    setHistoryState(result.nextState)
  }

  useEffect(() => {
    undoHandlerRef.current = handleUndo
    redoHandlerRef.current = handleRedo
  })

  // グローバル Ctrl/Cmd+Z・Ctrl/Cmd+Y・Cmd+Shift+Z（入力中・モーダル表示中はブラウザ既定へ委譲）
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.isComposing || e.keyCode === 229) return
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      if (modalOpenRef.current) return
      const target = e.target
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return
      }
      const key = e.key.toLowerCase()
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault()
        undoHandlerRef.current?.()
      } else if ((key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey)) {
        e.preventDefault()
        redoHandlerRef.current?.()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const openTutorial = useCallback(() => {
    setPickerState(null)
    setPresetOpen(false)
    setBackupOpen(false)
    setAboutOpen(false)
    setConfirmState(null)
    tutorialPrevScrollRef.current = window.scrollY
    setTutorialStep(0)
    setTutorialOpen(true)
  }, [])

  const closeTutorial = useCallback(() => {
    markTutorialSeen()
    setTutorialOpen(false)
    setTutorialStep(0)
    const prevY = tutorialPrevScrollRef.current
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: prevY, behavior: 'auto' })
    })
  }, [])

  function handleModeChange(nextMode) {
    setMode(nextMode)
    setEditingId(null)
    mySlotsDirtyRef.current = false
    setOpponentName('')
    setDefenseResult('')
    setOppSlots(emptySlots())
    setMySlots(activeMyTeams[MODE_CONFIG[nextMode].myTeamKey] || emptySlots())
    setNotes('')
    setFilters(INITIAL_FILTERS)
    setHistoryPage(1)
    setStatusMsg('')
  }

  function handleDataSourceChange(nextSource) {
    setDataSource(nextSource)
    setHistoryState(createHistoryState())
    const defaults = nextSource === 'sample' ? sampleMyTeams : savedMyTeams
    setEditingId(null)
    mySlotsDirtyRef.current = false
    setOpponentName('')
    setDefenseResult('')
    setOppSlots(emptySlots())
    setMySlots(defaults[modeConfig.myTeamKey] || emptySlots())
    setNotes('')
    setFilters(INITIAL_FILTERS)
    setHistoryPage(1)
    setStatusMsg('')
  }

  function handleFilterChange(patch) {
    setFilters((prev) => ({ ...prev, ...patch }))
    setHistoryPage(1)
  }

  function handlePickerSlotsChange(nextSlots) {
    if (!pickerState) return
    if (pickerState.side === 'opp') {
      setOppSlots(nextSlots)
    } else if (pickerState.side === 'preset') {
      const targetId = pickerState.presetId
      const nextList = activePresets.map((p) =>
        p.id === targetId
          ? {
              ...p,
              slots: normalizeSlots(nextSlots, isSpecialRole),
              updatedAt: new Date().toISOString(),
            }
          : p,
      )
      commitPresets(nextList)
    } else {
      if (!editingId) {
        const beforeSnapshot = { records: activeRecords, myTeams: activeMyTeams }
        if (!commitMyTeams({ ...activeMyTeams, [modeConfig.myTeamKey]: nextSlots }, modeConfig.myTeamKey)) return
        recordUndoSnapshot(beforeSnapshot)
      }
      mySlotsDirtyRef.current = true
      setMySlots(nextSlots)
    }
  }

  function handleClearSlot(side, idx) {
    if (side === 'opp') {
      const next = [...oppSlots]
      next[idx] = ''
      setOppSlots(next)
    } else {
      const next = [...mySlots]
      next[idx] = ''
      if (!editingId) {
        const beforeSnapshot = { records: activeRecords, myTeams: activeMyTeams }
        if (!commitMyTeams({ ...activeMyTeams, [modeConfig.myTeamKey]: next }, modeConfig.myTeamKey)) return
        recordUndoSnapshot(beforeSnapshot)
      }
      mySlotsDirtyRef.current = true
      setMySlots(next)
    }
  }

  function handleCreatePreset({ name, category, slots, editImmediately = false }) {
    const preset = createPreset({ name, category, slots }, isSpecialRole)
    if (!commitPresets([preset, ...activePresets])) return
    showToast(`プリセット「${preset.name}」を登録しました`, 'ok')
    if (editImmediately) {
      setPickerState({ side: 'preset', presetId: preset.id, index: 0 })
    }
  }

  function handleUpdatePreset(id, patch) {
    const nextList = activePresets.map((p) => {
      if (p.id !== id) return p
      const { _legacyRaw, ...rest } = p
      void _legacyRaw
      return {
        ...rest,
        ...patch,
        _legacyRaw: patch.slots ? undefined : p._legacyRaw,
        updatedAt: new Date().toISOString(),
      }
    }).map((p) => {
      if (!p._legacyRaw) {
        const { _legacyRaw, ...clean } = p
        void _legacyRaw
        return clean
      }
      return p
    })
    commitPresets(nextList)
  }

  function handleDuplicatePreset(id) {
    const src = activePresets.find((p) => p.id === id)
    if (!src) return
    const copy = createPreset(
      {
        name: `${src.name}（コピー）`,
        category: src.category,
        slots: src.slots,
      },
      isSpecialRole,
    )
    if (!commitPresets([copy, ...activePresets])) return
    showToast(`「${copy.name}」を複製しました`, 'ok')
  }

  function handleDeletePreset(id) {
    const target = activePresets.find((p) => p.id === id)
    if (!target) return
    setConfirmState({
      title: 'プリセットを削除',
      message: `プリセット「${target.name}」を削除しますか？`,
      confirmLabel: '削除する',
      danger: true,
      onConfirm: () => {
        setConfirmState(null)
        const nextList = activePresets.filter((p) => p.id !== id)
        if (!commitPresets(nextList)) return
        if (pickerState?.side === 'preset' && pickerState.presetId === id) {
          setPickerState(null)
        }
        showToast(`プリセット「${target.name}」を削除しました`, 'info')
      },
    })
  }

  function handleApplyPresetToMy(preset) {
    const nextSlots = normalizeSlots(preset.slots, isSpecialRole)
    if (!editingId) {
      const beforeSnapshot = { records: activeRecords, myTeams: activeMyTeams }
      if (!commitMyTeams({ ...activeMyTeams, [modeConfig.myTeamKey]: nextSlots }, modeConfig.myTeamKey)) return
      recordUndoSnapshot(beforeSnapshot)
    }
    mySlotsDirtyRef.current = true
    setMySlots(nextSlots)
    setPresetOpen(false)
    showToast(`自分の編成に「${preset.name}」を反映しました`, 'ok')
    notify(`自分の編成に「${preset.name}」を反映しました。`, 'ok')
  }

  function handleApplyPresetToOpp(preset) {
    setOppSlots(normalizeSlots(preset.slots, isSpecialRole))
    setPresetOpen(false)
    showToast(`相手側に「${preset.name}」を反映しました`, 'ok')
    notify(`相手側に「${preset.name}」を反映しました。`, 'ok')
  }

  function clearOpponentFields() {
    setOpponentName('')
    setDefenseResult('')
    setOppSlots(emptySlots())
    setNotes('')
  }

  function handleSave() {
    if (!hasAnyCharacter(oppSlots)) {
      return notify('相手の生徒を1人以上選んでください。', 'error')
    }

    const oppNameClean = opponentName.trim()
    const resultValue = defenseResult === 'Win' || defenseResult === 'Lose' ? defenseResult : null
    const notesClean = notes.trim()
    const normOpp = normalizeSlots(oppSlots)
    const normMy = normalizeSlots(mySlots)

    if (editingId) {
      const exists = activeRecords.some((r) => r.id === editingId)
      if (!exists) {
        setEditingId(null)
        mySlotsDirtyRef.current = false
        setMySlots(activeMyTeams[modeConfig.myTeamKey] || emptySlots())
        return notify('編集対象の記録が見つかりませんでした。', 'error')
      }
      const nextList = activeRecords.map((r) => {
        if (r.id !== editingId) return r
        const { _legacyRaw, ...clean } = r
        void _legacyRaw
        return {
          ...clean,
          kind: mode,
          opponent: { name: oppNameClean },
          defenseResult: resultValue,
          characters: normOpp,
          myCharacters: normMy,
          notes: notesClean,
        }
      })
      const beforeSnapshot = { records: activeRecords, myTeams: activeMyTeams }
      if (!commitRecords(nextList)) return
      recordUndoSnapshot(beforeSnapshot)
      setEditingId(null)
      mySlotsDirtyRef.current = false
      setMySlots(activeMyTeams[modeConfig.myTeamKey] || emptySlots())
      clearOpponentFields()
      return notify('記録を更新しました。', 'ok')
    }

    const keyOf = (arr) => [...arr].filter(Boolean).sort().join('|')
    const isDup = modeRecords.some(
      (r) => r.opponent.name === oppNameClean && keyOf(r.characters) === keyOf(normOpp),
    )

    const newRecord = {
      id: generateId(),
      savedAt: new Date().toISOString(),
      kind: mode,
      opponent: { name: oppNameClean },
      defenseResult: resultValue,
      characters: normOpp,
      myCharacters: normMy,
      notes: notesClean,
    }
    const beforeSnapshot = { records: activeRecords, myTeams: activeMyTeams }
    if (!commitRecords([...activeRecords, newRecord])) return
    commitMyTeams({ ...activeMyTeams, [modeConfig.myTeamKey]: normMy }, modeConfig.myTeamKey)
    recordUndoSnapshot(beforeSnapshot)
    mySlotsDirtyRef.current = false
    setHistoryPage(1)
    clearOpponentFields()
    notify(
      isDup ? '保存しました（同じ相手・同じ編成の記録が既にありました）。' : '保存しました。',
      'ok',
    )
  }

  function handleCycleResult(id) {
    const rec = activeRecords.find((r) => r.id === id)
    if (!rec) return
    const nextResult =
      rec.defenseResult === 'Win'
        ? 'Lose'
        : rec.defenseResult === 'Lose'
          ? null
          : 'Win'
    const nextList = activeRecords.map((r) =>
      r.id === id ? { ...r, defenseResult: nextResult } : r,
    )
    const beforeSnapshot = { records: activeRecords, myTeams: activeMyTeams }
    if (!commitRecords(nextList)) return
    recordUndoSnapshot(beforeSnapshot)
    const msg = `結果を「${nextResult || '未記録'}」に切り替えました。`
    notify(msg, 'ok')
    showToast(`結果を「${nextResult || '未記録'}」に切替`, 'ok')
  }

  function handleDuplicateRecord(id) {
    const rec = activeRecords.find((r) => r.id === id)
    if (!rec) return
    const targetMode = rec.kind === 'oppDefense' ? 'oppDefense' : 'oppAttack'
    if (targetMode !== mode) {
      setMode(targetMode)
      setFilters(INITIAL_FILTERS)
    }
    setEditingId(null)
    mySlotsDirtyRef.current = false
    setOpponentName(rec.opponent?.name || '')
    setDefenseResult('')
    setOppSlots(normalizeSlots(rec.characters, isSpecialRole))
    setMySlots(activeMyTeams[MODE_CONFIG[targetMode].myTeamKey] || emptySlots())
    setNotes('')
    notify('相手の編成をフォームに複製しました', 'info')
    showToast('相手の編成を入力欄へ複製しました', 'info')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleEditRecord(id) {
    const rec = activeRecords.find((r) => r.id === id)
    if (!rec) return
    const targetMode = rec.kind === 'oppDefense' ? 'oppDefense' : 'oppAttack'
    if (targetMode !== mode) {
      setMode(targetMode)
      setFilters(INITIAL_FILTERS)
    }
    setEditingId(rec.id)
    setOpponentName(rec.opponent?.name || '')
    setDefenseResult(rec.defenseResult || '')
    setOppSlots(normalizeSlots(rec.characters, isSpecialRole))
    setMySlots(normalizeSlots(rec.myCharacters, isSpecialRole))
    setNotes(rec.notes || '')
    notify('編集中です。内容を直して「変更を保存」を押してください。', 'info')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleCancelEdit() {
    setEditingId(null)
    mySlotsDirtyRef.current = false
    setMySlots(activeMyTeams[modeConfig.myTeamKey] || emptySlots())
    clearOpponentFields()
    notify('編集をやめました。', 'info')
  }

  function handleDeleteRecord(id) {
    setConfirmState({
      title: '記録を削除',
      message: 'この対戦記録を削除しますか？削除後も「元に戻す（Ctrl+Z）」で復元できます。',
      confirmLabel: '削除する',
      danger: true,
      onConfirm: () => {
        setConfirmState(null)
        const nextList = activeRecords.filter((r) => r.id !== id)
        const beforeSnapshot = { records: activeRecords, myTeams: activeMyTeams }
        if (!commitRecords(nextList)) return
        recordUndoSnapshot(beforeSnapshot)
        if (id === editingId) {
          setEditingId(null)
          mySlotsDirtyRef.current = false
          setMySlots(activeMyTeams[modeConfig.myTeamKey] || emptySlots())
          clearOpponentFields()
        }
        notify('記録を削除しました。', 'info')
        showToast('記録を削除しました（↩ で戻せます）', 'info')
      },
    })
  }

  function handleUpdateNote(id, nextNote) {
    const nextList = activeRecords.map((r) => (r.id === id ? { ...r, notes: nextNote } : r))
    const beforeSnapshot = { records: activeRecords, myTeams: activeMyTeams }
    if (!commitRecords(nextList)) return
    recordUndoSnapshot(beforeSnapshot)
    notify('備考を更新しました。', 'ok')
    showToast('備考を更新しました', 'ok')
  }

  function handleExport() {
    const exportList = isSample ? sampleRecords : savedRecords
    const exportDefaults = isSample ? sampleMyTeams : savedMyTeams
    const exportPresets = isSample ? samplePresets : savedPresets
    const payload = {
      records: exportList,
      myTeamDefaults: exportDefaults,
      presets: exportPresets,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `戦術対抗戦編成記録_${formatLocalDateStamp()}.json`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setBackupOpen(false)
    notify(`${exportList.length}件（プリセット${exportPresets.length}件）をJSONで書き出しました。`, 'ok')
  }

  async function handleImportFile(file) {
    let parsed
    try {
      parsed = JSON.parse(await file.text())
    } catch (err) {
      return notify(`JSONの読み込みに失敗しました: ${err.message}`, 'error')
    }
    try {
      const beforeSnapshot = { records: savedRecords, myTeams: savedMyTeams }
      const merged = mergeImportedData(savedRecords, parsed, isSpecialRole)
      saveRecords(merged.records)
      let nextTeams = savedMyTeams
      if (merged.myTeamDefaults) {
        nextTeams = {
          defense: merged.myTeamDefaults.defense || savedMyTeams.defense,
          attack: merged.myTeamDefaults.attack || savedMyTeams.attack,
        }
        saveMyTeamDefaults(nextTeams)
      }
      let nextPresets = savedPresets
      let presetAdded = 0
      if (Array.isArray(parsed?.presets)) {
        const mergedPresets = mergeImportedPresets(savedPresets, parsed.presets, isSpecialRole)
        savePresets(mergedPresets.presets)
        nextPresets = mergedPresets.presets
        presetAdded = mergedPresets.addedCount
      }
      setSavedRecords(merged.records)
      setSavedMyTeams(nextTeams)
      setSavedPresets(nextPresets)
      if (!isSample) {
        recordUndoSnapshot(beforeSnapshot)
      } else {
        setHistoryState(pushHistory(createHistoryState(), beforeSnapshot))
      }
      setDataSource('saved')
      setEditingId(null)
      mySlotsDirtyRef.current = false
      setFilters(INITIAL_FILTERS)
      setHistoryPage(1)
      setMySlots(nextTeams[modeConfig.myTeamKey] || emptySlots())
      clearOpponentFields()
      setBackupOpen(false)
      const presetNote = presetAdded > 0 ? `・プリセット${presetAdded}件` : ''
      notify(
        merged.skippedCount > 0
          ? `${merged.addedCount}件${presetNote}を読み込みました（重複・不正 ${merged.skippedCount}件を除外）。`
          : `${merged.addedCount}件${presetNote}を読み込みました。`,
        'ok',
      )
    } catch (err) {
      notify(err.message || 'インポートに失敗しました。', 'error')
    }
  }

  function executeDeleteAll() {
    const beforeSnapshot = { records: savedRecords, myTeams: savedMyTeams }
    try {
      clearAllStorage()
    } catch (err) {
      setConfirmState(null)
      return notify(`削除に失敗しました: ${err.message}`, 'error')
    }
    setSavedRecords([])
    const blank = { defense: emptySlots(), attack: emptySlots() }
    setSavedMyTeams(blank)
    recordUndoSnapshot(beforeSnapshot)
    setEditingId(null)
    mySlotsDirtyRef.current = false
    setMySlots(emptySlots())
    clearOpponentFields()
    setFilters(INITIAL_FILTERS)
    setHistoryPage(1)
    setBackupOpen(false)
    setConfirmState(null)
    notify('すべての保存データを削除しました。', 'info')
    showToast('全削除しました（この画面のままなら ↩ で復元できます）', 'info')
  }

  function handleDeleteAll() {
    if (isSample) return
    if (!savedRecords.length && !hasAnyCharacter(savedMyTeams.defense) && !hasAnyCharacter(savedMyTeams.attack)) {
      setBackupOpen(false)
      return notify('削除する保存データがありません。', 'info')
    }
    setBackupOpen(false)
    setConfirmState({
      title: 'すべての保存データを削除（1/2）',
      message: `保存済みの${savedRecords.length}件の記録と、自分の編成をすべて削除します（編成プリセットは残ります）。\n先にエクスポートでバックアップを取ることをおすすめします。`,
      confirmLabel: '続行する',
      danger: true,
      onConfirm: () => {
        setConfirmState({
          title: '最終確認（2/2）',
          message: '本当にすべての保存データを削除しますか？（再読み込み前であれば「元に戻す」で復元できます）',
          confirmLabel: 'すべて削除する',
          danger: true,
          onConfirm: executeDeleteAll,
        })
      },
    })
  }

  const jumpToSection = useCallback((id) => {
    setActiveSection(id)
    if (id === 'sec-entry') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  // スクロール位置に応じて現在表示中のセクションをハイライト
  useEffect(() => {
    let rafId = 0
    const updateActive = () => {
      rafId = 0
      const headerEl = headerRef.current
      const offset = (headerEl ? headerEl.getBoundingClientRect().height : 104) + 28
      let current = SECTIONS[0].id
      for (const sec of SECTIONS) {
        const el = document.getElementById(sec.id)
        if (el && el.getBoundingClientRect().top <= offset) {
          current = sec.id
        }
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
        current = SECTIONS[SECTIONS.length - 1].id
      }
      setActiveSection(current)
    }
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateActive)
    }
    updateActive()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <div className="appShell">
      <header className="appHeader" ref={headerRef}>
        <div className="appHeader__inner">
          <div className="brandGroup">
            <span className="brandMark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2 21 5v6q0 7-9 11-9-4-9-11V5Z" />
                <path d="m8 12 3 3 5-6" />
              </svg>
            </span>
            <h1 className="brandTitle">戦術対抗戦 編成記録ツール</h1>
            <span className="brandTag">Kivotact</span>
            <button
              type="button"
              className="iconBtn iconBtn--square helpBtn"
              title="使い方チュートリアル"
              aria-label="使い方チュートリアル"
              onClick={openTutorial}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" />
                <path d="M9.4 9.4a2.6 2.6 0 1 1 3.9 2.25c-.8.46-1.3 1-1.3 1.95" />
                <path d="M12 17v.01" />
              </svg>
            </button>
          </div>

          <div className="headerControls">
            <div className="segGroup" role="group" aria-label="記録モード切替" data-tour="mode-switch">
              {Object.values(MODE_CONFIG).map((cfg) => (
                <button
                  key={cfg.id}
                  type="button"
                  className={`segBtn${effectiveMode === cfg.id ? ' is-active' : ''}`}
                  aria-pressed={effectiveMode === cfg.id}
                  onClick={() => handleModeChange(cfg.id)}
                >
                  {cfg.shortLabel}
                </button>
              ))}
            </div>

            <div className="headerActions" data-tour="header-tools">
              <button
                type="button"
                className="iconBtn iconBtn--square"
                disabled={!canUndo}
                onClick={handleUndo}
                title="元に戻す（Ctrl+Z / ⌘+Z）"
                aria-label="元に戻す"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 7v6h6" />
                  <path d="M3 13C5.5 6.5 13 4 19 8.5" />
                </svg>
              </button>
              <button
                type="button"
                className="iconBtn iconBtn--square"
                disabled={!canRedo}
                onClick={handleRedo}
                title="やり直す（Ctrl+Y / ⌘+Shift+Z）"
                aria-label="やり直す"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 7v6h-6" />
                  <path d="M21 13C18.5 6.5 11 4 5 8.5" />
                </svg>
              </button>
              {import.meta.env.DEV && !isSample && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm desktopOnly"
                  onClick={() => handleDataSourceChange('sample')}
                >
                  サンプル表示
                </button>
              )}
              {(originKind === 'production' || originKind === 'legacy') && (
                <a
                  href={originKind === 'production' ? MOVE_MANAGE_PATH : `${LEGACY_ORIGIN}/?kivoMove=offer`}
                  className="iconBtn iconBtn--accent"
                  aria-label="旧URLからのデータ引き継ぎ"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M8 7h12m0 0-4-4m4 4-4 4" />
                    <path d="M16 17H4m0 0 4 4m-4-4 4-4" />
                  </svg>
                  <span className="desktopOnly">データ引き継ぎ</span>
                  <span className="mobileOnly">引継</span>
                </a>
              )}
              <button
                type="button"
                className="iconBtn"
                onClick={() => setBackupOpen(true)}
                aria-label="データのバックアップ"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M12 15V3" />
                </svg>
                <span className="desktopOnly">バックアップ</span>
                <span className="mobileOnly">保存</span>
              </button>
            </div>
          </div>
        </div>

        <nav className="jumpBar" aria-label="項目ショートカット" data-tour="jump-bar">
          <div className="jumpBar__inner">
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className={`jumpBtn${activeSection === sec.id ? ' is-active' : ''}`}
                aria-current={activeSection === sec.id ? 'true' : undefined}
                onClick={() => jumpToSection(sec.id)}
              >
                {sec.label}
                {sec.id === 'sec-history' && (
                  <span className="jumpBtn__count">{filteredRecords.length}</span>
                )}
              </button>
            ))}
            {hasAnyFilter && (
              <span className="jumpFilterBadge">
                絞込中 {filteredRecords.length}/{modeRecords.length}件
                <button
                  type="button"
                  onClick={() => handleFilterChange({ result: 'all', opponent: '', opponentExact: '', character: '' })}
                  aria-label="絞り込みをすべて解除"
                >
                  解除
                </button>
              </span>
            )}
          </div>
        </nav>
      </header>

      <main className="appMain">
        {showMoveBanner && (
          <MigrationBanner
            originKind={originKind}
            hasBackup={hasBackup}
            savedCount={savedRecords.length}
            onOpenModal={() => setBackupOpen(true)}
            onDismiss={() => {
              dismissMoveBanner()
              setBannerDismissed(true)
            }}
          />
        )}

        {charLoadError && (
          <div className="sampleBanner" role="alert" style={{ borderColor: 'var(--danger-border)', background: 'var(--danger-bg)', color: 'var(--danger)' }}>
            <span>生徒一覧を取得できませんでした（{charLoadError}）。保存済みの生徒名や手入力で利用を継続できます。</span>
          </div>
        )}

        {isSample && (
          <div className="sampleBanner">
            <span className="sampleBanner__text">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 16v-4M12 8h.01" />
              </svg>
              比較確認用のサンプルデータ（計{sampleRecords.length}件）を表示しています。保存データには影響しません。
            </span>
            <button
              type="button"
              className="sampleBanner__btn"
              onClick={() => handleDataSourceChange('saved')}
            >
              自分の保存データを見る
            </button>
          </div>
        )}

        <EntryForm
          modeConfig={effectiveModeConfig}
          opponentName={effectiveOpponentName}
          onOpponentNameChange={setOpponentName}
          opponentSuggestions={opponentSuggestions}
          defenseResult={effectiveDefenseResult}
          onDefenseResultChange={setDefenseResult}
          oppSlots={effectiveOppSlots}
          mySlots={effectiveMySlots}
          notes={effectiveNotes}
          onNotesChange={setNotes}
          editingId={effectiveEditingId}
          statusMsg={statusMsg}
          statusType={statusType}
          getCharInfo={getCharInfo}
          presetCount={effectivePresets.length}
          onOpenPresets={() => setPresetOpen(true)}
          onOpenPicker={(side, index) => setPickerState({ side, index })}
          onClearSlot={handleClearSlot}
          onSave={handleSave}
          onClear={() => (editingId ? handleCancelEdit() : clearOpponentFields())}
          isSample={effectiveIsSample}
        />

        <AnalyticsView
          key={`${effectiveMode}-${tutorialOpen ? 'tutorial' : dataSource}`}
          modeConfig={effectiveModeConfig}
          records={filteredRecords}
          totalInMode={modeRecords.length}
          allOpponents={allOpponentLabels}
          filters={effectiveFilters}
          onFilterChange={handleFilterChange}
          getCharInfo={getCharInfo}
          onJumpToHistory={() => jumpToSection('sec-history')}
        />

        <HistorySection
          modeConfig={effectiveModeConfig}
          records={filteredRecords}
          totalInMode={modeRecords.length}
          filters={effectiveFilters}
          onFilterChange={handleFilterChange}
          page={effectiveHistoryPage}
          onPageChange={(nextPage) => {
            setHistoryPage(nextPage)
            jumpToSection('sec-history')
          }}
          editingId={effectiveEditingId}
          getCharInfo={getCharInfo}
          onCycleResult={handleCycleResult}
          onDuplicate={handleDuplicateRecord}
          onEdit={handleEditRecord}
          onDelete={handleDeleteRecord}
          onUpdateNote={handleUpdateNote}
        />
      </main>

      <footer className="appFooter">
        <span>保存先：ブラウザ内（localStorage）・サーバー送信なし</span>
        <div className="footerLinks">
          <button
            type="button"
            className="footerLinkBtn"
            onClick={() => setAboutOpen(true)}
          >
            このツールについて
          </button>
          <a
            href={
              originKind === 'production'
                ? MOVE_MANAGE_PATH
                : originKind === 'legacy'
                  ? `${LEGACY_ORIGIN}/?kivoMove=offer`
                  : `${CURRENT_ORIGIN}${MOVE_MANAGE_PATH}`
            }
            target={originKind === 'production' || originKind === 'legacy' ? undefined : '_blank'}
            rel={originKind === 'production' || originKind === 'legacy' ? undefined : 'noopener noreferrer'}
          >
            旧URLからのデータ引き継ぎ
          </a>
          <a href="https://ba-timeline.kivotact.com/" target="_blank" rel="noopener noreferrer">
            ブルアカTLメーカー ↗
          </a>
          <a href="https://kivotact.com/" target="_blank" rel="noopener noreferrer">
            Kivotact ツール一覧 ↗
          </a>
        </div>
      </footer>

      <button
        type="button"
        className="backToTopBtn"
        title="上に戻る"
        aria-label="上に戻る"
        onClick={() => jumpToSection('sec-entry')}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>

      {toast && (
        <div
          className={`appToast${toast.type === 'error' ? ' is-error' : toast.type === 'ok' ? ' is-ok' : ''}`}
          role="status"
          aria-live="polite"
        >
          {toast.text}
        </div>
      )}

      {presetOpen && (
        <PresetManagerModal
          modeKey={modeConfig.myTeamKey}
          presets={activePresets}
          currentMySlots={mySlots}
          currentOppSlots={oppSlots}
          getCharInfo={getCharInfo}
          isTopModal={!pickerState && !confirmState}
          onCreatePreset={handleCreatePreset}
          onUpdatePreset={handleUpdatePreset}
          onDuplicatePreset={handleDuplicatePreset}
          onDeletePreset={handleDeletePreset}
          onApplyToMy={handleApplyPresetToMy}
          onApplyToOpp={handleApplyPresetToOpp}
          onEditPresetSlots={(presetId) => setPickerState({ side: 'preset', presetId, index: 0 })}
          onClose={closePresetModal}
        />
      )}

      {pickerState && (() => {
        const editingPreset =
          pickerState.side === 'preset'
            ? activePresets.find((p) => p.id === pickerState.presetId)
            : null
        const pickerSlots =
          pickerState.side === 'opp'
            ? oppSlots
            : pickerState.side === 'preset'
              ? editingPreset?.slots || emptySlots()
              : mySlots
        const pickerLabels =
          pickerState.side === 'opp'
            ? [...modeConfig.oppLabels, 'SP1', 'SP2']
            : pickerState.side === 'preset'
              ? editingPreset?.category === 'attack'
                ? ['A1', 'A2', 'A3', 'A4', 'SP1', 'SP2']
                : ['D1', 'D2', 'D3', 'D4', 'SP1', 'SP2']
              : [...modeConfig.myLabels, 'SP1', 'SP2']
        const pickerTitle =
          pickerState.side === 'opp'
            ? `相手の編成を選択（${modeConfig.title}）`
            : pickerState.side === 'preset'
              ? `プリセット編成を編集（${editingPreset?.name || '無題の編成'}）`
              : `自分の編成を選択（${modeConfig.myTitle}）`
        return (
          <PartySelectorModal
            title={pickerTitle}
            slots={pickerSlots}
            labels={pickerLabels}
            initialSlotIndex={pickerState.index}
            characters={pickerCharacters}
            charByNormName={charByNormName}
            getCharInfo={getCharInfo}
            overlayClassName={presetOpen ? 'modalOverlay--top' : ''}
            onChangeSlots={handlePickerSlotsChange}
            onClose={() => setPickerState(null)}
          />
        )
      })()}

      {backupOpen && (
        <BackupModal
          isSample={isSample}
          savedCount={savedRecords.length}
          presetCount={savedPresets.length}
          originKind={originKind}
          hasBackup={hasBackup}
          onExport={handleExport}
          onImportFile={handleImportFile}
          onDeleteAll={handleDeleteAll}
          onClose={() => setBackupOpen(false)}
        />
      )}

      {aboutOpen && <AboutModal onClose={closeAboutModal} />}

      {tutorialOpen && (
        <TutorialTour
          steps={TUTORIAL_STEPS}
          step={tutorialStep}
          onStepChange={setTutorialStep}
          onClose={closeTutorial}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger}
          overlayClassName="modalOverlay--top"
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  )
}

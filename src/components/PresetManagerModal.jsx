import { useEffect, useMemo, useRef, useState } from 'react'
import { matchesNameQuery } from '../lib/kana.js'
import { hasAnyCharacter } from '../lib/storage.js'
import CharCard from './CharCard.jsx'

function PresetNameField({ name, onCommit }) {
  const [draft, setDraft] = useState(name)
  const [prevName, setPrevName] = useState(name)

  if (name !== prevName) {
    setPrevName(name)
    setDraft(name)
  }

  function commit() {
    const cleaned = draft.trim() || '無題の編成'
    setDraft(cleaned)
    if (cleaned !== name) {
      onCommit(cleaned)
    }
  }

  return (
    <input
      type="text"
      className="presetNameInput"
      value={draft}
      aria-label="プリセット名"
      placeholder="プリセット名"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        } else if (e.key === 'Escape') {
          setDraft(name)
          e.currentTarget.blur()
        }
      }}
    />
  )
}

export default function PresetManagerModal({
  modeKey,
  presets,
  currentMySlots,
  currentOppSlots,
  getCharInfo,
  isTopModal,
  onCreatePreset,
  onUpdatePreset,
  onDuplicatePreset,
  onDeletePreset,
  onApplyToMy,
  onApplyToOpp,
  onEditPresetSlots,
  onClose,
}) {
  const [categoryTab, setCategoryTab] = useState(() => (modeKey === 'attack' ? 'attack' : 'defense'))
  const [query, setQuery] = useState('')
  const isTopRef = useRef(isTopModal)

  useEffect(() => {
    isTopRef.current = isTopModal
  }, [isTopModal])

  useEffect(() => {
    const prevFocus = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus()
      }
    }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && isTopRef.current) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const filteredPresets = useMemo(() => {
    return (presets || []).filter((preset) => {
      if (categoryTab !== 'all' && preset.category !== categoryTab) return false
      if (!query.trim()) return true
      if (matchesNameQuery(preset.name, query)) return true
      return (preset.slots || []).some((name) => name && matchesNameQuery(name, query))
    })
  }, [presets, categoryTab, query])

  const canSaveMy = hasAnyCharacter(currentMySlots)
  const canSaveOpp = hasAnyCharacter(currentOppSlots)
  const defaultCategory = categoryTab === 'attack' ? 'attack' : categoryTab === 'defense' ? 'defense' : modeKey
  const defaultCatLabel = defaultCategory === 'attack' ? '攻撃' : '防衛'

  return (
    <div className="modalOverlay" onClick={onClose}>
      <div
        className="modalDialog presetModalDialog"
        role="dialog"
        aria-modal="true"
        aria-label="編成プリセット"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modalHead">
          <h3>編成プリセット</h3>
          <button type="button" className="modalClose" onClick={onClose} aria-label="閉じる">×</button>
        </div>

        <div className="presetTopActions">
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={!canSaveMy}
            onClick={() => onCreatePreset({
              name: `${defaultCatLabel}プリセット`,
              category: defaultCategory,
              slots: currentMySlots,
            })}
          >
            現在の自分の編成を登録
          </button>
          <button
            type="button"
            className="btn btn--sm"
            disabled={!canSaveOpp}
            onClick={() => onCreatePreset({
              name: `${defaultCatLabel}相手編成メモ`,
              category: defaultCategory,
              slots: currentOppSlots,
            })}
          >
            現在の相手編成を登録
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => onCreatePreset({
              name: '新しい編成',
              category: defaultCategory,
              slots: ['', '', '', '', '', ''],
              editImmediately: true,
            })}
          >
            空の編成を新規作成
          </button>
        </div>

        <div className="presetFilters">
          <div className="segGroup" role="tablist" aria-label="プリセット分類">
            {[
              ['all', 'すべて'],
              ['defense', '防衛用'],
              ['attack', '攻撃用'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={categoryTab === k}
                className={`segBtn${categoryTab === k ? ' is-active' : ''}`}
                onClick={() => setCategoryTab(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="fieldInput presetSearchInput"
            placeholder="プリセット名・生徒名で検索"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="modalListScroll presetListScroll">
          {!filteredPresets.length ? (
            <div className="emptyState">
              {presets.length === 0
                ? '登録済みのプリセットはありません。上のボタンから現在の編成を登録できます。'
                : '条件に一致するプリセットがありません。'}
            </div>
          ) : (
            <div className="presetList">
              {filteredPresets.map((preset) => {
                const slots = preset.slots || ['', '', '', '', '', '']
                const nextCategory = preset.category === 'attack' ? 'defense' : 'attack'
                return (
                  <article key={preset.id} className="presetCard">
                    <div className="presetCard__head">
                      <PresetNameField
                        name={preset.name}
                        onCommit={(nextName) => onUpdatePreset(preset.id, { name: nextName })}
                      />
                      <button
                        type="button"
                        className={`presetCatBtn${preset.category === 'attack' ? ' is-attack' : ' is-defense'}`}
                        title="クリックで分類を切り替え"
                        onClick={() => onUpdatePreset(preset.id, { category: nextCategory })}
                      >
                        {preset.category === 'attack' ? '攻撃用' : '防衛用'}
                      </button>
                    </div>

                    <div className="presetCard__slots">
                      <div className="presetSlotGroup">
                        <span className="presetSlotGroup__label is-st">ST</span>
                        <div className="presetSlotGroup__cards">
                          {[0, 1, 2, 3].map((idx) => (
                            <CharCard
                              key={idx}
                              name={slots[idx]}
                              charInfo={slots[idx] ? getCharInfo(slots[idx]) : null}
                              roleHint="striker"
                              size="sm"
                            />
                          ))}
                        </div>
                      </div>
                      <div className="presetSlotGroup">
                        <span className="presetSlotGroup__label is-sp">SP</span>
                        <div className="presetSlotGroup__cards">
                          {[4, 5].map((idx) => (
                            <CharCard
                              key={idx}
                              name={slots[idx]}
                              charInfo={slots[idx] ? getCharInfo(slots[idx]) : null}
                              roleHint="special"
                              size="sm"
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="presetCard__actions">
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => onApplyToMy(preset)}
                      >
                        自分の編成へ反映
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm"
                        onClick={() => onApplyToOpp(preset)}
                      >
                        相手側へ反映
                      </button>
                      <button
                        type="button"
                        className="rowOpBtn"
                        onClick={() => onEditPresetSlots(preset.id)}
                      >
                        編成を編集
                      </button>
                      <button
                        type="button"
                        className="rowOpBtn"
                        onClick={() => onDuplicatePreset(preset.id)}
                      >
                        複製
                      </button>
                      <button
                        type="button"
                        className="rowOpBtn rowOpBtn--danger"
                        onClick={() => onDeletePreset(preset.id)}
                      >
                        削除
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

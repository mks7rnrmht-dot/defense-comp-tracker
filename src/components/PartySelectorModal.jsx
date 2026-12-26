import { useEffect, useMemo, useRef, useState } from 'react'
import { ATTRIBUTE_LABELS, ATTRIBUTE_TEXT_COLORS } from '../lib/attributes.js'
import { canonicalCharKey } from '../lib/charLookup.js'
import { matchesNameQuery, normalizeName, splitActorName } from '../lib/kana.js'
import CharCard from './CharCard.jsx'

export default function PartySelectorModal({
  title,
  slots,
  labels,
  initialSlotIndex,
  characters,
  charByNormName,
  getCharInfo,
  overlayClassName = '',
  onChangeSlots,
  onClose,
}) {
  const [selectedIndex, setSelectedIndex] = useState(initialSlotIndex ?? 0)
  const [query, setQuery] = useState('')
  const [roleTab, setRoleTab] = useState(() => (initialSlotIndex >= 4 ? 'special' : 'striker'))
  const [highlightIndex, setHighlightIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    const prevFocus = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    inputRef.current?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus()
      }
    }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const inParty = useMemo(
    () => new Set(slots.filter(Boolean).map((n) => canonicalCharKey(n, charByNormName))),
    [slots, charByNormName],
  )

  const filteredOptions = useMemo(() => {
    const matched = characters.filter((c) => {
      if (roleTab === 'striker' && c.role === 'special') return false
      if (roleTab === 'special' && c.role !== 'special') return false
      return matchesNameQuery(c.name, query)
    })

    const trimmed = query.trim()
    const customNorm = normalizeName(trimmed)
    const hasExact = customNorm
      ? matched.some((c) => c.normName === customNorm)
      : true

    const options = matched.map((c) => ({ ...c, isCustom: false }))
    if (customNorm && !hasExact) {
      // 未登録の新生徒や通信失敗時の手入力フォールバック
      options.push({
        id: `custom-${customNorm}`,
        normName: customNorm,
        name: customNorm,
        role: roleTab === 'special' ? 'special' : roleTab === 'striker' ? 'striker' : '',
        attribute: 'Normal',
        image: null,
        portraitUrl: null,
        isCustom: true,
      })
    }
    return options
  }, [characters, roleTab, query])

  // ハイライト位置を一覧の範囲内に収める
  const safeHighlightIndex = filteredOptions.length
    ? Math.min(highlightIndex, filteredOptions.length - 1)
    : -1

  // ハイライト変更時に一覧内へスクロール追従
  useEffect(() => {
    if (safeHighlightIndex < 0 || !listRef.current) return
    const el = listRef.current.querySelector(`[data-option-idx="${safeHighlightIndex}"]`)
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' })
    }
  }, [safeHighlightIndex])

  function handleSlotSelect(idx) {
    setSelectedIndex(idx)
    setRoleTab(idx >= 4 ? 'special' : 'striker')
    setHighlightIndex(0)
    inputRef.current?.focus()
  }

  function handlePick(name) {
    const hadEmptyBefore = slots.some((x) => !x)
    const next = [...slots]
    if (!name) {
      next[selectedIndex] = ''
      onChangeSlots(next)
      setQuery('')
      setHighlightIndex(0)
      inputRef.current?.focus()
      return
    }

    // すでに別の枠に入っている場合は入れ替える（エイリアス名も同一視して重複防止）
    const pickCanon = canonicalCharKey(name, charByNormName)
    const existingIdx = next.findIndex(
      (x, i) => x && i !== selectedIndex && canonicalCharKey(x, charByNormName) === pickCanon,
    )
    if (existingIdx >= 0) {
      next[existingIdx] = next[selectedIndex]
    }
    next[selectedIndex] = name
    onChangeSlots(next)

    // 連続入力しやすくするため検索文字列をクリアしフォーカスを戻す
    setQuery('')
    setHighlightIndex(0)

    const allFilledAfter = next.every(Boolean)
    if (hadEmptyBefore && allFilledAfter) {
      onClose()
      return
    }

    // 同じ役割側の次の空き枠へ自動で移動（6枠連続入力を快適にする）
    const isSp = selectedIndex >= 4
    const range = isSp ? [4, 5] : [0, 1, 2, 3]
    const nextEmpty = range.find((idx) => idx !== selectedIndex && !next[idx])
    if (nextEmpty !== undefined) {
      setSelectedIndex(nextEmpty)
      inputRef.current?.focus()
      return
    }
    const otherEmpty = [0, 1, 2, 3, 4, 5].find((idx) => !next[idx])
    if (otherEmpty !== undefined) {
      setSelectedIndex(otherEmpty)
      setRoleTab(otherEmpty >= 4 ? 'special' : 'striker')
    }
    inputRef.current?.focus()
  }

  function handleSearchKeyDown(e) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === 'ArrowDown') {
      if (!filteredOptions.length) return
      e.preventDefault()
      setHighlightIndex((prev) => Math.min(prev + 1, filteredOptions.length - 1))
    } else if (e.key === 'ArrowUp') {
      if (!filteredOptions.length) return
      e.preventDefault()
      setHighlightIndex((prev) => Math.max(prev - 1, 0))
    } else if (e.key === 'Enter') {
      if (!filteredOptions.length) return
      e.preventDefault()
      const idx = safeHighlightIndex >= 0 ? safeHighlightIndex : 0
      handlePick(filteredOptions[idx].normName)
    } else if (e.key === 'Tab') {
      if (!query.trim() || !filteredOptions.length) return
      e.preventDefault()
      const idx = safeHighlightIndex >= 0 ? safeHighlightIndex : 0
      handlePick(filteredOptions[idx].normName)
    }
  }

  function handleRemoveAll() {
    onChangeSlots(['', '', '', '', '', ''])
    setSelectedIndex(0)
    setRoleTab('striker')
    setQuery('')
    setHighlightIndex(0)
    inputRef.current?.focus()
  }

  const currentActor = slots[selectedIndex] || ''
  const groups = [
    { label: 'STRIKER', cls: 'role-striker', indices: [0, 1, 2, 3] },
    { label: 'SPECIAL', cls: 'role-special', indices: [4, 5] },
  ]

  return (
    <div className={`modalOverlay${overlayClassName ? ` ${overlayClassName}` : ''}`} onClick={onClose}>
      <div
        className="modalDialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modalHead">
          <h3>{title}</h3>
          <div className="modalHead__actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
              完了
            </button>
            <button type="button" className="modalClose" onClick={onClose} aria-label="閉じる">×</button>
          </div>
        </div>

        <div className="modalSlotsBar">
          <div className="modalSlotsRow">
            {groups.map((g) => (
              <div key={g.label} className={`slotGroup modalSlotGroup ${g.cls}`}>
                <div className="slotGroup__label">{g.label}</div>
                <div className="modalSlotGroup__list">
                  {g.indices.map((idx) => {
                    const name = slots[idx]
                    const { main } = splitActorName(name)
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={`modalSlotBtn${selectedIndex === idx ? ' is-selected' : ''}`}
                        onClick={() => handleSlotSelect(idx)}
                        aria-pressed={selectedIndex === idx}
                      >
                        <span className="modalSlotBtn__pos">{labels[idx]}</span>
                        <CharCard
                          name={name}
                          charInfo={name ? getCharInfo(name) : null}
                          roleHint={idx >= 4 ? 'special' : 'striker'}
                          size={48}
                          showCostume
                          className="modalSlotCard"
                        />
                        <span className="modalSlotBtn__name">{main || '空き'}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="modalTools">
          <input
            ref={inputRef}
            type="search"
            className="fieldInput"
            placeholder="生徒名で検索（↑↓＋Enter／Tabで確定）"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setHighlightIndex(0)
            }}
            onKeyDown={handleSearchKeyDown}
          />
          <div className="segGroup" role="tablist" aria-label="役割で絞り込み">
            {[
              ['all', 'すべて'],
              ['striker', 'STRIKER'],
              ['special', 'SPECIAL'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={roleTab === key}
                className={`segBtn${roleTab === key ? ' is-active' : ''}`}
                onClick={() => {
                  setRoleTab(key)
                  setHighlightIndex(0)
                  inputRef.current?.focus()
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--danger btn--sm" onClick={handleRemoveAll}>
            すべて外す
          </button>
        </div>

        <div className="modalHint">
          {labels[selectedIndex]}枠を選択中：
          {currentActor ? `「${currentActor}」と入れ替える生徒を選択` : '入れる生徒を選択'}
          （{filteredOptions.length}件・Enter / Tab で連続入力可）
        </div>

        <div className="modalListScroll" ref={listRef}>
          <div className="pickerGrid">
            <button type="button" className="pickerCard pickerCard--remove" onClick={() => handlePick('')}>
              この枠を外す
            </button>
            {filteredOptions.map((c, idx) => {
              const isIn = inParty.has(canonicalCharKey(c.normName, charByNormName))
              const isHighlighted = idx === safeHighlightIndex
              const attrColor = ATTRIBUTE_TEXT_COLORS[c.attribute] || ATTRIBUTE_TEXT_COLORS.Normal
              return (
                <button
                  key={c.id}
                  type="button"
                  data-option-idx={idx}
                  className={`pickerCard${isIn ? ' is-in' : ''}${isHighlighted ? ' is-highlighted' : ''}${c.isCustom ? ' pickerCard--custom' : ''}`}
                  onMouseEnter={() => setHighlightIndex(idx)}
                  onClick={() => handlePick(c.normName)}
                  title={c.isCustom ? `「${c.normName}」をそのまま入力` : c.normName}
                >
                  <CharCard
                    name={c.normName}
                    charInfo={c}
                    size={42}
                  />
                  <span className="pickerCard__info">
                    <span className="pickerCard__name">{c.normName}</span>
                    <span className="pickerCard__meta">
                      {c.isCustom ? (
                        <span>手入力で追加</span>
                      ) : (
                        <>
                          <span>{c.role === 'special' ? 'SPECIAL' : c.role === 'striker' ? 'STRIKER' : '生徒'}</span>
                          {c.attribute && c.attribute !== 'Normal' && (
                            <span style={{ color: attrColor }}>{ATTRIBUTE_LABELS[c.attribute] || c.attribute}</span>
                          )}
                        </>
                      )}
                      {isIn && <span className="pickerCard__inBadge">編成中</span>}
                    </span>
                  </span>
                </button>
              )
            })}
            {filteredOptions.length === 0 && (
              <div className="emptyState" style={{ gridColumn: '1 / -1' }}>
                一致する生徒が見つかりませんでした。検索欄に名前を入力すると手入力で追加できます。
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

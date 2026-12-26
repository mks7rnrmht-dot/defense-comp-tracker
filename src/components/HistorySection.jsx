import { useState } from 'react'
import { buildPageNumbers, HISTORY_PAGE_SIZE, paginateItems } from '../lib/pagination.js'
import { hasAnyCharacter } from '../lib/storage.js'
import CharCard from './CharCard.jsx'

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  try {
    return d.toLocaleString('ja-JP', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}

function TeamLine({ label, slots, getCharInfo, compact = false }) {
  if (!hasAnyCharacter(slots)) {
    return (
      <div className="teamLine">
        <span className="teamLine__tag">{label}</span>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>（未入力）</span>
      </div>
    )
  }
  return (
    <div className={`teamLine${compact ? ' teamLine--compact' : ''}`}>
      <span className="teamLine__tag">{label}</span>
      <div className="teamLine__cards">
        {slots.map((name, idx) => (
          <CharCard
            key={`${label}-${idx}`}
            name={name}
            charInfo={name ? getCharInfo(name) : null}
            roleHint={idx >= 4 ? 'special' : 'striker'}
            size={compact ? 30 : 'sm'}
            title={name || `${idx >= 4 ? `SP${idx - 3}` : `ST${idx + 1}`}（空き）`}
          />
        ))}
      </div>
    </div>
  )
}

function ResultPill({ result, onClick }) {
  const variant = result === 'Win' ? 'Win' : result === 'Lose' ? 'Lose' : 'none'
  const currentLabel = result === 'Win' ? 'Win' : result === 'Lose' ? 'Lose' : '未記録'
  const nextLabel = result === 'Win' ? 'Lose' : result === 'Lose' ? '未記録' : 'Win'

  if (!onClick) {
    return <span className={`resultPill resultPill--${variant}`}>{currentLabel}</span>
  }

  return (
    <button
      type="button"
      className={`resultPill resultPill--${variant} resultPill--btn`}
      onClick={onClick}
      title={`クリックで勝敗を切替（${currentLabel} → ${nextLabel}）`}
      aria-label={`クリックで勝敗を切替（現在：${currentLabel}、次：${nextLabel}）`}
    >
      {currentLabel}
    </button>
  )
}

export default function HistorySection({
  modeConfig,
  records,
  totalInMode,
  filters,
  onFilterChange,
  page = 1,
  onPageChange,
  editingId,
  getCharInfo,
  onCycleResult,
  onDuplicate,
  onEdit,
  onDelete,
  onUpdateNote,
}) {
  const [editingNoteId, setEditingNoteId] = useState(null)
  const [noteDraft, setNoteDraft] = useState('')

  const hasFilter =
    filters.result !== 'all' ||
    Boolean(filters.opponent.trim()) ||
    Boolean(filters.opponentExact) ||
    Boolean(filters.character)

  const displayRows = [...records].reverse()
  const paged = paginateItems(displayRows, page, HISTORY_PAGE_SIZE)
  const pageNumbers = paged.totalPages > 1 ? buildPageNumbers(paged.page, paged.totalPages) : []
  const countLabel = hasFilter
    ? `${totalInMode}件中 ${records.length}件`
    : `全${records.length}件`

  function beginNoteEdit(rec) {
    setEditingNoteId(rec.id)
    setNoteDraft(rec.notes || '')
  }

  function commitNoteEdit(rec) {
    const trimmed = noteDraft.trim()
    setEditingNoteId(null)
    if (trimmed !== (rec.notes || '')) {
      onUpdateNote(rec.id, trimmed)
    }
  }

  function handleNoteKeyDown(e, rec) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === 'Escape') {
      setEditingNoteId(null)
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      commitNoteEdit(rec)
    }
  }

  function pickOpponent(rec) {
    onFilterChange({
      opponent: rec.opponent.name || '',
      opponentExact: rec.opponent.name || '(名前なし)',
    })
  }

  return (
    <section className="panelCard jumpTarget" id="sec-history" data-tour="history-section">
      <div className="panelHead">
        <div className="panelHead__title">
          <h2>保存済み履歴（{modeConfig.title}）</h2>
          <span className="panelCount">
            {paged.totalPages > 1
              ? `${countLabel}（${paged.startIndex}〜${paged.endIndex}件目）`
              : countLabel}
          </span>
        </div>

        <div className="historyTools">
          <div className="segGroup" role="group" aria-label="勝敗で絞り込み">
            {[
              ['all', 'すべて'],
              ['Win', 'Win'],
              ['Lose', 'Lose'],
              ['none', '未記録'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`segBtn${filters.result === k ? ' is-active' : ''}`}
                onClick={() => onFilterChange({ result: k })}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="searchInputWrap">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              className="fieldInput"
              placeholder="相手の名前で検索"
              value={filters.opponent}
              onChange={(e) => onFilterChange({ opponent: e.target.value, opponentExact: '' })}
            />
          </div>

          {hasFilter && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => onFilterChange({ result: 'all', opponent: '', opponentExact: '', character: '' })}
            >
              絞り込み解除
            </button>
          )}
        </div>
      </div>

      {(filters.opponentExact || filters.character) && (
        <div className="activeChips">
          {filters.opponentExact && (
            <span className="activeChip">
              相手（完全一致）：{filters.opponentExact}
              <button
                type="button"
                aria-label="相手の絞り込みを解除"
                onClick={() => onFilterChange({ opponentExact: '', opponent: '' })}
              >
                ×
              </button>
            </span>
          )}
          {filters.character && (
            <span className="activeChip">
              {filters.characterSide === 'my' ? '自分' : '相手'}：{filters.character}
              <button
                type="button"
                aria-label="生徒の絞り込みを解除"
                onClick={() => onFilterChange({ character: '' })}
              >
                ×
              </button>
            </span>
          )}
        </div>
      )}

      {displayRows.length === 0 ? (
        <div className="emptyState">
          {hasFilter ? '条件に一致する記録がありません。' : 'まだ記録がありません。上のフォームから保存するとここに並びます。'}
        </div>
      ) : (
        <>
          <div className="tableWrap historyTableWrap">
            <table className="dataTable historyTable">
              <thead>
                <tr>
                  <th style={{ width: '92px' }}>日時</th>
                  <th style={{ width: '116px' }}>相手</th>
                  <th style={{ width: '84px' }}>結果</th>
                  <th style={{ width: '310px' }}>自分の編成 / 相手の編成</th>
                  <th>備考（ダブルクリックで編集）</th>
                  <th style={{ width: '164px' }} />
                </tr>
              </thead>
              <tbody>
                {paged.items.map((rec) => {
                  const isEditingRow = rec.id === editingId
                  const isNoteOpen = editingNoteId === rec.id
                  return (
                    <tr key={rec.id} className={isEditingRow ? 'is-editing' : undefined}>
                      <td className="historyDate">{formatDate(rec.savedAt)}</td>
                      <td>
                        <button
                          type="button"
                          className="historyOppBtn"
                          title="この相手で絞り込む"
                          onClick={() => pickOpponent(rec)}
                        >
                          {rec.opponent.name || '（名前なし）'}
                        </button>
                      </td>
                      <td><ResultPill result={rec.defenseResult} onClick={() => onCycleResult(rec.id)} /></td>
                      <td>
                        <TeamLine label="自分" slots={rec.myCharacters} getCharInfo={getCharInfo} />
                        <TeamLine label="相手" slots={rec.characters} getCharInfo={getCharInfo} />
                      </td>
                      <td className="noteCell" onDoubleClick={() => beginNoteEdit(rec)}>
                        {isNoteOpen ? (
                          <textarea
                            className="fieldTextarea"
                            autoFocus
                            rows={2}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onBlur={() => commitNoteEdit(rec)}
                            onKeyDown={(e) => handleNoteKeyDown(e, rec)}
                          />
                        ) : (
                          <span className={`noteDisplay${rec.notes ? '' : ' is-empty'}`}>
                            {rec.notes || '備考を追加'}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="rowOps">
                          <button
                            type="button"
                            className="rowOpBtn"
                            title="相手の名前と編成を新規入力フォームに複製"
                            onClick={() => onDuplicate(rec.id)}
                          >
                            複製
                          </button>
                          <button type="button" className="rowOpBtn" onClick={() => onEdit(rec.id)}>編集</button>
                          <button type="button" className="rowOpBtn rowOpBtn--danger" onClick={() => onDelete(rec.id)}>削除</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="historyCards">
            {paged.items.map((rec) => {
              const isNoteOpen = editingNoteId === rec.id
              return (
                <article key={rec.id} className={`hCard${rec.id === editingId ? ' is-editing' : ''}`}>
                  <div className="hCard__top">
                    <ResultPill result={rec.defenseResult} onClick={() => onCycleResult(rec.id)} />
                    <button
                      type="button"
                      className="historyOppBtn hCard__oppBtn"
                      title="この相手で絞り込む"
                      onClick={() => pickOpponent(rec)}
                    >
                      {rec.opponent.name || '（名前なし）'}
                    </button>
                    <span className="hCard__date">{formatDate(rec.savedAt)}</span>
                  </div>
                  <TeamLine label="自分" slots={rec.myCharacters} getCharInfo={getCharInfo} compact />
                  <TeamLine label="相手" slots={rec.characters} getCharInfo={getCharInfo} compact />
                  {isNoteOpen ? (
                    <div className="hCard__noteEditor">
                      <textarea
                        className="fieldTextarea"
                        autoFocus
                        rows={2}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        onKeyDown={(e) => handleNoteKeyDown(e, rec)}
                        placeholder="備考を入力"
                      />
                      <div className="hCard__noteBtns">
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditingNoteId(null)}>
                          キャンセル
                        </button>
                        <button type="button" className="btn btn--primary btn--sm" onClick={() => commitNoteEdit(rec)}>
                          備考を保存
                        </button>
                      </div>
                    </div>
                  ) : rec.notes ? (
                    <button
                      type="button"
                      className="hCard__noteBtn"
                      onClick={() => beginNoteEdit(rec)}
                    >
                      {rec.notes}
                    </button>
                  ) : null}
                  <div className="hCard__actions">
                    {!isNoteOpen && !rec.notes && (
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => beginNoteEdit(rec)}>
                        備考を追加
                      </button>
                    )}
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => onDuplicate(rec.id)}>複製</button>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => onEdit(rec.id)}>編集</button>
                    <button type="button" className="btn btn--danger btn--sm" onClick={() => onDelete(rec.id)}>削除</button>
                  </div>
                </article>
              )
            })}
          </div>

          {paged.totalPages > 1 && onPageChange && (
            <nav className="pagination" aria-label="履歴のページ移動">
              <span className="pagination__info">
                {paged.startIndex}〜{paged.endIndex}件目を表示 / 全{paged.total}件
              </span>
              <div className="pagination__controls">
                <button
                  type="button"
                  className="pagination__btn"
                  disabled={paged.page <= 1}
                  onClick={() => onPageChange(paged.page - 1)}
                >
                  前へ
                </button>
                {pageNumbers.map((item, idx) =>
                  item === '...' ? (
                    <span key={`dots-${idx}`} className="pagination__dots" aria-hidden="true">…</span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      className={`pagination__btn${paged.page === item ? ' is-active' : ''}`}
                      aria-current={paged.page === item ? 'page' : undefined}
                      onClick={() => onPageChange(item)}
                    >
                      {item}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  className="pagination__btn"
                  disabled={paged.page >= paged.totalPages}
                  onClick={() => onPageChange(paged.page + 1)}
                >
                  次へ
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  )
}

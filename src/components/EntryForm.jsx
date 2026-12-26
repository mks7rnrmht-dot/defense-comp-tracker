import { splitActorName } from '../lib/kana.js'
import CharCard from './CharCard.jsx'

function TeamSlotsBox({
  title,
  hint,
  action,
  labels,
  slots,
  getCharInfo,
  onOpenSlot,
  onClearSlot,
}) {
  const groups = [
    { label: 'STRIKER', cls: 'role-striker', indices: [0, 1, 2, 3], expectSpecial: false },
    { label: 'SPECIAL', cls: 'role-special', indices: [4, 5], expectSpecial: true },
  ]

  return (
    <div className="teamBox">
      <div className="teamBox__head">
        <div className="teamBox__headInfo">
          <span className="teamBox__title">{title}</span>
          {hint && <span className="teamBox__hint">{hint}</span>}
        </div>
        {action}
      </div>
      <div className="teamSlotsRow">
        {groups.map((g) => (
          <div key={g.label} className={`slotGroup ${g.cls}`}>
            <div className="slotGroup__label">{g.label}</div>
            <div className="slotGroup__list">
              {g.indices.map((idx) => {
                const name = slots[idx]
                const info = name ? getCharInfo(name) : null
                const { main } = splitActorName(name)
                const mismatch = Boolean(
                  name && info?.role && ((info.role === 'special') !== g.expectSpecial),
                )
                return (
                  <div key={idx} className="slotCell">
                    <span className="slotCell__pos">{labels[idx]}</span>
                    <CharCard
                      name={name}
                      charInfo={info}
                      roleHint={g.expectSpecial ? 'special' : 'striker'}
                      size="lg"
                      showCostume
                      className="slotCardResponsive"
                      onClick={() => onOpenSlot(idx)}
                      ariaLabel={`${labels[idx]}枠：${name || '空き'}（クリックで選択）`}
                    />
                    {name && (
                      <button
                        type="button"
                        className="slotCell__clear"
                        onClick={() => onClearSlot(idx)}
                        aria-label={`${labels[idx]}枠を外す`}
                        title="この枠を外す"
                      >
                        ×
                      </button>
                    )}
                    <span className={`slotCell__name${name ? '' : ' is-empty'}`}>
                      {main || '空き'}
                    </span>
                    {mismatch && (
                      <span className="slotCell__warn">
                        {g.expectSpecial ? 'STの生徒' : 'SPの生徒'}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function EntryForm({
  modeConfig,
  opponentName,
  onOpponentNameChange,
  opponentSuggestions,
  defenseResult,
  onDefenseResultChange,
  oppSlots,
  mySlots,
  notes,
  onNotesChange,
  editingId,
  statusMsg,
  statusType,
  getCharInfo,
  presetCount = 0,
  onOpenPresets,
  onOpenPicker,
  onClearSlot,
  onSave,
  onClear,
  isSample,
}) {
  const oppLabels = [...modeConfig.oppLabels, 'SP1', 'SP2']
  const myLabels = [...modeConfig.myLabels, 'SP1', 'SP2']

  function handleShortcutKeyDown(e) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      onSave()
    }
  }

  const shortcutHint = editingId
    ? '変更を保存（Ctrl+Enter / ⌘+Enter）'
    : 'この編成を保存（Ctrl+Enter / ⌘+Enter）'

  return (
    <section className="panelCard jumpTarget" id="sec-entry">
      <div className="panelHead">
        <div className="panelHead__lead">
          <div className="panelHead__title">
            <h2>{modeConfig.title}を入力</h2>
            {editingId && <span className="editingBadge">保存済みの記録を編集中</span>}
          </div>
          {modeConfig.modeHint && (
            <p className="panelSub">{modeConfig.modeHint}</p>
          )}
        </div>
        {isSample && (
          <span className="panelCount">サンプル表示中（編集・保存はこの画面内だけで試せます）</span>
        )}
      </div>

      <div className="entryTopRow">
        <div className="fieldBlock">
          <label htmlFor="opp-name-input" className="fieldLabel">相手の名前</label>
          <input
            id="opp-name-input"
            type="text"
            className="fieldInput"
            list="opp-name-list"
            placeholder="相手の先生名を入力"
            value={opponentName}
            onChange={(e) => onOpponentNameChange(e.target.value)}
            onKeyDown={handleShortcutKeyDown}
          />
          <datalist id="opp-name-list">
            {opponentSuggestions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>

        <div className="fieldBlock">
          <span className="fieldLabel">{modeConfig.resultLabel}</span>
          <div className="resultSeg" role="group" aria-label={modeConfig.resultLabel}>
            <button
              type="button"
              className={`resultSeg__btn${defenseResult === '' ? ' is-none' : ''}`}
              aria-pressed={defenseResult === ''}
              onClick={() => onDefenseResultChange('')}
            >
              未記録
            </button>
            <button
              type="button"
              className={`resultSeg__btn${defenseResult === 'Win' ? ' is-win' : ''}`}
              aria-pressed={defenseResult === 'Win'}
              onClick={() => onDefenseResultChange('Win')}
            >
              Win
            </button>
            <button
              type="button"
              className={`resultSeg__btn${defenseResult === 'Lose' ? ' is-lose' : ''}`}
              aria-pressed={defenseResult === 'Lose'}
              onClick={() => onDefenseResultChange('Lose')}
            >
              Lose
            </button>
          </div>
        </div>
      </div>

      <div className="entryTeamsGrid" data-tour="entry-teams">
        <TeamSlotsBox
          title={`相手の編成（${modeConfig.title}）`}
          hint="枠をクリックして生徒を選択"
          labels={oppLabels}
          slots={oppSlots}
          getCharInfo={getCharInfo}
          onOpenSlot={(idx) => onOpenPicker('opp', idx)}
          onClearSlot={(idx) => onClearSlot('opp', idx)}
        />
        <TeamSlotsBox
          title={modeConfig.myTitle}
          hint={editingId ? '編集中は既定値を上書きしません' : '入力すると次回へ自動引き継ぎ'}
          action={onOpenPresets ? (
            <button
              type="button"
              className="presetTriggerBtn"
              onClick={onOpenPresets}
            >
              プリセット
              {presetCount > 0 && <span className="presetTriggerBtn__count">{presetCount}</span>}
            </button>
          ) : null}
          labels={myLabels}
          slots={mySlots}
          getCharInfo={getCharInfo}
          onOpenSlot={(idx) => onOpenPicker('my', idx)}
          onClearSlot={(idx) => onClearSlot('my', idx)}
        />
      </div>

      <div className="fieldBlock">
        <label htmlFor="entry-notes" className="fieldLabel">備考</label>
        <textarea
          id="entry-notes"
          className="fieldTextarea"
          rows={2}
          placeholder="初手の動き、射線・配置の意図、敗因メモなど"
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          onKeyDown={handleShortcutKeyDown}
        />
      </div>

      <div className="entryFooter">
        <button
          type="button"
          className="btn btn--primary"
          title={shortcutHint}
          onClick={onSave}
        >
          {editingId ? '変更を保存' : 'この編成を保存'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onClear}>
          {editingId ? '編集をやめる' : '相手側をクリア'}
        </button>
        <span
          className={`statusMsg${statusType === 'error' ? ' is-error' : statusType === 'ok' ? ' is-ok' : ''}`}
          role="status"
          aria-live="polite"
        >
          {statusMsg}
        </span>
      </div>
    </section>
  )
}

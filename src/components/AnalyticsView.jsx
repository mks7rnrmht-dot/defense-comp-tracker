import { useMemo, useState } from 'react'
import {
  computeCharacterStats,
  computeMyCompWinRates,
  computeOpponentProfiles,
  computePositionStats,
  computeSpPairStats,
  computeSummary,
  formatPercent,
  formatWinRate,
  sortStatsRows,
} from '../lib/analytics.js'
import { splitActorName } from '../lib/kana.js'
import CharCard from './CharCard.jsx'

const CHAR_PREVIEW_LIMIT = 10
const POSITION_PREVIEW_LIMIT = 12
const PAIR_PREVIEW_LIMIT = 8
const MY_COMP_PREVIEW_LIMIT = 8

const SORT_OPTIONS = [
  ['count', '回数順'],
  ['winRateDesc', '勝率高'],
  ['winRateAsc', '勝率低'],
]

function WinRateText({ value }) {
  if (value === null || !Number.isFinite(value)) {
    return <span className="winRateVal winRateVal--none">—</span>
  }
  const cls = value >= 60 ? 'winRateVal--high' : value < 40 ? 'winRateVal--low' : ''
  return <span className={`winRateVal ${cls}`}>{formatWinRate(value)}</span>
}

function SortSelect({ id, value, onChange, label }) {
  return (
    <select
      id={id}
      className="fieldSelect statsSortSelect"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
    >
      {SORT_OPTIONS.map(([k, text]) => (
        <option key={k} value={k}>{text}</option>
      ))}
    </select>
  )
}

function CharacterStatsPanel({
  title,
  rows,
  roleFilter,
  onRoleFilterChange,
  sortBy,
  onSortByChange,
  getCharInfo,
  total,
  isMySide,
  onPickCharacter,
  winRateLabel,
  winRateTitle,
  sortId,
}) {
  const [expanded, setExpanded] = useState(false)
  const sortedRows = useMemo(() => sortStatsRows(rows, sortBy), [rows, sortBy])
  const displayRows = expanded ? sortedRows : sortedRows.slice(0, CHAR_PREVIEW_LIMIT)
  const extraCount = sortedRows.length - CHAR_PREVIEW_LIMIT
  const maxCount = rows.length ? Math.max(...rows.map((r) => r.count)) : 1

  return (
    <section className="panelCard">
      <div className="panelHead">
        <div className="panelHead__title">
          <h2>{title}</h2>
          <span className="panelCount">{total}件対象</span>
        </div>
        <div className="statsControls">
          <div className="segGroup" role="group" aria-label={`${title}の絞り込み`}>
            {[
              ['all', 'すべて'],
              ['st', 'ST'],
              ['sp', 'SP'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`segBtn${roleFilter === k ? ' is-active' : ''}`}
                onClick={() => onRoleFilterChange(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <SortSelect
            id={sortId}
            value={sortBy}
            onChange={onSortByChange}
            label={`${title}の並び順`}
          />
        </div>
      </div>

      {!displayRows.length ? (
        <div className="emptyState">該当するデータがありません。</div>
      ) : (
        <>
          <div className="tableWrap">
            <table className="dataTable">
              <thead>
                <tr>
                  <th>生徒</th>
                  <th className="num" style={{ width: '58px' }}>回数</th>
                  <th className="num" style={{ width: '68px' }}>採用率</th>
                  <th style={{ width: '92px' }}>比率</th>
                  <th className="num" style={{ width: '104px' }} title={winRateTitle}>{winRateLabel}</th>
                </tr>
              </thead>
              <tbody>
                {displayRows.map((row) => {
                  const { main, sub } = splitActorName(row.name)
                  return (
                    <tr key={row.name}>
                      <td>
                        <button
                          type="button"
                          className="tableRowBtn"
                          title="この生徒を含む試合で絞り込む"
                          onClick={() => onPickCharacter(row.name, isMySide ? 'my' : 'opp')}
                        >
                          <CharCard
                            name={row.name}
                            charInfo={getCharInfo(row.name)}
                            size="xs"
                          />
                          <span className="charChipName__text">
                            {main}
                            {sub && <span className="charChipName__sub">（{sub}）</span>}
                          </span>
                        </button>
                      </td>
                      <td className="num tnum">{row.count}</td>
                      <td className="num tnum">{formatPercent(row.pickRate)}</td>
                      <td>
                        <div className="miniBar">
                          <div
                            className={`miniBar__fill${isMySide ? ' miniBar__fill--my' : ''}`}
                            style={{ width: `${(row.count / maxCount) * 100}%` }}
                          />
                        </div>
                      </td>
                      <td className="num tnum">
                        <WinRateText value={row.winRate} />
                        <span className="recordPair">
                          {row.wins}-{row.losses}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {extraCount > 0 && (
            <button
              type="button"
              className="panelMoreBtn"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? '折りたたむ' : `すべて表示（残り${extraCount}件）`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

function SpPairPanel({ id, title, rows, total, getCharInfo }) {
  const [expanded, setExpanded] = useState(false)
  const [sortBy, setSortBy] = useState('count')
  const sortedRows = useMemo(() => sortStatsRows(rows, sortBy), [rows, sortBy])
  const displayRows = expanded ? sortedRows : sortedRows.slice(0, PAIR_PREVIEW_LIMIT)
  const extraCount = sortedRows.length - PAIR_PREVIEW_LIMIT
  const maxCount = rows.length ? Math.max(...rows.map((r) => r.count)) : 1

  return (
    <section id={id} className="panelCard jumpTarget">
      <div className="panelHead">
        <div className="panelHead__title">
          <h2>{title}</h2>
          <span className="panelCount">全{total}件中・SP2枠揃い</span>
        </div>
        <SortSelect
          id="sp-pair-sort"
          value={sortBy}
          onChange={setSortBy}
          label="SP組み合わせ集計の並び順"
        />
      </div>

      {!displayRows.length ? (
        <div className="emptyState">SPが2人揃った記録がありません。</div>
      ) : (
        <>
          <div className="tableWrap">
            <table className="dataTable" style={{ minWidth: '540px' }}>
              <thead>
                <tr>
                  <th>SPの組み合わせ（左右区別なし）</th>
                  <th className="num" style={{ width: '58px' }}>回数</th>
                  <th className="num" style={{ width: '68px' }}>採用率</th>
                  <th style={{ width: '92px' }}>比率</th>
                  <th className="num" style={{ width: '108px' }} title="相手がこの組み合わせを採用した試合での自分の勝率">相手時勝率</th>
                </tr>
              </thead>
              <tbody>
                {displayRows.map((row) => (
                  <tr key={JSON.stringify(row.pair)}>
                    <td>
                      <div className="spPairCell">
                        <CharCard name={row.pair[0]} charInfo={getCharInfo(row.pair[0])} size="xs" />
                        <span className="charChipName__text">{row.pair[0]}</span>
                        <span className="spPairPlus">＋</span>
                        <CharCard name={row.pair[1]} charInfo={getCharInfo(row.pair[1])} size="xs" />
                        <span className="charChipName__text">{row.pair[1]}</span>
                      </div>
                    </td>
                    <td className="num tnum">{row.count}</td>
                    <td className="num tnum">{formatPercent(row.pickRate)}</td>
                    <td>
                      <div className="miniBar">
                        <div className="miniBar__fill" style={{ width: `${(row.count / maxCount) * 100}%` }} />
                      </div>
                    </td>
                    <td className="num tnum">
                      <WinRateText value={row.winRate} />
                      <span className="recordPair">
                        {row.wins}-{row.losses}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {extraCount > 0 && (
            <button
              type="button"
              className="panelMoreBtn"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? '折りたたむ' : `すべて表示（残り${extraCount}件）`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

function MyCompsPanel({ id, title, rows, getCharInfo }) {
  const [expanded, setExpanded] = useState(false)
  const [sortBy, setSortBy] = useState('count')
  const sortedRows = useMemo(() => sortStatsRows(rows, sortBy), [rows, sortBy])
  const displayRows = expanded ? sortedRows : sortedRows.slice(0, MY_COMP_PREVIEW_LIMIT)
  const extraCount = sortedRows.length - MY_COMP_PREVIEW_LIMIT

  return (
    <section id={id} className="panelCard jumpTarget">
      <div className="panelHead">
        <div className="panelHead__title">
          <h2>{title}</h2>
          <span className="panelCount">{rows.length}パターン</span>
        </div>
        <SortSelect
          id="my-comp-sort"
          value={sortBy}
          onChange={setSortBy}
          label="自分の編成別勝率の並び順"
        />
      </div>

      {!displayRows.length ? (
        <div className="emptyState">自分の編成が記録された試合がありません。</div>
      ) : (
        <>
          <div className="tableWrap">
            <table className="dataTable" style={{ minWidth: '620px' }}>
              <thead>
                <tr>
                  <th>自分の編成（ST1〜4 / SP）</th>
                  <th className="num" style={{ width: '68px' }}>試合数</th>
                  <th className="num" style={{ width: '88px' }}>勝敗</th>
                  <th className="num" style={{ width: '78px' }}>勝率</th>
                  <th style={{ width: '120px' }}>内訳</th>
                </tr>
              </thead>
              <tbody>
                {displayRows.map((row) => {
                  const decided = row.wins + row.losses
                  const winPct = decided ? (row.wins / decided) * 100 : 0
                  const losePct = decided ? (row.losses / decided) * 100 : 0
                  return (
                    <tr key={row.key}>
                      <td>
                        <div className="teamLine__cards">
                          {row.st.map((name, i) => (
                            <CharCard
                              key={`st-${i}`}
                              name={name}
                              charInfo={name ? getCharInfo(name) : null}
                              roleHint="striker"
                              size="sm"
                            />
                          ))}
                          <span style={{ width: '8px' }} aria-hidden="true" />
                          {row.sp.map((name, i) => (
                            <CharCard
                              key={`sp-${i}`}
                              name={name}
                              charInfo={name ? getCharInfo(name) : null}
                              roleHint="special"
                              size="sm"
                            />
                          ))}
                        </div>
                      </td>
                      <td className="num tnum">{row.count}</td>
                      <td className="num tnum">{row.wins}勝 {row.losses}敗</td>
                      <td className="num tnum"><WinRateText value={row.winRate} /></td>
                      <td>
                        {decided > 0 ? (
                          <div className="miniBar">
                            <div className="miniBar__split">
                              <div className="miniBar__win" style={{ width: `${winPct}%` }} />
                              <div className="miniBar__lose" style={{ width: `${losePct}%` }} />
                            </div>
                          </div>
                        ) : (
                          <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>未記録</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {extraCount > 0 && (
            <button
              type="button"
              className="panelMoreBtn"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? '折りたたむ' : `すべて表示（残り${extraCount}件）`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

export default function AnalyticsView({
  modeConfig,
  records,
  totalInMode,
  allOpponents,
  filters,
  onFilterChange,
  getCharInfo,
  onJumpToHistory,
}) {
  const [oppRoleFilter, setOppRoleFilter] = useState('all')
  const [myRoleFilter, setMyRoleFilter] = useState('all')
  const [oppSortBy, setOppSortBy] = useState('count')
  const [mySortBy, setMySortBy] = useState('count')
  const [expandedCols, setExpandedCols] = useState(() => new Set())

  const summary = useMemo(() => computeSummary(records), [records])
  const oppCharStats = useMemo(
    () => computeCharacterStats(records, 'characters', oppRoleFilter),
    [records, oppRoleFilter],
  )
  const myCharStats = useMemo(
    () => computeCharacterStats(records, 'myCharacters', myRoleFilter),
    [records, myRoleFilter],
  )
  const positionStats = useMemo(
    () => computePositionStats(records, modeConfig.oppLabels),
    [records, modeConfig.oppLabels],
  )
  const spPairStats = useMemo(() => computeSpPairStats(records), [records])
  const myCompStats = useMemo(() => computeMyCompWinRates(records), [records])
  const opponentProfiles = useMemo(() => computeOpponentProfiles(records), [records])

  const hasFilter =
    filters.result !== 'all' ||
    Boolean(filters.opponentExact) ||
    Boolean(filters.opponent.trim()) ||
    Boolean(filters.character)

  function toggleCol(label) {
    setExpandedCols((prev) => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  function handlePickCharacter(name, side) {
    onFilterChange({ character: name, characterSide: side })
  }

  function handlePickOpponent(name) {
    onFilterChange({ opponentExact: name, opponent: '' })
  }

  const winBarPct = summary.decided ? (summary.wins / summary.decided) * 100 : 0
  const loseBarPct = summary.decided ? (summary.losses / summary.decided) * 100 : 0

  return (
    <>
      {/* 概要（グローバル絞り込みバー＋KPI 概要バンド） */}
      <div id="sec-summary" className="summaryStack jumpTarget" data-tour="summary-filter">
        <div className="filterBar" role="region" aria-label="集計の絞り込み">
          <div className="filterBar__group">
            <span className="filterBar__label">勝敗</span>
            <div className="segGroup">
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
          </div>

          <div className="filterBar__group">
            <label htmlFor="analytics-opp-select" className="filterBar__label">相手</label>
            <select
              id="analytics-opp-select"
              className="fieldSelect"
              style={{ height: '36px', fontSize: '13px' }}
              value={filters.opponentExact}
              onChange={(e) => onFilterChange({ opponentExact: e.target.value, opponent: '' })}
            >
              <option value="">すべての相手</option>
              {allOpponents.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>

          {filters.opponent.trim() && !filters.opponentExact && (
            <span className="activeChip">
              相手名検索：「{filters.opponent.trim()}」
              <button type="button" aria-label="相手名検索を解除" onClick={() => onFilterChange({ opponent: '' })}>×</button>
            </span>
          )}

          {filters.character && (
            <span className="activeChip">
              {filters.characterSide === 'my' ? '自分' : '相手'}：{filters.character}
              <button type="button" aria-label="生徒フィルタを解除" onClick={() => onFilterChange({ character: '' })}>×</button>
            </span>
          )}

          {hasFilter && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => onFilterChange({ result: 'all', opponent: '', opponentExact: '', character: '' })}
            >
              条件をリセット
            </button>
          )}

          <span className="panelCount" style={{ marginLeft: 'auto' }}>
            {hasFilter ? `${totalInMode}件中 ${records.length}件を集計中` : `全${records.length}件`}
          </span>
        </div>

        <div className="kpiStrip">
          <div className="kpiCell">
            <span className="kpiCell__label">対象試合数（{modeConfig.title}）</span>
            <span className="kpiCell__value">{summary.total}<span style={{ fontSize: '13px', marginLeft: '3px', color: 'var(--text-muted)' }}>件</span></span>
            <span className="kpiCell__sub">
              {summary.wins}勝 {summary.losses}敗{summary.undecided > 0 ? ` ・ 未記録${summary.undecided}` : ''}
            </span>
          </div>

          <div className="kpiCell">
            <span className="kpiCell__label">{modeConfig.resultLabel}（勝敗あり試合）</span>
            <span className="kpiCell__value">
              <WinRateText value={summary.winRate} />
            </span>
            <div className="miniBar" style={{ marginTop: '4px' }}>
              {summary.decided > 0 && (
                <div className="miniBar__split">
                  <div className="miniBar__win" style={{ width: `${winBarPct}%` }} />
                  <div className="miniBar__lose" style={{ width: `${loseBarPct}%` }} />
                </div>
              )}
            </div>
          </div>

          <div className="kpiCell">
            <span className="kpiCell__label">相手で最多採用（ST / SP）</span>
            {(summary.topOppSt || summary.topOppSp) ? (
              <div className="kpiTopPair">
                {summary.topOppSt && (
                  <div className="kpiTopRow">
                    <span className="kpiRoleTag role-striker">ST</span>
                    <CharCard name={summary.topOppSt.name} charInfo={getCharInfo(summary.topOppSt.name)} size={24} />
                    <span className="kpiTopName">{summary.topOppSt.name}</span>
                    <span className="kpiTopRate">{formatPercent(summary.topOppSt.rate)}</span>
                  </div>
                )}
                {summary.topOppSp && (
                  <div className="kpiTopRow">
                    <span className="kpiRoleTag role-special">SP</span>
                    <CharCard name={summary.topOppSp.name} charInfo={getCharInfo(summary.topOppSp.name)} size={24} />
                    <span className="kpiTopName">{summary.topOppSp.name}</span>
                    <span className="kpiTopRate">{formatPercent(summary.topOppSp.rate)}</span>
                  </div>
                )}
              </div>
            ) : (
              <span className="kpiCell__sub">データなし</span>
            )}
          </div>

          <div className="kpiCell">
            <span className="kpiCell__label">最多遭遇の相手</span>
            {summary.topOpponent ? (
              <>
                <span className="kpiCell__charName" style={{ fontSize: '18px' }}>{summary.topOpponent.name}</span>
                <span className="kpiCell__sub">{summary.topOpponent.count}回遭遇</span>
              </>
            ) : (
              <span className="kpiCell__sub">データなし</span>
            )}
          </div>
        </div>
      </div>

      {/* 使用キャラ（相手・自分） */}
      <div id="sec-chars" className="analyticsGrid2 jumpTarget">
        <CharacterStatsPanel
          title={`相手の採用キャラ（${modeConfig.title}）`}
          rows={oppCharStats}
          roleFilter={oppRoleFilter}
          onRoleFilterChange={setOppRoleFilter}
          sortBy={oppSortBy}
          onSortByChange={setOppSortBy}
          sortId="opp-char-sort"
          getCharInfo={getCharInfo}
          total={records.length}
          isMySide={false}
          onPickCharacter={handlePickCharacter}
          winRateLabel="相手時勝率"
          winRateTitle="相手がこの生徒を採用した試合での自分の勝率"
        />
        <CharacterStatsPanel
          title={`自分の使用キャラ（${modeConfig.myTitle}）`}
          rows={myCharStats}
          roleFilter={myRoleFilter}
          onRoleFilterChange={setMyRoleFilter}
          sortBy={mySortBy}
          onSortByChange={setMySortBy}
          sortId="my-char-sort"
          getCharInfo={getCharInfo}
          total={records.length}
          isMySide
          onPickCharacter={handlePickCharacter}
          winRateLabel="採用時勝率"
          winRateTitle="自分がこの生徒を採用した試合での勝率"
        />
      </div>

      {/* ポジション別 */}
      <section id="sec-position" className="panelCard jumpTarget">
        <div className="panelHead">
          <div className="panelHead__title">
            <h2>ポジション別 使用キャラ集計（{modeConfig.title}）</h2>
            <span className="panelCount">全{records.length}件・クリックで絞り込み</span>
          </div>
        </div>
        {records.length === 0 ? (
          <div className="emptyState">まだデータがありません。</div>
        ) : (
          <div className="posGrid">
            {positionStats.map((col) => {
              const isExpanded = expandedCols.has(col.label)
              const visible = isExpanded ? col.rows : col.rows.slice(0, POSITION_PREVIEW_LIMIT)
              const extraCount = col.rows.length - POSITION_PREVIEW_LIMIT
              return (
                <div key={col.label} className="posCol">
                  <div className="posCol__head">
                    <span className="posCol__title">{col.label}</span>
                    <span className="panelCount">{col.rows.length}種</span>
                  </div>
                  {visible.length === 0 ? (
                    <div className="emptyState" style={{ padding: '12px 4px' }}>なし</div>
                  ) : (
                    visible.map((row) => {
                      const { main, sub } = splitActorName(row.name)
                      return (
                        <button
                          key={row.name}
                          type="button"
                          className="posRow"
                          onClick={() => handlePickCharacter(row.name, 'opp')}
                          title={`${row.name}: ${row.count}回（${row.wins}勝${row.losses}敗）`}
                        >
                          <span className="charChipName" style={{ gap: '6px' }}>
                            <CharCard name={row.name} charInfo={getCharInfo(row.name)} size="xs" />
                            <span className="charChipName__text" style={{ fontSize: '12px' }}>
                              {main}
                              {sub && <span className="charChipName__sub" style={{ fontSize: '10px' }}>({sub})</span>}
                            </span>
                          </span>
                          <span className="posRow__count">{row.count}回</span>
                        </button>
                      )
                    })
                  )}
                  {extraCount > 0 && (
                    <button type="button" className="posCol__more" onClick={() => toggleCol(col.label)}>
                      {isExpanded ? '折りたたむ' : `すべて表示（残り${extraCount}件）`}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* SP組み合わせ */}
      <SpPairPanel
        id="sec-sp-pair"
        title={`相手のSP組み合わせ集計（${modeConfig.title}）`}
        rows={spPairStats}
        total={records.length}
        getCharInfo={getCharInfo}
      />

      {/* 自分の編成別勝率 */}
      <MyCompsPanel
        id="sec-my-comps"
        title={`自分の編成別 勝率ランキング（${modeConfig.myTitle}）`}
        rows={myCompStats}
        getCharInfo={getCharInfo}
      />

      {/* 相手別プロファイル */}
      <section id="sec-opponents" className="panelCard jumpTarget">
        <div className="panelHead">
          <div className="panelHead__title">
            <h2>相手別プロファイル（{modeConfig.title}）</h2>
            <span className="panelCount">{opponentProfiles.length}人・クリックで履歴と集計を絞り込み</span>
          </div>
        </div>

        {!opponentProfiles.length ? (
          <div className="emptyState">まだデータがありません。</div>
        ) : (
          <div className="oppProfilesGrid">
            {opponentProfiles.map((op) => (
              <button
                key={op.name}
                type="button"
                className="oppProfile"
                onClick={() => {
                  handlePickOpponent(op.name)
                  if (onJumpToHistory) onJumpToHistory()
                }}
              >
                <div className="oppProfile__head">
                  <span className="oppProfile__name">{op.name}</span>
                  <span className="oppProfile__stats">{op.count}戦</span>
                </div>
                <div className="oppProfile__head">
                  <span className="oppProfile__stats">
                    {op.wins}勝 {op.losses}敗{op.undecided > 0 ? ` ・ 未${op.undecided}` : ''}
                  </span>
                  <WinRateText value={op.winRate} />
                </div>
                <div className="oppProfile__chars">
                  {op.topChars.length ? (
                    op.topChars.map((ch) => (
                      <CharCard
                        key={ch.name}
                        name={ch.name}
                        charInfo={getCharInfo(ch.name)}
                        size="xs"
                        title={`${ch.name}（${ch.count}回）`}
                      />
                    ))
                  ) : (
                    <span className="oppProfile__emptyChars">生徒データなし</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

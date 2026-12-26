import { useEffect, useRef } from 'react'
import { CURRENT_ORIGIN, LEGACY_ORIGIN, MOVE_MANAGE_PATH } from '../lib/migration.js'

export default function BackupModal({
  isSample,
  savedCount,
  presetCount = 0,
  originKind,
  hasBackup,
  onExport,
  onImportFile,
  onDeleteAll,
  onClose,
}) {
  const fileRef = useRef(null)

  useEffect(() => {
    const prevFocus = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus()
      }
    }
  }, [onClose])

  return (
    <div className="modalOverlay" onClick={onClose}>
      <div
        className="modalDialog modalDialog--narrow"
        role="dialog"
        aria-modal="true"
        aria-label="データのバックアップ・引き継ぎ"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modalHead">
          <h3>データのバックアップ・引き継ぎ</h3>
          <button type="button" className="modalClose" onClick={onClose} aria-label="閉じる">×</button>
        </div>

        <div className="modalBody">
          <div className={`migrationCard${hasBackup ? ' migrationCard--backup' : ''}`}>
            <div className="migrationCard__title">
              旧URLからのデータ引き継ぎ{hasBackup ? '（控えあり）' : ''}
            </div>
            <p className="migrationCard__text">
              旧URL（defense-comp-tracker.vercel.app）で使っていた同じ端末・ブラウザから、
              対戦履歴・備考・自分の編成をコピーできます。旧URLのデータは消えずに残ります。
            </p>
            {originKind === 'production' ? (
              <a href={MOVE_MANAGE_PATH} className="btn btn--primary">
                {hasBackup ? '引き継ぎ・控えの管理画面を開く' : '旧URLからの引き継ぎ画面を開く'}
              </a>
            ) : originKind === 'legacy' ? (
              <a href={`${LEGACY_ORIGIN}/?kivoMove=offer`} className="btn btn--primary">
                新URL（defence-tracker.kivotact.com）へ引き継ぐ
              </a>
            ) : (
              <div className="migrationCard__local">
                <a
                  href={`${CURRENT_ORIGIN}${MOVE_MANAGE_PATH}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary"
                >
                  本番URLで引き継ぎ画面を開く ↗
                </a>
                <span className="migrationCard__note">
                  {originKind === 'local'
                    ? 'ローカル確認環境のため、本番URL（defence-tracker.kivotact.com/?kivoMove=manage）で引き継ぎ画面が開きます。'
                    : 'プレビュー環境のため、引き継ぎ操作は本番URL（defence-tracker.kivotact.com/?kivoMove=manage）で行ってください。'}
                </span>
              </div>
            )}
          </div>

          <p className="modalText">
            対戦記録・自分の編成・編成プリセットは、このブラウザ内（localStorage）にのみ保存されます。
            別の端末・ブラウザには引き継がれないため、定期的にJSONファイルでバックアップを取ってください。
          </p>

          <p className="modalText" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
            現在の保存データ：{savedCount}件・プリセット{presetCount}件
            {isSample && '（現在はサンプルを表示中）'}
          </p>

          <div className="backupActions">
            <button type="button" className="btn" onClick={onExport}>
              エクスポート（JSONダウンロード）
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => fileRef.current?.click()}
            >
              インポート（JSONを読み込み）
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onImportFile(file)
                e.target.value = ''
              }}
            />
          </div>

          <div className="backupDivider">
            <p className="modalText" style={{ marginBottom: '10px' }}>
              保存済みの対戦記録と自分の編成をすべて削除します（編成プリセットは残ります）。
            </p>
            <button
              type="button"
              className="btn btn--danger"
              disabled={isSample}
              title={isSample ? 'サンプル表示中は削除できません' : undefined}
              onClick={onDeleteAll}
            >
              すべての保存データを削除
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

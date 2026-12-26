import { LEGACY_ORIGIN, MOVE_MANAGE_PATH } from '../lib/migration.js'

export default function MigrationBanner({
  originKind,
  hasBackup,
  savedCount,
  onOpenModal,
  onDismiss,
}) {
  const isLegacy = originKind === 'legacy'
  const title = hasBackup
    ? '旧URL移行時の控えデータが残っています'
    : isLegacy
      ? '新URL（defence-tracker.kivotact.com）へ移転しました'
      : savedCount === 0
        ? '以前のデータをお持ちですか？（旧URLから引き継ぎ）'
        : 'ドメインを defence-tracker.kivotact.com へ移転しました'

  const desc = hasBackup
    ? '新URLのデータに戻したい場合の入れ替えや、不要な控えデータの削除が行えます。'
    : isLegacy
      ? 'このブラウザの履歴・編成を新URLへコピーできます。旧URLのデータもそのまま残ります。'
      : savedCount === 0
        ? '旧URL（defense-comp-tracker.vercel.app）で記録した対戦履歴・編成を、このブラウザへ引き継げます。'
        : '旧URL（defense-comp-tracker.vercel.app）に保存データが残っている場合は、こちらから引き継げます。'

  const actionLabel = hasBackup
    ? '控えを確認・管理する'
    : isLegacy
      ? '新URLへデータを引き継ぐ'
      : '旧URLからデータを引き継ぐ'

  return (
    <section
      className={`migrationBanner${hasBackup ? ' migrationBanner--backup' : ''}`}
      aria-label="旧URLからのデータ引き継ぎ案内"
    >
      <div className="migrationBanner__icon" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 7h12m0 0-4-4m4 4-4 4" />
          <path d="M16 17H4m0 0 4 4m-4-4 4-4" />
        </svg>
      </div>

      <div className="migrationBanner__body">
        <div className="migrationBanner__title">{title}</div>
        <p className="migrationBanner__desc">{desc}</p>
      </div>

      <div className="migrationBanner__actions">
        {originKind === 'production' ? (
          <a href={MOVE_MANAGE_PATH} className="btn btn--primary btn--sm">
            {actionLabel}
          </a>
        ) : originKind === 'legacy' ? (
          <a href={`${LEGACY_ORIGIN}/?kivoMove=offer`} className="btn btn--primary btn--sm">
            {actionLabel}
          </a>
        ) : (
          <button type="button" className="btn btn--primary btn--sm" onClick={onOpenModal}>
            {actionLabel}
          </button>
        )}

        {!hasBackup && (
          <button
            type="button"
            className="migrationBanner__close"
            onClick={onDismiss}
            aria-label="この案内を閉じる"
            title="閉じる"
          >
            ×
          </button>
        )}
      </div>
    </section>
  )
}

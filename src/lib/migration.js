export const LEGACY_ORIGIN = 'https://defense-comp-tracker.vercel.app'
export const CURRENT_ORIGIN = 'https://defence-tracker.kivotact.com'
export const MOVE_MANAGE_PATH = '/?kivoMove=manage'
export const MOVE_BACKUP_KEY = 'kivotact-before-move-v1'
export const BANNER_DISMISSED_KEY = 'kivotact-move-banner-dismissed-v1'

export function isProductionOrigin(origin) {
  return origin === CURRENT_ORIGIN
}

/**
 * 現在のオリジン種別を判定する（引き継ぎ案内の出し分け用）。
 * - 'production': 新本番ドメイン
 * - 'legacy':     旧本番ドメイン
 * - 'local':      localhost / 127.0.0.1 / LAN プライベートIP
 * - 'preview':    Vercel Preview 等その他
 */
export function getOriginKind(origin) {
  if (origin === CURRENT_ORIGIN) return 'production'
  if (origin === LEGACY_ORIGIN) return 'legacy'
  try {
    const host = new URL(origin).hostname
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      /^192\.168\.\d+\.\d+$/.test(host) ||
      /^10\.\d+\.\d+\.\d+$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host)
    ) {
      return 'local'
    }
  } catch {
    return 'preview'
  }
  return 'preview'
}

export function hasMoveBackup(storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null)
    return store ? store.getItem(MOVE_BACKUP_KEY) !== null : false
  } catch {
    return false
  }
}

export function isMoveBannerDismissed(storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null)
    return store ? store.getItem(BANNER_DISMISSED_KEY) === '1' : false
  } catch {
    return false
  }
}

export function dismissMoveBanner(storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null)
    store?.setItem(BANNER_DISMISSED_KEY, '1')
  } catch {
    // ストレージ不可環境では画面上の状態だけで閉じる
  }
}

export function shouldShowMoveBanner({ isProd, isDev, dismissed, hasBackup }) {
  if (!isProd && !isDev) return false
  if (hasBackup) return true
  return !dismissed
}

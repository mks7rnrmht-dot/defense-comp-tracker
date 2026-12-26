import { useState } from 'react'
import { ATTRIBUTE_COLORS } from '../lib/attributes.js'
import { splitActorName } from '../lib/kana.js'

const SIZE_PX = {
  xs: 26,
  sm: 34,
  md: 42,
  lg: 54,
}

function CardArtwork({ portraitSrc, iconSrc, fallbackText }) {
  const [stage, setStage] = useState(() => (portraitSrc ? 'portrait' : iconSrc ? 'icon' : 'text'))

  if (stage === 'portrait' && portraitSrc) {
    return (
      <img
        src={portraitSrc}
        alt=""
        loading="lazy"
        onError={() => setStage(iconSrc && iconSrc !== portraitSrc ? 'icon' : 'text')}
      />
    )
  }

  if (stage === 'icon' && iconSrc) {
    return (
      <img
        className="is-square"
        src={iconSrc}
        alt=""
        loading="lazy"
        onError={() => setStage('text')}
      />
    )
  }

  return <span className="skew__fallback">{fallbackText}</span>
}

/**
 * ba-timeline 準拠の斜めキャラカード（6°傾き＋Card_Bg台紙＋横長ポートレート）。
 * ポートレート取得失敗時はアイコン画像 → 2文字テキストへ段階的にフォールバックする。
 */
export default function CharCard({
  name,
  charInfo,
  roleHint,
  size = 'md',
  showCostume = false,
  title,
  onClick,
  ariaLabel,
  className = '',
}) {
  const px = typeof size === 'number' ? size : (SIZE_PX[size] || SIZE_PX.md)
  const isEmpty = !name
  const { sub } = splitActorName(name)
  const attr = charInfo?.attribute || 'Normal'
  const roleClass = charInfo?.role === 'special'
    ? 'role-special'
    : charInfo?.role === 'striker'
      ? 'role-striker'
      : roleHint === 'special'
        ? 'role-special'
        : roleHint === 'striker'
          ? 'role-striker'
          : ''

  const attrColor = ATTRIBUTE_COLORS[attr] || ATTRIBUTE_COLORS.Normal
  const iconSrc = charInfo?.image || null
  const portraitSrc = charInfo?.portraitUrl || null

  const style = {
    '--csize': `${px}px`,
    '--attr-c': attrColor,
  }

  const plusIcon = (
    <svg width={Math.round(px * 0.32)} height={Math.round(px * 0.32)} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )

  const content = (
    <span className={`skew${isEmpty ? ' is-empty' : ''}`} style={style}>
      <span className="skew__frame">
        <span className="skew__pic">
          {isEmpty ? (
            <span className="skew__plus">{plusIcon}</span>
          ) : (
            <CardArtwork
              key={`${name}|${portraitSrc || ''}|${iconSrc || ''}`}
              portraitSrc={portraitSrc}
              iconSrc={iconSrc}
              fallbackText={name.slice(0, 2)}
            />
          )}
        </span>
      </span>
      {showCostume && sub && <span className="costumeBadge">{sub}</span>}
    </span>
  )

  if (onClick) {
    return (
      <button
        type="button"
        className={`charCard charCard--interactive ${roleClass} ${className}`.trim()}
        onClick={onClick}
        title={title ?? (name || '空き枠')}
        aria-label={ariaLabel ?? (name ? `${name}を変更` : '生徒を選択')}
      >
        {content}
      </button>
    )
  }

  return (
    <span className={`charCard ${roleClass} ${className}`.trim()} title={title ?? name}>
      {content}
    </span>
  )
}

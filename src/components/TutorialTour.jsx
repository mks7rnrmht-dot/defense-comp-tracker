import { useEffect, useRef, useState } from 'react'

function readHeaderHeight() {
  const headerEl = document.querySelector('.appHeader')
  if (headerEl) return Math.ceil(headerEl.getBoundingClientRect().height)
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--header-h')
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 96
}

export default function TutorialTour({ steps, step, onStepChange, onClose }) {
  const [rect, setRect] = useState(null)
  const [cardH, setCardH] = useState(240)
  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 720,
  }))
  const cardRef = useRef(null)
  const current = steps[step]
  const isLast = step === steps.length - 1

  // オープン時のフォーカス移動・背景スクロール抑止・クローズ時のフォーカス復帰
  useEffect(() => {
    const prevFocus = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    cardRef.current?.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = prevOverflow
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus({ preventScroll: true })
      }
    }
  }, [])

  // キーボード操作（Esc / ← / →）
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose()
      } else if (e.key === 'ArrowRight') {
        if (step < steps.length - 1) onStepChange(step + 1)
      } else if (e.key === 'ArrowLeft') {
        if (step > 0) onStepChange(step - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, steps.length, onStepChange, onClose])

  // 説明カードの自然高さを監視
  useEffect(() => {
    const el = cardRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(() => {
      const natural = el.scrollHeight + (el.offsetHeight - el.clientHeight)
      setCardH((prev) => (Math.abs(prev - natural) < 1 ? prev : natural))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // 対象要素のスクロール位置調整とスポットライト座標計測
  useEffect(() => {
    const selector = current?.selector
    const el = selector ? document.querySelector(selector) : null
    const headerEl = document.querySelector('.appHeader')
    const inHeader = Boolean(el && headerEl && headerEl.contains(el))

    if (el && !inHeader) {
      const headerH = readHeaderHeight()
      const targetTop = el.getBoundingClientRect().top + window.scrollY - headerH - 18
      window.scrollTo({ top: Math.max(0, targetTop), behavior: 'auto' })
    }

    const measure = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      setViewport((prev) => (prev.vw === vw && prev.vh === vh ? prev : { vw, vh }))
      if (!el) {
        setRect(null)
        return
      }
      const r = el.getBoundingClientRect()
      if (inHeader) {
        setRect({ x: r.x, y: r.y, w: r.width, h: r.height })
        return
      }
      const headerH = readHeaderHeight()
      const visibleTop = Math.max(r.top, headerH + 6)
      const visibleBottom = Math.min(r.bottom, vh - 12)
      const maxSpotH = Math.max(120, Math.round(vh * 0.48))
      const rawH = Math.max(0, visibleBottom - visibleTop)
      const clampedH = Math.min(rawH, maxSpotH)
      setRect({
        x: Math.max(6, r.left),
        y: visibleTop,
        w: Math.min(r.width, vw - 12),
        h: clampedH > 0 ? clampedH : Math.min(r.height, maxSpotH),
      })
    }

    const rafId = window.requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (ro && el) ro.observe(el)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
      if (ro) ro.disconnect()
    }
  }, [current?.selector])

  const PAD = 6
  const { vw, vh } = viewport
  const hl = rect
    ? {
        top: Math.max(4, rect.y - PAD),
        left: Math.max(4, rect.x - PAD),
        width: Math.min(vw - 8, rect.w + PAD * 2),
        height: Math.min(vh - 8, rect.h + PAD * 2),
      }
    : { top: vh / 2, left: vw / 2, width: 0, height: 0 }

  const cardW = Math.min(480, vw - 24)
  const GAP = 22
  let cardStyle
  let placement

  if (!rect) {
    placement = 'center'
    cardStyle = {
      top: vh / 2,
      left: vw / 2,
      transform: 'translate(-50%, -50%)',
      width: cardW,
      maxHeight: Math.round(vh * 0.85),
      overflowY: 'auto',
    }
  } else {
    const left = Math.min(Math.max(12, hl.left + hl.width / 2 - cardW / 2), vw - cardW - 12)
    const spaceBelow = vh - (hl.top + hl.height) - GAP - 12
    const spaceAbove = hl.top - GAP - 12

    if (cardH <= spaceBelow) {
      placement = 'below'
      cardStyle = { top: hl.top + hl.height + GAP, left, width: cardW }
    } else if (cardH <= spaceAbove) {
      placement = 'above'
      cardStyle = { bottom: vh - hl.top + GAP, left, width: cardW }
    } else if (Math.max(spaceBelow, spaceAbove) >= 160) {
      const useBelow = spaceBelow >= spaceAbove
      placement = useBelow ? 'below' : 'above'
      cardStyle = useBelow
        ? {
            top: hl.top + hl.height + GAP,
            left,
            width: cardW,
            maxHeight: spaceBelow,
            overflowY: 'auto',
          }
        : {
            bottom: vh - hl.top + GAP,
            left,
            width: cardW,
            maxHeight: spaceAbove,
            overflowY: 'auto',
          }
    } else {
      placement = 'bottom'
      cardStyle = {
        bottom: 12,
        left: (vw - cardW) / 2,
        width: cardW,
        maxHeight: Math.round(vh * 0.55),
        overflowY: 'auto',
      }
    }
  }

  const arrowX = Math.min(Math.max(hl.left + hl.width / 2, 28), vw - 28)

  return (
    <div className="tutorialOverlay" onClick={onClose}>
      <div
        className={`tutorialSpotlight${rect ? '' : ' is-empty'}`}
        style={{ top: hl.top, left: hl.left, width: hl.width, height: hl.height }}
      />
      {rect && placement !== 'center' && placement !== 'bottom' && (
        <div
          className={`tutorialArrow tutorialArrow--${placement}`}
          style={{
            left: arrowX,
            top: placement === 'below' ? hl.top + hl.height + 2 : hl.top - 2,
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5" />
            <path d="m5 12 7-7 7 7" />
          </svg>
        </div>
      )}
      <div
        ref={cardRef}
        className="tutorialCard"
        role="dialog"
        aria-modal="true"
        aria-label="使い方チュートリアル"
        tabIndex={-1}
        style={cardStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="tutorialClose" onClick={onClose} aria-label="閉じる">
          ×
        </button>
        <div className="tutorialCard__inner" key={step}>
          <h2 className="tutorialCard__title">
            {step > 0 ? `${step}. ${current.title}` : current.title}
          </h2>
          <p className="tutorialCard__body">{current.body}</p>
        </div>
        <div className="tutorialDots" role="tablist" aria-label="ガイドのステップ">
          {steps.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === step}
              className={`tutorialDot${i === step ? ' is-active' : ''}`}
              onClick={() => onStepChange(i)}
              aria-label={`ステップ${i + 1}`}
            />
          ))}
        </div>
        <div className="tutorialActions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            スキップ
          </button>
          <div className="tutorialActions__nav">
            {step > 0 && (
              <button type="button" className="btn btn--sm" onClick={() => onStepChange(step - 1)}>
                戻る
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => (isLast ? onClose() : onStepChange(step + 1))}
            >
              {isLast ? 'はじめる' : '次へ'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

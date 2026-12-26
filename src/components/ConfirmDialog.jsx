import { useEffect, useRef } from 'react'

/**
 * ブラウザ標準 window.confirm() の代わりに使う統一確認ダイアログ。
 * 危険操作（danger: true）では誤操作防止のため「キャンセル」に初期フォーカスする。
 */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = '実行する',
  cancelLabel = 'キャンセル',
  danger = false,
  overlayClassName = '',
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null)
  const confirmRef = useRef(null)

  useEffect(() => {
    const prevFocus = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (danger) cancelRef.current?.focus()
    else confirmRef.current?.focus()

    const onKey = (e) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus()
      }
    }
  }, [danger, onCancel])

  return (
    <div className={`modalOverlay${overlayClassName ? ` ${overlayClassName}` : ''}`} onClick={onCancel}>
      <div
        className="modalDialog modalDialog--confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modalHead">
          <h3 id="confirm-dialog-title">{title}</h3>
          <button type="button" className="modalClose" onClick={onCancel} aria-label="閉じる">×</button>
        </div>
        <div className="modalBody">
          <p className="confirmMessage">{message}</p>
          <div className="confirmActions">
            <button ref={cancelRef} type="button" className="btn btn--ghost" onClick={onCancel}>
              {cancelLabel}
            </button>
            <button
              ref={confirmRef}
              type="button"
              className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

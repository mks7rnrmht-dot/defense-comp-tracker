import { useEffect } from 'react'

export default function AboutModal({ onClose }) {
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
        aria-labelledby="about-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modalHead">
          <h3 id="about-modal-title">このツールについて</h3>
          <button type="button" className="modalClose" onClick={onClose} aria-label="閉じる">×</button>
        </div>

        <div className="modalBody">
          <p className="modalText">
            「戦術対抗戦 編成記録ツール」は、『ブルーアーカイブ』のファンが制作した非公式のファンメイドツールです。
            Yostar／NEXON Games その他権利者とは一切関係がなく、承認・後援を受けたものではありません。
          </p>

          <section className="aboutSection">
            <h4 className="aboutSection__title">保存先とバックアップ</h4>
            <p className="modalText">
              入力した対戦記録・備考・自分の編成は、お使いのブラウザ内（localStorage）にのみ保存されます。
              外部サーバーへの送信は行われず、別の端末やブラウザとは自動で同期されません。
            </p>
            <p className="modalText">
              機種変更やブラウザのデータ消去に備え、ヘッダーの「バックアップ」から定期的にJSONファイルでエクスポートしてください。
            </p>
          </section>

          <section className="aboutSection">
            <h4 className="aboutSection__title">権利表記・免責事項</h4>
            <ul className="aboutList">
              <li>
                『ブルーアーカイブ』および関連するキャラクター名・画像等の著作権・商標権その他の知的財産権は、各権利者に帰属します。
              </li>
              <li>
                本ツールの利用により生じた損害（ブラウザのデータ消失等を含む）について、制作者は責任を負いません。
              </li>
              <li>
                ツールの内容は予告なく変更・停止・終了する場合があります。
              </li>
            </ul>
          </section>

          <div className="aboutFooter">
            <div className="aboutFooter__links">
              <a href="https://kivotact.com/" target="_blank" rel="noopener noreferrer" className="moveLink">
                Kivotact ツール一覧 ↗
              </a>
              <a href="https://ba-timeline.kivotact.com/" target="_blank" rel="noopener noreferrer" className="moveLink">
                ブルアカTLメーカー ↗
              </a>
            </div>
            <button type="button" className="btn btn--primary" onClick={onClose}>
              閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

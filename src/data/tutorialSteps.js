export const TUTORIAL_SEEN_KEY = 'defenseCompTutorialSeen'

export function isTutorialSeen() {
  try {
    return Boolean(localStorage.getItem(TUTORIAL_SEEN_KEY))
  } catch {
    return false
  }
}

export function markTutorialSeen() {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, '1')
  } catch {
    // プライベートモード等で保存できなくても動作を継続する
  }
}

export const TUTORIAL_STEPS = [
  {
    selector: null,
    title: '戦術対抗戦 編成記録ツールへようこそ',
    body:
      '防衛・攻撃の編成を記録し、採用率や勝率を自動で集計できるツールです。\n' +
      'このガイド中はサンプル画面を表示しているため、あなたの保存データには影響しません。',
  },
  {
    selector: '[data-tour="mode-switch"]',
    title: '防衛ログと攻撃ログの切り替え',
    body:
      '「防衛ログ」では相手の攻撃編成、「攻撃ログ」では相手の防衛編成を記録・集計します。\n' +
      'まずは記録したい側を選んでから使います。',
  },
  {
    selector: '[data-tour="entry-teams"]',
    title: '編成の入力とプリセット活用',
    body:
      '各枠をクリックして生徒を選べます。検索欄では ↑↓ と Enter / Tab で連続入力でき、自分の編成は次回へ自動で引き継がれます。\n' +
      '自分編成欄の「プリセット」からよく使う編成を保存し、1クリックで呼び出すこともできます。',
  },
  {
    selector: '[data-tour="jump-bar"]',
    title: 'ショートカットバーで各項目へ即移動',
    body:
      '入力・概要・使用キャラ・配置別・SPペア・自分編成・相手別・履歴を1ページにまとめています。\n' +
      'ボタン1つで各項目へ移動でき、履歴の件数や絞り込み中の状態もここで確認できます。',
  },
  {
    selector: '[data-tour="summary-filter"]',
    title: '連動絞り込みと多角的な集計',
    body:
      '結果・相手名・生徒で絞り込むと、すべての集計パネルと履歴がまとめて連動します。\n' +
      '表の中の生徒名や相手名をクリックしても、その条件ですぐに絞り込めます。',
  },
  {
    selector: '[data-tour="history-section"]',
    title: '履歴からの素早い操作',
    body:
      '勝敗バッジはクリック（タップ）するだけで「未記録 → Win → Lose」と切り替えられます。\n' +
      '「複製」を押すと相手の編成だけを入力欄へコピーできるため、同じ相手との再戦も手軽に記録できます。',
  },
  {
    selector: '[data-tour="header-tools"]',
    title: '元に戻す・バックアップ・引き継ぎ',
    body:
      '誤って削除・変更しても「↩ / ↪」（Ctrl+Z / Ctrl+Y）で元に戻せます。\n' +
      'データはブラウザ内のみに保存されるため、定期的なバックアップをおすすめします。このガイドはタイトル横の「？」からいつでも見直せます。',
  },
]

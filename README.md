# 戦術対抗戦 編成記録ツール

ブルーアーカイブ「戦術対抗戦」の対戦編成を記録・集計するツールです（React 19 + Vite 6）。
サーバーを持たない完全な静的サイトとして動作し、データはブラウザの `localStorage` にのみ保存されます。

- 本番 URL: https://defence-tracker.kivotact.com/
- 旧 URL: https://defense-comp-tracker.vercel.app/（引き継ぎ画面あり）

## 主な機能

- **2モード切り替え**
  - **防衛ログ（相手の攻撃編成）**: 自分が防衛側。相手＝攻撃編成（A1〜A4 / SP）、自分＝防衛編成（D1〜D4 / SP）
  - **攻撃ログ（相手の防衛編成）**: 自分が攻撃側。相手＝防衛編成（D1〜D4 / SP）、自分＝攻撃編成（A1〜A4 / SP）
  - 相手と自分の編成をセットで 1 件として保存。自分の編成は既定値として次の新規入力に自動引き継ぎ
  - モードやデータソース（保存データ / サンプル）を切り替えると、集計パネルの展開・ソート状態はリセット
- **斜めキャラカード表示**
  - 6°傾きの斜めカード＋カード台紙＋横長ポートレートで編成を一覧表示。属性カラー・役割カラー（STRIKER / SPECIAL）で視認性を確保
  - ポートレート取得失敗時はアイコン画像 → テキストへ段階的にフォールバック
- **編成選択モーダル（検索・キーボード連続入力）**
  - 固定 6 枠（STRIKER 4 枠 / SPECIAL 2 枠）をまとめて操作可能
  - ひらがな・カタカナ・漢字・衣装読みによる検索に対応（例：「みずぎ」「しろこ」「しょうがつ」）
  - `↑` / `↓` ＋ `Enter` または `Tab` で候補を確定し、次の空き枠へ自動で移動（6 枠連続入力対応）
  - 同編成内の既存キャラを選ぶと自動で枠を入れ替え、未登録の生徒は手入力で追加可能
- **入力フォーム補助**
  - テキスト入力・備考欄で `Cmd/Ctrl + Enter`（IME 変換中を除く）による保存に対応
  - 現在モードが「防衛側（相手の攻撃編成を記録）」か「攻撃側（相手の防衛編成を記録）」かを入力欄付近に表示
- **グローバル絞り込み連動集計**
  - 勝敗（すべて / Win / Lose / 未記録）・相手（選択または名前検索）・生徒フィルタを、KPI 概要・全集計テーブル・対戦履歴に一括連動
- **集計パネル**
  - **KPI 概要**: 対象試合数・勝敗内訳・勝率（勝敗あり試合のみ）・相手の最多採用 ST / SP・最多遭遇の相手
  - **使用キャラ集計（相手 / 自分）**: すべて / ST / SP 切替、回数順・勝率高・勝率低のソート、採用率・比率バー・勝率表示
  - **ポジション別使用キャラ集計**: ST 4 枠は位置別、SP は 2 枠を「SP」列にまとめて集計（12 件超で開閉）
  - **SP ペア集計**: 左右区別なし・SP 2 枠が揃った記録のみ対象（ソート対応）
  - **自分の編成別勝率ランキング**: ST 4 枠は順序区別、SP 2 枠は左右区別なしで合算（ソート対応）
  - **相手別プロファイル**: 遭遇数・勝敗・勝率・主力キャラ最大 4 名をカード表示（クリックで絞り込み＆履歴へ移動）
- **対戦履歴（PC テーブル / スマホカード対応）**
  - **30 件ページネーション**（前後移動＋省略記号付きページ番号）
  - **ワンクリック勝敗切替**: 結果ピル（`Win` / `Lose` / `未記録`）をクリックして `未記録 → Win → Lose → 未記録` と循環・即保存
  - **相手編成の複製**: 「複製」ボタンで編集モードに入らず、相手名と相手 6 枠のみ新規入力フォームへコピー（自分の編成既定値は維持、勝敗と備考はクリア）
  - **編集・削除**: 編集は入力フォームへ読み込んで上書き保存（既定値は上書きせず、ID・保存日時を維持）
- **バックアップ・旧 URL からの引き継ぎ**
  - JSON 形式でのエクスポート / インポート / 全データ削除（ブラウザ標準ダイアログは使わず専用モーダルで確認）。プリセットデータも JSON に含めて読み書き可能
  - 旧 URL（`defense-comp-tracker.vercel.app`）から新 URL（`defence-tracker.kivotact.com`）へのデータコピー・控え管理
- **Undo / Redo（元に戻す・やり直す）**
  - ヘッダーの「↩ / ↪」ボタンおよび `Ctrl+Z`（`⌘+Z`）/ `Ctrl+Y`（`⌘+Shift+Z`）で最大 100 手まで履歴を復元（文字入力中やモーダル表示中はブラウザ既定を優先）
  - 記録の追加・編集・削除・勝敗切替・備考更新・インポート・全削除・自分の編成変更に対応
- **編成プリセット管理**
  - 入力欄の「プリセット」ボタンから、よく使う 6 人編成を防衛用 / 攻撃用に分けて複数登録・検索・名前変更・複製・削除
  - 1 クリックで自分の編成または相手側へ反映でき、登録後に専用モーダルで 6 枠を直接編集可能
- **使い方チュートリアルツアー**
  - 初回訪問時またはタイトル横の「？」ボタンから、画面各部をハイライトして案内する全 7 ステップのガイドを表示（ガイド中はサンプル画面を表示するため保存データに影響なし）
- **エラー画面保護（ErrorBoundary）**
  - 予期しない描画エラーが発生しても真っ暗にせず、保存済みデータがブラウザに残っている旨と再読み込みボタンを表示
- **このツールについて**
  - フッターから開ける案内モーダル（非公式ツール表記・保存先とサーバー送信なしの案内・権利帰属表記）

## ローカル開発・テスト・ビルド手順

```sh
npm install
npm run dev      # http://localhost:3777（vite.config.js でポート固定）
npm test         # Vitest 単体テスト（単発実行）
npm run lint     # ESLint
npm run build    # 本番ビルド（dist/ に出力）
npm run preview  # ビルド結果を http://localhost:3777 で確認
```

- 開発・プレビュー時は `vite.config.js` のミドルウェアが隣接フォルダ `../ba-timeline/public/` から `/characters.json`・`/characters/`・`/portraits/` を透過配信します。
- 本番ビルド時は `https://ba-timeline.kivotact.com` から生徒一覧と画像を参照します。
- 書体ファイル（`/fonts/`）とカード台紙（`/ui/Card_Bg.webp`）は本リポジトリの `public/` に同梱しています。

## Vercel デプロイ

`vercel.json` で以下の設定を定義済みです。

- `buildCommand`: `npm run build`
- `outputDirectory`: `dist`
- `cleanUrls`: `true`
- `/ui/(.*)` に対する `X-Robots-Tag: noai, noimageai` ヘッダー

GitHub リポジトリを Vercel に Import すれば追加設定なしでビルド・公開できます。

## データ保存先と互換性

- 保存先は **ブラウザの `localStorage` のみ**（サーバー送信なし）。
  - `defenseCompRecords`: 対戦履歴配列
  - `defenseCompMyTeams`: 自分の編成既定値（`{ defense, attack }`）
  - `defenseCompPresets`: 編成プリセット配列（移行スクリプト対象外・独立管理）
  - `defenseCompTutorialSeen`: チュートリアル既読フラグ
  - 移行関連キー: `kivotact-moved-v1` / `kivotact-before-move-v1` / `kivotact-move-banner-dismissed-v1`
  - 端末・ブラウザが変わるとデータは引き継がれないため、バックアップ画面から定期的な JSON エクスポートを推奨します。
- **保存形式の互換性**
  - v2 では各編成を長さ 6 の固定枠配列（0〜3: STRIKER、4〜5: SPECIAL、空き枠は `""`）で保存します。
  - `kind` の無い旧記録は `oppAttack`（防衛ログ）として扱います。
  - 長さ 6 未満の短縮配列データは、生徒役割情報の読み込み前に上書き破損しないよう `_legacyRaw` で保護し、役割情報が揃ってから SP を 4〜5 枠へ再配置します。
  - JSON インポートは `{ records, myTeamDefaults }`・`{ records, myTeams }`・配列形式のいずれにも対応し、既存と同一 ID の記録はスキップします。
  - 片側が空の `myTeamDefaults` を取り込んでも既存の既定値は消去しません。
- **旧 URL からの引き継ぎ**
  - `public/move.js` がアプリ本体（`src/main.jsx`）より先に実行され、`defenseCompRecords` と `defenseCompMyTeams` を検証・コピー・控え管理します。
  - 移行画面（`window.kivotactMoving === true`）表示中はアプリ本体の描画およびダーク `color-scheme` の適用を抑止します。

## ファイル構成

```text
defense-comp-tracker/
├── index.html                      # エントリ HTML（OGP・/move.js 先行読み込み）
├── package.json                    # 依存関係・npm scripts（dev/build/preview/lint/test）
├── vite.config.js                  # Vite 設定（ポート 3777・開発時アセット透過配信）
├── vercel.json                     # Vercel ビルド・配信ヘッダー設定
├── eslint.config.js                # ESLint 設定
├── public/
│   ├── move.js                     # 旧 URL からのデータ引き継ぎ・控え管理スクリプト
│   ├── fonts/                      # 同梱 Web フォント（woff2 10 種 + OFL.txt）
│   ├── ui/Card_Bg.webp             # 斜めカード台紙画像
│   ├── favicon.ico / apple-touch-icon.png / ogp.png
│   └── robots.txt / sitemap.xml
└── src/
    ├── main.jsx                    # React マウント（移行中は描画スキップ）
    ├── App.jsx                     # 全体状態管理・モード切替・保存連携・レイアウト
    ├── components/
    │   ├── AboutModal.jsx          # このツールについてモーダル
    │   ├── AnalyticsView.jsx       # KPI・使用キャラ・配置別・SPペア・自分編成・相手別集計
    │   ├── BackupModal.jsx         # エクスポート / インポート / 削除 / 引き継ぎ案内モーダル
    │   ├── CharCard.jsx            # 斜めキャラカード（段階フォールバック付き）
    │   ├── ConfirmDialog.jsx       # 削除等のカスタム確認ダイアログ
    │   ├── EntryForm.jsx           # 対戦記録入力フォーム（Cmd/Ctrl+Enter 保存・プリセット起動対応）
    │   ├── ErrorBoundary.jsx       # 予期しないエラー時の復旧画面
    │   ├── HistorySection.jsx      # 履歴一覧（PC テーブル / スマホカード / 30 件分割）
    │   ├── MigrationBanner.jsx     # 旧 URL 引き継ぎ・控え確認バナー
    │   ├── PartySelectorModal.jsx  # 6 枠編成選択モーダル（検索・連続入力対応）
    │   ├── PresetManagerModal.jsx  # 編成プリセット管理モーダル（登録・分類・検索・反映）
    │   └── TutorialTour.jsx        # スポットライト付きチュートリアルツアー
    ├── data/
    │   ├── characterReadings.js    # ひらがな・衣装読み辞書
    │   ├── sampleRecords.js        # 開発時・ガイド表示用サンプルデータ
    │   ├── skillCards.json         # 生徒ポートレートID・属性対応表
    │   └── tutorialSteps.js        # チュートリアル手順・既読管理
    ├── lib/
    │   ├── analytics.js            # 集計・絞り込み・ソート純粋関数
    │   ├── attributes.js           # 属性ラベル・配色定義
    │   ├── charLookup.js           # 生徒情報・別名解決・役割判定
    │   ├── historyStack.js         # Undo / Redo 履歴スタック（最大 100 手）
    │   ├── kana.js                 # 表記正規化・かな/読み一致検索
    │   ├── migration.js            # オリジン判定・引き継ぎバナー制御
    │   ├── pagination.js           # 30 件ページネーション計算
    │   ├── presets.js              # 編成プリセット永続化・互換・マージ
    │   ├── storage.js              # localStorage 読み書き・旧形式互換・マージ
    │   └── __tests__/
    │       ├── features.test.js    # Undo/Redo・プリセット・チュートリアルデータテスト
    │       ├── tracker.test.js     # 各 lib モジュールの単体テスト
    │       └── moveCompat.test.js  # move.js 互換・同梱アセット整合テスト
    └── styles/
        ├── themes.css              # ダークテーマトークン（アプリ本体のみ color-scheme 適用）
        ├── app.css                 # レイアウト・カード・モーダル・レスポンシブ定義
        ├── gameFonts.css           # 英数字・記号・フォールバック書体 @font-face
        └── gameFontsJp.css         # 和文書体 @font-face
```

# タロットキングダム卓上戦：共有用ソース

- 対象: ブラウザ版のゲーム本体。大会用ルールページだけのコピーではありません。
- 収録版: 本番 v185 を土台にした、未公開の JP 候補版。コミット `d81b09ca7b94c94c960cd57af32a6ad3ac357b9c`。
- 収録: ゲーム画面、対戦ロジック、ルール、CPU、オンライン対戦、レイド、JP、DB のスキーマと変更手順、テスト、依存関係の定義。ゲーム画面は `public/tarot-kingdom-table.html` から始まります。
- 非収録: 認証情報、実プレイヤーの記録や本番データ、デプロイ用メタデータ、Git 履歴、外部ライブラリの実体、画像・動画・音声などのバイナリ素材。素材を使う動作テストには、別途素材が必要です。既存環境や本番を操作するためのファイルではありません。

| 見たい箇所 | ファイル |
|---|---|
| カード判定・役・進行 | `public/js/kingdomTable/rules.js` と `match.js` |
| 卓のUI・音・オンライン接続 | `public/js/kingdomTable/ui.js`、`sfx.js`、`bgm.js`、`online.js` |
| サーバー側の対戦進行とAPI | `server/game.mjs`、`server/api.mjs` |
| レイドのJP抽選・加算・勝者確定 | `server/raid-competition.mjs` |
| JP時の距離・接近停止 | `server/raid-clock.mjs` |
| JPの画面側の状態管理・現候補のカットイン | `public/js/kingdomTable/raidJackpotPresentation.js`、`raidJackpotCinema.js`、`public/css/kt-jackpot-cinema.css` |
| JPや4人レイドの検証 | `tests/raid-jp-*.test.mjs`、`tests/raid-competition.test.mjs`、`tests/raid-four-browsers.mjs` |

元の開発者向け説明: [DEVELOPMENT.md](DEVELOPMENT.md)


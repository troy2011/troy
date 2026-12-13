# 卓上戦の共有範囲

Sites の本番ソースを共有部分の正本とし、TROY の `public/tabletop-v65/` に確認済みの共有ファイルだけを反映します。初回の統一元は Sites v217 (`27bf66734b75538df6c4fa16cdefecac1d45cbeb`) です。サイト全体や接続処理は同期しません。

- TROY 側の更新は、公開済み Sites コミットを指定して共有リスト内のファイルを移し、CPU 練習とチュートリアルを確認してから反映します。
- `--export-sites` は比較用の書き出しです。古い TROY から新しい Sites への上書きには使いません。
- `node scripts/tabletop-shared.cjs --verify-sites <Sitesの作業フォルダ>` は、一覧の全ファイルをバイト単位で照合します。LF改行を保ち、場札CSSの相対素材や共通JSの静的な依存も一覧に含めます。
- HTMLの `data-tabletop-host` と各入口のアダプターが一致した場合のみ、同じ `resolveTableHost` が接続を渡します。TROYのローカル実装とSitesのオンライン実装は別ファイルに残り、認証や認可を変更しません。
- 手札の操作、役の判定、得点・CPU・チュートリアルのシナリオは共有済みです。メニュー、アバターや履歴、音楽・歓声の配信、および入口と一体になっている画面コードはまだこの同期範囲に含めません。

### Rule-prop assets and lifecycle

Both entry points now resolve the same relative material directories and use the same render, reveal, flash, and teardown implementation. Sites queues the reveal until an online card lands; TROY can reveal an immediately settled local state using the common fade. The host still controls whether a fresh event is audible and has its own mixer. A lock cue selects the first recognized suit when more than one is present; invalid events are silent.

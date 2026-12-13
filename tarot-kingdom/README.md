# タロットキングダム

TROYから独立した、海賊タロット78枚の3〜4人用カードゲーム。
主ボタンのCPU対戦はレート戦で、オンライン対戦と共通のレートを全局終了時、またはCPU戦の降参時にD1へ保存する。
明示的な「練習（レート変動なし）」はブラウザ内で動作する。ログインから戻るとCPU戦の人数を引き継いで開始し、参加中の部屋があれば同じ対戦を再開する。
オンライン対戦・CPUレート戦はSitesの本人性とD1を使用する。
TROY、LINE、PlayFab、Firebaseや元リポジトリへの実行時依存はない。

## 起動と試験

Node.js 22.13以上。`npm ci`、`npm run db:generate`、`npm run build`。
初回ローカルD1へ `drizzle/0000_zippy_whirlwind.sql` を適用してから `npm start -- --port 44316`。
ローカルD1コマンドは `node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_zippy_whirlwind.sql`。
`npm test` はカード規則、CPU、レートとAPIのSQLiteトランザクション試験。
`npm run test:table` は匿名練習・表示・手札並べ替えのPlaywright試験。
`npm run test:browser` は起動中のローカルWorkerで3人／4人を別contextとして操作し、実D1、再読込、清算とレートを確認する。
ブラウザ試験の本人性fixtureは127.0.0.1だけに送信し、本番へ偽装用の経路は設けない。

## 正本とAPI

D1 `rooms.state` に完全な山札と各人の手札を保存し、`server/game.mjs` が合法手と乱数を決定する。
クライアントへは本人の手札、他人の枚数、公開された場・墓地・除外札だけを返す。局終了時には残り札を公開する。
`profiles` が独立Siteのレートの正本。初期1000、K32、最終チップを相手ごとに比較した平均結果で更新する。
ソロCPUレート戦では、思考強度（校正済み870〜1140）は従来どおり。精算用のCPUレートだけをプレイヤー近辺（最大±60）から各対戦の開始時に抽選して固定する。対人・混成卓、進行中の部屋と確定済みのレートは変更しない。
レート・対戦履歴をTROYへ二重書込しない。ブラウザの勝敗・スコア申告は受け付けない。

GET `/api/me`、GET `/api/rating-leaderboard`、POST `/api/rooms`、GET `/api/rooms/:code`。
POST `/api/rooms/:code/join|start|action|tick|next|leave|rematch`。
更新にはSites本人性、同一Origin、参加資格、revision、actionIdが必要。
部屋更新はrevisionによるCAS。操作記録・レート・参加中ロックを同じD1 batchトランザクションへ入れる。
従属SQLはすべてその更新のmutation IDでガードし、CAS競合時に副作用を残さない。
失敗途中はrollback、通信応答だけ失われた場合は同じactionIdで再試行できる。レート結果は部屋＋ユーザーの一意キーで一度だけ保存する。
1アカウント1対戦。待合室の退出／キャンセル、全局終了、または自分とCPUだけの対戦を降参した時に参加ロックを解除する。
対人戦の結果で全員が「同じメンバーで連戦」を選ぶと、新しい試合へ自動で移動する。混成卓は人だけが同意し、CPU枠を引き継ぐ。チップは初期値に戻り、レートは直前の精算後の値で開始。新規ルーム行・参加ロック・旧試合の遷移先は同一batch。再送や競合による二重作成・精算を防ぎ、他の部屋に移った人を強制的に連れ戻さない。

Sitesが注入する `oai-authenticated-user-id` を所有者キーに使い、メールは他人へ返さない。
ログインはSitesの `/signin-with-chatgpt` に任せる。匿名は練習のみ、オンラインとレート保存にはログインが必要。
対人戦の手番は60秒。CPU練習・CPUレート戦ではプレイヤーの手番や特殊効果の選択に時間制限はない。CPU自身の手番は従来どおり短い待機後に進む。参加者のpollをきっかけにサーバー時刻で代行し、全員が閉じている間は保存された状態で待機する。
同じアカウントと部屋URLで復帰できる。観戦・未ログインでのランキング閲覧・自動マッチングは含まない。
レートランキングはレート戦の記録があるアカウントの上位100人を表示する。D1に残る試合前後の値と現行レートの最大値を読み取り、同点は同順位とする。履歴が残っていない場合は現行レートのみを基準にする。表示するのは対戦名・装備済みアバター・最高値・順位だけで、新しいDB列やレート更新は不要。

## 配備・互換性

`.openai/hosting.json` のSite IDを保ち、D1 bindingはDB。Drizzle migrationを配備時に適用する。リクエスト内でDDLを実行しない。
ソース・ビルドを一致させてSitesのsource helperでpush/packageし、保存版を配備する。
初回テーブルを追加するだけなので既存TROYデータの移行はない。rollbackはSitesの保存版へ戻し、D1テーブルは削除しない。
規則: 同数字はワンド←カップ←ソード←ペンタクル←ワンド、大札は同数字へ返せる。空場の最後の制限大札は+1翻。World5翻／call4翻。

## アバターコイン報酬

正常に完了したオンライン対戦の参加者に、最終精算後の保有コイン100枚につきアバターコイン1枚を付与する（端数切り捨て）。CPU席・練習・途中退出は対象外。既に完了した対戦は再計算しない。
新しい受領記録には追加マイグレーション `0003_avatar_chip_rewards.sql` を使う。従来の固定額受領記録とウォレット残高は変更しない。受領記録と残高加算は対戦の最終精算と同じD1バッチで一度だけ確定する。

## ロイヤルストレートフラッシュ

同じスートの11・12・13・14・Aが成立条件。通常10翻、コール9翻。通常のストレートフラッシュとファイブカードより上。
保存済みの役IDとAPI/DB schemaは維持し、rank6・tb[0]=15から新役を導出する。過去の同じ組合せも新名称・10翻で扱い、CPU、表示、比較と清算は共通helperを使用する。
旧版へ戻す場合も保存役は従来のストレートフラッシュとして読めるため、DBの書き換えは不要。TROYアプリへの追加変更は含まない。

## 小札12の複数枚出し

小札12を含む1〜3枚の通常出しが最後まで残り、全員のパスで場が流れると、手札を1枚だけ除外できる。2枚出し・3枚出しでも除外枚数は1枚。最後の1枚も除外して上がれ、除外しない選択も可能。大札12も対象。5枚役・コールには適用しない。保存・API・DB schemaは変更せず、新しく出す小札12へ適用する。

## 切札（最終札ボーナス）

大アルカナ0〜21のすべてが対象。最後の1枚を通常出しとして合法に出して上がると、場の有無にかかわらず+1翻。加算は1翻だけ。複数枚出し・5枚役・コールは対象外。場札の専用条件や枚数、8、A、ロック、11バックの制限は従来どおり。
既存のlastCardHanに0/1を記録し、API/DB schemaは変更しない。終了済みの局は記録済みの値を使い、清算・レートを再計算しない。rollback時も保存データを書き換える必要はない。

## 墓地回収中の手札確認

回収画面では現在の手札を固定表示し、墓地の候補だけをスクロールする。手札の札は拡大確認用で、回収要求を送らない。候補の選択と回収しない操作は従来のAPIを使用する。再接続や時間切れで回収段階が終わった場合は古い回収画面を閉じる。ルール・認証・API・DB schemaの変更はない。

## 上がり札の確認

上がり後は場の最後の札を最低3秒表示し、演出がある場合は完了を待ってから結果画面を開く。CPUレート戦・オンライン対戦・練習対戦で共通。高速モード・動きを減らす設定でも確認時間を維持する。結果にも「上がり札」を表示し、タップして拡大できる。表示待ちは同じ局の通信更新で延長せず、次局やロビーへの移動で取り消す。サーバーの精算・レート更新・次局APIは変更しない。

## CPUの回収・除外判断

審判の回収では、見送れば次の手で上がれる場合は回収しない。回収するCPUは、従来選んでいた候補を追加しても、同数字の組と5枚役で出し切る最小手数の見積もりが増えない場合にだけ回収する。小札12の除外で残り2枚が大札と小札なら、小札を除外して大札の切札+1翻を残す。CPUレート戦・オンラインのCPU/時間切れ代行・練習は同じAIを使用する。ゲーム規則、翻、レート計算、API/DB schemaは変更しない。過去の勝敗は再計算しない。rollbackはAIとクライアントの参照更新を戻すだけでよい。

## 小札Aへの同色大札の返し

通常時、小札Aの1枚場にはソードA→大札16、カップA→17、ペンタクルA→18、ワンドA→19の対応で返せる。悪魔にはAが勝ち、11バック中は逆に悪魔がAに勝つ。11バック中、小札Aの1枚場には魔術師（1）など数字の小さい大札でも返せる。枚数・8カット・ロックの制限は引き続き適用する。場の案内も同じ対応を表示する。CPU・練習・サーバー判定は共通ルールを使う。保存済みの勝敗・翻は再計算せず、API/DB schemaの変更はない。rollbackはルールと参照バージョンを戻せばよい。

## CPU戦の途中終了と友人戦への切替

対戦画面の「CPU戦を終了」から降参を確認できる。CPUレート戦は、チップの途中順位にかかわらずCPU全員への敗北（actual=0）として既存のレート計算を適用し、対戦数を1増やす。練習はレート変動なしで終了する。回収画面・局間の結果からも終了でき、キャンセル時は現在の段階に戻る。終了後はプロフィールを読み直し、友人の部屋を作成・参加できる。

APIは既存のPOST /api/rooms/:code/leaveを使用。認証・Origin・参加資格・revision・actionIdの検証後、sole human ownerと残り全員CPUをサーバーで確認する。対人・混成対戦の途中退出は従来どおり不可。降参結果・rating_results・profiles・active_players解除は既存のmutationガード付きD1 batchで一括確定し、再送・競合で二重精算しない。終了済みCPU戦の退出は追加の敗北にしない。

rooms.stateに任意のforfeited booleanを追加し、既存status=cancelledで終了する。resultsは本人の敗北レート結果とCPUのnullを保持する。DTOはforfeitedを追加、leave成功／再送応答はleft:trueに本人のratingResultを添える。既存列・API path/bodyは変更せず、DB migration不要。旧データではflagなしをfalseとして扱い、旧クライアントもcancelledを見てロビーへ戻る。rollback時も確定済みレートは維持し、データを書き換えない。

## 配札上がり

createRoundの最初の8枚に限り、numberKeyがすべて異なりnumの偶奇が一致すれば即上がりにする。0は偶数、Aは奇数で、大札1・15とは既存のnumberKeyどおり別扱い。複数成立は親からの手番順。場札をめくる前に判定し、最初の場札の効果は発動しない。勝者の8枚はhandに残して証拠表示し、配札上がりの合計は5翻、親なら6翻で、上がり1翻の重複・切札翻は付けない。敗者Aと敗者の親加算は既存どおり精算する。引く・回収などの途中手札では判定しない。

round.openingWinに任意のeven/oddフラグを追加し、既存のphase=over・winnerで終了する。通常局はnull。dealイベントとwin.openingWinは表示用で、カードの正本はplayers.handのまま。旧クライアントは未知のdealを無視してwinを表示できる。開始・次局・通常アクションの精算をserver/game.mjsのfinishRoundへまとめ、配札だけで試合終了した場合も既存D1 batchで勝敗・レート・参加解除を一度だけ確定する。match.rules.openingWinHan=5を新規試合に保存し、旧試合の未精算局でも未定義なら5を使う。精算済みのlastResultとチップ・レートは変更せず、翻表示にも保存済みwinnerHanを使う。API path/bodyやDB列の変更・migrationはなく、過去の配札や結果は再評価しない。rollbackは保存版へ戻せばよく、確定済みの精算を変更しない。

## 数字の部屋コード

新しく作る部屋のcodeは0〜9による6桁の文字列。先頭0を保持し、既存のrooms/active_players/actions/rating_resultsのTEXTキーをそのまま使用する。新規コードは既存行と衝突すれば最大12回再発行し、同時作成の一意制約競合でも既存部屋を上書きしない。既存の6文字英数字コードはサーバー・入力・招待URLで引き続き受け付ける。API path/bodyとDB列の変更・migrationはない。rollbackでも0・1を含む6桁コードを読めるCODE判定を維持する必要があるため、古い保存版へ単純に戻さず互換判定を残した版を配備する。コードを数値へ変換したり、旧キーを書き換えたりしない。


## 死神・悪魔と除外上がり（v15〜16の履歴）

通常出しに小札12を含め、返されず全員のパスで場を流した本人は、手札を任意で1枚だけ除外できる。死神13は通常出しした直後に、残った手札の小札11〜14だけを任意で1枚除外する。死神は場を流さず、選択・見送り後は次の人へ進む。対象札がなければ選択を挟まない。どちらも複数枚出しでも除外は1枚、最後の1枚も上がりとして扱い、切札翻は付けない。最初の場札と5枚役・コールでは発動しない。

悪魔15の通常出しが最後の場札として全員のパスを受けた場合は、既存round.hanへ1翻を加える。任意のround.devilHan配列は内訳表示用で、合計の正本はround.han。旧局では未定義を0扱いにし、加点時に初期化する。devilイベントは表示用の新種別で、旧クライアントは無視できる。最後の1枚の悪魔による直接上がりは場流し加点の対象外で、既存の切札1翻だけを付ける。

除外上がりでは既存phase=over・winnerを使い、lastPlayにtype=trashとcardsを保存して上がり札の表示を行う。カードの正本はplayers.exiledのまま。DTOはdevilHanの席順も変換し、最終除外札は公開済みカードのみを含める。CPUは死神では小札11〜14だけを候補にし、最後の対象札は除外して上がる。ナイトの除外では、最後の大札を見送って通常出しの切札加点を取る。API path/body・DB列・認証・レート式の変更やmigrationは不要。サーバーの既存精算とmutation付きD1 batchを使い、再送・失敗途中の再試行で二重精算しない。過去の結果は再計算せず、rollbackでも確定済みチップ・レートを保持する。

死神の即時選択は既存phase=trashを使い、任意のtrashKind=deathで小札11〜14の制限と次席への復帰を区別する。ナイトはtrashKind=knight、未定義の旧除外フェーズも従来のナイト方式で完了する。API・DB列・migrationは変更せず、サーバーが対象・手番・勝利を検証する。確定済みの結果は変更しない。rollback時は、進行中のtrashKind=deathに対する対象制限と復帰処理を維持した版を使う。
強いCPUは、死神でコートを除外すると完成済みの5枚役などを崩して必要な手数が増える場合、除外を見送る。

## ハイ系と大札効果（現行）

ハイストレート3翻（最大15以上、A2345は対象外）、ハイフラッシュ3翻（同スート小札4枚＋対応16〜19）、ハイフルハウス4翻（実物A3枚＋ペア）、ハイクワッド10翻（実物A4枚＋1）、ハイファイブカード15翻（実物A4枚＋悪魔15）、ハイワールド15翻（16,17,18,19,21）。ロイヤルストレートフラッシュの名称と10翻は維持。ハイ系は元の役の順位で数字比較し、コールは一律1翻減。ファイブカードよりストレートフラッシュを上位にしたが、通常役の翻数は従来どおり。保存rankは変えず、新規評価にhigh識別子を追加。旧保存役は旧得点のまま扱い、確定結果を再計算しない。

大札16〜21は単体の通常出しで本人が場を流すと1翻。21の即流しも対象で、最初の場札・役・直接上がりには付かない。round.hanを合計の正本とし、任意のmajorClearHan配列は内訳表示用。旧devilHanから初回加点時に引き継ぎ、DTOで席順を回す。majorClearイベントは公開表示用。

小札12で場を流すと手札1枚を除外できる。吊るされた男12で場を流すと、手札1枚を手札が最少の相手へ渡せる。同数なら今の手番方向で最も近い相手。どちらも最後の1枚で上がれる。旧trashKind=deathが選択中なら、旧版の選択と次席復帰を完了できる。

死神13を単体で出して場を流すと、各相手の最強小札11〜14を1枚ずつその相手の墓地に移す（場流し直前の11バックが有効。同数は手札順。手札が残り1枚の相手は除く）。
悪魔15は空の場にも出せ、大札流しの加点はない。単体で出して場を流した時、全員が手札1枚を選ぶか見送る。2人以上の選択は、現在の順番で次の参加者へ同時に移す。見送った相手の蓄積翻から1ずつ悪魔を出した人に移す（0翻・本人は対象外）。選択は完了まで非公開。オンラインの共通締切で無回答は見送り。既存の deathSwap 交換窓を流用し、保留中の旧交換には従来のルールを適用する。過去の確定結果は変更しない。

## CPUのテンポ

CPUの行動は各手番の開始時に一度決め、通常350ms・パス150ms後に実行する。サーバーの任意room.cpuPlanは非公開の行動予定で、turnAt・席・phase・イベント数を照合する。DTOには含めず、deadlineだけを返す。旧ルームに予定がなければ最初の手番は350msで判断し、以降の手番から予定を作る。クライアントのtick申告で期限を短縮できず、revision/CASとactionIdで多重進行を防ぐ。DB列・認証・得点・レート式は変えない。rollback時はcpuPlanを無視でき、確定結果を維持する。

CPUのdeadlineに合わせて通信を予約し、期限到来時はGETを挟まずtickを送る。人の手番・待合室は従来の1秒確認。練習も同じ350/150msで進み、高速練習は従来の60ms。演出は次の手番と並行し、上がり札を最低3秒残す処理は維持する。

## 引いた札の表示

手札の前後差分と本人のdraw/exchangeイベントで、新しく引いた1枚だけをNEW・白い縁取り・札名で示す。自動選択や重なり順の変更は行わない。選択・並べ替え中も札の印は維持し、次の本人の出札／パス／除外、対象札が手札を離れたとき、局切替・退出で消す。初回配札・再接続時の既存手札・他人のドローは対象外。新しい札のIDを共有イベントやAPIへ追加せず、サーバー側の規則・得点・保存形式は変えない。

## 運命の輪10の逆回り

大札10を含む通常出し、または配札時に大札10が最初の場札になった直後から、その局が終わるまで手番を逆回りにする。任意のround.direction=-1を保存・公開し、未定義または1は従来の向き。各局のcreateRoundで1へ初期化し、場流し・コール・節制では消さない。通常の進行・5のスキップ・パス済みの席の通過・空場の親渡し・旧死神選択の復帰は共通のnextSeatで方向を扱う。配札と配札上がりの優先順、局間の親移動は従来どおり。小札10・5枚役・コールは効果対象外で、直接上がりは既存どおり効果より先に処理する。

API path/bodyとDB列は変えず、既存rooms.state内にdirectionとreverseイベントを保存する。DTOの席順を回してもdirectionは変えない。クライアント申告で向きは変えられず、サーバーのカード処理だけで設定する。旧局は未定義を通常方向として読める。過去のイベントを遡って再適用せず、確定済みの結果は変更しない。逆回り中の局を保持してrollbackする場合はdirectionを扱える版を使う。

## チュートリアル

`tarot-kingdom-tutorial.html` は固定の配札と台本で主要ルールを5章に分けて体験させる。卓上戦の開始画面からリンクする。台本は `public/js/kingdomTable/tutorialScript.js` にあり、各手は本番と同じ `rules.js` の play/pass と `match.js` の精算で処理する。台本と違う操作は受け付けず、光る札とボタンで案内し直す。完了した章は端末のlocalStorageにだけ記録し、サーバー・API・DB・レートは使わない。ルールを変えたら `tests/tutorial-script.test.mjs` で台本が最後まで通ることと、各ルールのイベントが出ることを確かめる。チュートリアルの説明は節制14でロック・11バック・逆回り・審判の効果を解除する仕様に合わせているため、対応するルール更新と一緒に公開する。5枚役の一覧は、エレメンタルとハイエレメンタルに対応したルール更新が前提。

## Optional TROY Gold LINE entry (disabled unless configured)

Sites remains the only authority for Tarot rooms, play, ratings and the avatar wallet; TROY Gold points are not connected. Keep the Site public so the game and bridge entry can receive visits without a Sites login. Existing ChatGPT login remains the default. After an explicit TROY connection, the LINE account is selected for this browser until its connection expires or the player chooses to end it. There is deliberately no account or balance merge.

Set the names in `.env.example` using the Sites environment UI / native connector (never source). `TROY_AUTH_ORIGIN` is the exact HTTPS origin of the TROY app API and the browser form. Provision 43–128 base64url characters of random material for each key; share the bridge key between the two servers, but keep the distinct session key only on Sites. Deploy the extra Drizzle migration in the standard Sites package and confirm that troy_auth_grants exists before enabling LINE. Deploy the updated TROY authorization endpoint with the exact Sites origin before configuring the Sites environment. A missing or partial configuration leaves the public game ChatGPT-only. A production rollout should verify that the published host forwards anonymous custom-auth routes and response cookies, and test fresh sign-in on Android/iOS in normal browsers before offering LINE to players.

Protocol: Sites `/auth/troy/start` creates a short-lived browser state and forwards only public state to fixed `/api/tarot/authorize`; TROY posts the opaque code and state to `/auth/troy/callback` at the exact Sites origin. That route verifies TROY origin and serves a same-origin receipt form, allowing the transient Lax state cookie on `/auth/troy/complete`. Before handing off the browser, TROY sends an authenticated server POST to fixed Sites `/auth/troy/grants` with the state, SHA-256 code digest in base64url and stable opaque subject. Sites D1 stores each grant for up to 90 seconds of validity; client completion consumes it atomically. Expired rows are pruned on subsequent trusted issuance. No account credentials, raw LINE identifier or raw code are stored in the grants table. The browser never receives the keys or a provider access token. Logout only clears the local LINE connection. Existing match records carry the same application account identity namespace throughout a match; players should not switch identity while seated.

Local QA: `npm test`; then `npm run build` and `npm run test:table -- tests/troy-auth.spec.cjs tests/invite-entry.spec.cjs`. The browser fixture uses fake HTTPS origins and test identities plus a local packaged worker and ephemeral D1; it cannot validate hosted provider sessions or a real LINE login.

### ホームのニュース
ホームの帯は `GET /api/home-news` から文面を読み込み、再読み込みや表示中の定期取得で更新される。
`0033_home_news.sql` はニュース専用テーブルだけを追加する。未設定時は従来のクラーケン襲来待ちの告知を使用する。新規の公開ニュースは含めない。
管理画面は `/tarot-home-news-editor.html`。運用開始時に既存LINE連携で確認した管理者の主体を環境変数 `KT_HOME_NEWS_EDITOR_ID` に設定する（`troy:line:...`、表示名ではない）。未設定なら編集は無効。プレイヤーの変更・ブラウザとの連携有無を権限判定に使わない。
編集画面で日本語と英語を入力して保存、非表示、または自動告知に戻せる。日常の文面変更はコードの再公開を必要としない。

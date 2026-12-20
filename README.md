# fanart-extension

X / Bluesky の投稿の横に「🎨 登録」ボタンを出し、押すとユーザー名・ユーザーID・本文・画像URLを読み取って、NodeCG ([rtainjapan-layouts](https://github.com/RTAinJapan/rtainjapan-layouts)) のファンアート・ツイートに登録するブラウザ拡張機能。ダッシュボードの「ツイート」パネルへ手でコピーしていた作業の代わりになる。

Chrome / Edge 用 (Manifest V3)。ビルドは要らない。

登録先は rtainjapan-layouts の `POST /fan-art` API (仕様は rtainjapan-layouts の [`docs/fan-art-api.md`](https://github.com/RTAinJapan/rtainjapan-layouts/blob/master/docs/fan-art-api.md))。この API が入っていない rtainjapan-layouts では使えない。

## 使い方

### インストール (登録作業をする PC で一度だけ)

1. このリポジトリを clone するか、「Code」→「Download ZIP」で落として展開する
2. Chrome で `chrome://extensions` を開き、右上の「デベロッパー モード」をオンにする
3. 「パッケージ化されていない拡張機能を読み込む」で、このリポジトリのフォルダ (`manifest.json` のあるフォルダ) を選ぶ
4. 設定画面が開くので (開かなければ拡張機能のアイコンをクリック)、NodeCG の URL (例: `http://192.168.0.10:9090`) を入れて「保存して接続テスト」を押す
5. そのホストへのアクセス許可を求められるので許可する。「NodeCG に接続できました」と出れば完了

Edge でも `edge://extensions` から同じ手順で入れられる。更新するときは、フォルダの中身を新しくしてから `chrome://extensions` で拡張機能の再読み込みボタンを押す。

### 登録

1. X (x.com) か Bluesky (bsky.app) で、ファンアートの投稿を表示する (タイムライン・検索結果・投稿の詳細ページのどれでもよい)
2. 返信・リポスト・いいねなどが並ぶ欄の右端にある「🎨 登録」を押す
3. 確認ダイアログで、使う画像 (複数枚あるときはどれか1枚、または「画像なし」) を選び、必要ならユーザー名や本文を直す
4. 「登録」を押す。「登録しました」と出れば、ダッシュボードのツイート一覧に追加されている

登録済みの画像を含む投稿のボタンは「✓ 登録済」と表示される。確認ダイアログでも登録済みの画像に印が付き、まだ登録していない画像が初めから選ばれる。登録済みかどうかは NodeCG から 30 秒ごと (タブを開き直したときも) に取り直すので、ダッシュボードから手で登録した画像や、ほかの PC から登録した画像も反映される。

「登録と同時にキューに追加する」にチェックを入れると、ダッシュボードでキューに追加する操作も省ける。同じ画像URLはダッシュボードと同じく二重に登録できない (「該当の画像URLは登録済です」と出る)。

## しくみ

```
x.com / bsky.app のページ (https)
  └ コンテンツスクリプト (content/): ボタンとダイアログを出し、投稿の情報を読む
       │ chrome.runtime.sendMessage
       ▼
拡張機能のバックグラウンド (background.js, service worker)
  ├ POST http://<NodeCG>/fan-art  → tweets-temp に追加
  └ (Bluesky のみ) public.api.bsky.app から投稿を取得
```

| ファイル             | 内容                                            |
| -------------------- | ----------------------------------------------- |
| `manifest.json`      | 拡張機能の定義                                  |
| `background.js`      | NodeCG と Bluesky API への通信                  |
| `content/common.js`  | 登録ボタンと確認ダイアログ (X / Bluesky 共通)   |
| `content/x.js`       | X の投稿にボタンを付け、DOM から情報を読む      |
| `content/bluesky.js` | Bluesky の投稿にボタンを付け、投稿の URL を読む |
| `options.html/js`    | 設定画面 (NodeCG の URL とアクセス許可)         |

- https のページから http の NodeCG へは、ページの中から直接送れない (Mixed Content やローカルネットワークへのアクセス制限、CORS で止められる)。そのため通信はすべて拡張機能のバックグラウンドから行う。拡張機能のオリジン (`chrome-extension://…`) はこれらの制限を受けず、設定画面で許可したホストには CORS も掛からない
- NodeCG のホストへのアクセス許可が無いと、POST 自体は届いて登録されるのに結果が読めず失敗に見える。二重登録を防ぐため、許可が無いときは送らずに設定画面へ案内する
- X には自由に使える API が無いので、画面の DOM から読む。X の画面の作りが変わると読めなくなることがある。その場合は `content/x.js` のセレクター (`article[data-testid="tweet"]`、`[data-testid="User-Name"]`、`[data-testid="tweetText"]`、`[data-testid="tweetPhoto"]`) を直す。画像は表示用の小さいサイズの URL を `name=large` に差し替えて登録する
- Bluesky は DOM からは投稿の URL (handle と投稿 ID) だけを読み、表示名・本文・画像は公開 API (`app.bsky.feed.getPosts`) から取る。画像はフルサイズ (`feed_fullsize`) の URL を登録する
- 引用された投稿の本文や画像は拾わない
- 登録済みかどうかは、NodeCG の `GET /fan-art` が返す登録済みの画像URLと、投稿の画像を画像の ID (X は `/media/<ID>`、Bluesky は `<DID>/<CID>`) で比べて決める。サイズ指定などが違う URL で登録されていても同じ画像として扱う。Bluesky は画面に出ている画像 (引用された投稿の画像も含む) で判定する
- Firefox には対応していない (`background.service_worker` だけを使っているため)

## 開発

コードは [Prettier](https://prettier.io/) で整形している (設定は `.prettierrc.json`)。

```bash
npx prettier --write .
```

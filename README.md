# fanart-extension

RTA in JapanのNodeCGへの登録を簡易化するブラウザ拡張機能

- 各投稿の横に「🎨 登録」ボタンを出し、押すとユーザー名・ユーザーID・本文・画像URLを読み取って、NodeCGに登録できる
- 対応SNS: X / Bluesky
- 対応ブラウザ: Chrome / Edge (Manifest V3)

## 使い方

### ブラウザへのインストール

1. このリポジトリを clone するか、「Code」→「Download ZIP」で落としてZIPを展開する
2. 拡張機能の管理画面を開き、「デベロッパー モード」をオンにする
    - Chrome: `chrome://extensions` → 「デベロッパー モード」
    - Edge: `edge://extensions` → 「開発者モード」
4. 「パッケージ化されていない拡張機能を読み込む」で、このリポジトリのフォルダ (`manifest.json` のあるフォルダ) を選ぶ
5. ブラウザに追加された拡張機能のアイコンをクリックすると設定画面が開くため、NodeCG の URL (例: `http://192.168.100.10:9090`) を入れて「保存して接続テスト」を押す
6. そのホストへのアクセス許可を求められるので許可する。「NodeCG に接続できました」と出れば完了

### 拡張機能の更新

- フォルダの中身を最新化し、 拡張機能の管理画面で再読み込みのボタンを押す
- 反映されない場合は、削除して再度追加

### 登録

1. ファンアートの投稿を表示する
2. 「🎨 登録」ボタンを押す
3. 確認ダイアログで、使う画像 (複数枚あるときはどれか1枚、または「画像なし」) を選び、必要ならユーザー名や本文を直す
4. 「登録」を押す。「登録しました」と出れば、ダッシュボードのツイート一覧に追加されている

登録済みの画像を含む投稿のボタンは「✓ 登録済」と表示される。

---

## 開発者向け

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

### lint、format

コードは [Prettier](https://prettier.io/) で整形している (設定は `.prettierrc.json`)。

```bash
npx prettier --write .
```

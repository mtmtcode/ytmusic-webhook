# YouTube Music Webhook

YouTube Musicの曲変更や再生停止を検知し、好きなURLへ選択したHTTPメソッドで送信するChrome拡張。

## インストール

1. [ZIPをダウンロード](https://github.com/mtmtcode/ytmusic-webhook/archive/refs/heads/main.zip)して展開するか、`git clone`。
2. Chromeで `chrome://extensions` を開き、デベロッパーモードをON。
3. 「パッケージ化されていない拡張機能を読み込む」で、このフォルダーを選択。
4. YouTube Musicのタブを再読み込み。

## 設定

![YouTube Music Webhookの設定画面](docs/images/settings.png)

拡張アイコンから送信先を追加し、URL・HTTPメソッド・認証・JSONを設定。全体と送信先の通知をONにして「すべて保存」。

HTTPメソッドはPOST（既定）・GET・PUT・PATCH・DELETEから選べます。既存設定はPOSTを維持します。GETは本文なしで送信し、JSONテンプレートを使用しません。曲情報をURLのクエリに追加する機能はありません。それ以外はJSON本文を送ります。接続テストも選択したメソッドで実際に送信します。HTTP 2xxを成功とし、応答本文は問いません。LaMetricのプリセットは引き続きPOSTが既定です。

変数は `{{title}}`（曲名）、`{{artist}}`（アーティスト）、`{{source}}`（`youtube-music`）。

送信タイミングは送信先ごとに選べます。

- **曲の再生開始・変更時**（既定）：再生中の曲が変わったときと、停止後に再生を再開したときに送ります。
- **再生停止時**：一時停止が約3秒続いたとき、または再生中のタブを閉じたときに1回送ります。変数には停止した曲が入ります。Chromeの終了やPCのスリープでは送れません。

曲表示用と停止時用で別々の送信先を追加すれば、再生中は曲を表示し、停止したら別の画面に切り替える、といった使い方ができます。

## 更新

`git pull`（ZIPなら同じフォルダーに上書き）→ `chrome://extensions` で拡張の↻ → YouTube Musicのタブを再読み込み。

## 使用例：LaMetric TIME

LaMetric TIMEに曲名とアーティストを表示できます。用途に合わせて、次のプリセットを選びます。

- **LaMetric TIME**（Notification）：曲変更時に一時的な通知を表示します。
- **LaMetric TIME - My Data DIY**：My Data DIYの通常のアプリ画面に曲情報を保持・更新します。

My Data DIYの設定手順：

1. LaMetric TIMEにMy Data DIYをインストールし、アプリ設定で **HTTP Push** を選択します。
2. 拡張の設定で **＋ LaMetric My Data DIY** を押して送信先を追加します。
3. 送信先URLの `<DEVICE_IP>` と `<WIDGET_ID>` を、山括弧ごと端末のIPアドレスとアプリ設定に表示されるWidget ID（Push URLの末尾）に置き換えます。
   `http://<DEVICE_IP>:8080/api/v2/widget/update/com.lametric.diy.devwidget/<WIDGET_ID>`
   アプリに表示される実際のPush URLを優先してください。URLは通常の入力欄で編集・保存できます。
4. Basic認証のユーザー名は `dev`。パスワード欄に自身の **Device API Key** を入力します（[デバイス管理](https://developer.lametric.com/user/devices)で取得）。
5. 全体と送信先をONにし「すべて保存」。必要なら接続テストでサンプル曲を送信します。

POST / `application/json` で、ルート直下の `frames` に曲名とアーティストを送ります。通知用の `priority`・`model`・`cycles` は含めません。認証情報は既存の仕組みでローカルに保存します。HTTPは信頼できるLANで利用してください。

PushしてもMy Data DIYへの画面切り替えは自動では行いません。My Data DIYには再生停止後も最後の曲情報が残ります。

### 停止したら時計に戻す

送信タイミングを「再生停止時」にした送信先を **＋ Webhook** で追加し、LaMetricのDevice APIで時計ウィジェットを前面に出します。

1. 時計ウィジェットのIDを調べます。
   `curl -u "dev:<APIキー>" "http://<DEVICE_IP>:8080/api/v2/device/apps/com.lametric.clock"`
   応答の `widgets` のキーがウィジェットIDです。
2. 送信先を次のように設定します。
   - 送信タイミング：再生停止時
   - HTTPメソッド：PUT
   - URL：`http://<DEVICE_IP>:8080/api/v2/device/apps/com.lametric.clock/widgets/<WIDGET_ID>/activate`
   - 認証：Basic、ユーザー名 `dev`、パスワードにDevice API Key
   - JSONテンプレート：`{}`
3. 接続テストで時計に切り替わることを確認し、「すべて保存」。

仕様確認：[公式のHTTP Push説明](https://help.lametric.com/support/solutions/articles/6000268373-my-data-diy-no-code-capabilities-)・[JSON形式](https://help.lametric.com/support/solutions/articles/6000225467-my-data-diy)・[Device APIのURLと認証](https://docs.lametric.com/en/latest/reference-docs/device-discovery.html)。My Data DIY固有のパスとWidget IDの扱いは[既存のPush実装例](https://community.homey.app/t/lametric-sky-display-local-http-push/116423)でも確認しています。


# CamLink

<p align="center">
  <img src="assets/logo.png" alt="CamLink" width="420">
</p>

<p align="center">
  <a href="https://github.com/Yuga-3124/CamLink/releases">
    <img src="https://img.shields.io/badge/DOWNLOAD-38BDF8?style=for-the-badge&labelColor=38BDF8" alt="Download">
  </a>
</p>

<p align="center">
  <b>Zero App, Zero Latency.</b><br>
  iPhoneをPCの超低遅延Webカメラに。<br>
  専用アプリ不要、デコードなしのダイレクト録画に対応したデスクトップアプリ。
</p>

---

## PV

[![CamLink PV](https://img.youtube.com/vi/dtpGjHt3580/maxresdefault.jpg)](https://youtu.be/dtpGjHt3580)

##  主な特徴

- **Zero App（専用アプリ不要）**  
  iPhoneへの専用アプリのインストールは不要。PC画面のQRコードを標準カメラで読み取り、Safariなどのブラウザで開くだけで使用できます。

- **Ultra Low Latency（超低遅延通信）**  
  WebRTCによるリアルタイム映像転送を採用。P2P通信とジッターバッファの最小化により、低遅延な映像伝送を実現します。

- **Zero Decode（デコードなし直保存）**  
  受信したH.264 / H.265のエンコード済み映像フレームを、デコーダに渡す前に取得。映像を再エンコードせず、そのままMP4 / TS形式で保存できます。  
  録画のみのモードでは映像デコード自体を行わないため、PC側のCPU/GPU負荷を抑えられます。

- **Flexible Camera Control（柔軟なカメラ制御）**
  - 0.5×～10×ズーム
  - HD（720p）/ FHD（1080p）/ 4K
  - 24 / 30 / 60 FPS
  - H.264 / H.265 コーデック選択
  - 内カメラ / 外カメラ切り替え
  - フラッシュ操作

  ※ 実際に利用できる解像度、FPS、ズーム倍率、コーデックはiPhoneの機種やブラウザの対応状況によって異なります。

- **Simple Setup（簡単セットアップ）**  
  初回起動時にセットアップ画面を表示。ngrokの認証設定やFFmpegの導入を画面の案内に沿って進められます。

## 📥 ダウンロード（Windows / Mac）

[Releases ページ](https://github.com/Yuga-3124/CamLink/releases) から、お使いのOSに対応したファイルをダウンロードしてください。

| OS | ファイル | 対応アーキテクチャ |
|---|---|---|
| Windows | `.exe`（Portable） | x64 |
| macOS | `.dmg` | Intel / Apple Silicon |

※ macOS版はビルド設定上の対応であり、実機での動作は未確認です。

### 初回起動時のセキュリティ警告について

個人開発アプリのため、コード署名や公証の状況によってOSの警告が表示される場合があります。

- **Windows**：「詳細情報」→「実行」
- **macOS**：アプリを右クリック（Control + クリック）→「開く」

※ 出所を確認したうえで、自己責任で実行してください。

## ⚙️ 動作要件・初期セットアップ

CamLinkの初回起動時にはセットアップ画面が表示されます。

必要なものは以下の2つです。

### ① ngrok（必須）

iPhoneのSafariからカメラを利用するにはHTTPS接続が必要です。

CamLinkはngrokの公式Node.js SDKを内蔵しており、このPC上で動作するサーバーにHTTPSの公開URLを割り当てます。

**ngrok本体の別途インストールは不要です。**

セットアップ手順：

1. [ngrok公式サイト](https://dashboard.ngrok.com/signup) で無料アカウントを作成します。
2. [Your Authtoken](https://dashboard.ngrok.com/get-started/your-authtoken) を開きます。
3. Authtokenをコピーします。
4. CamLinkのセットアップ画面に貼り付けます。
5. 「接続テスト」を押して完了です。

※ API Keysではなく、必ずAuthtokenを使用してください。

※ トークンはパスワードと同様に扱ってください。利用可能な場合はOSの暗号化機能（Windows DPAPI / macOS Keychain）を利用して保存します。

### ② FFmpeg（任意）

録画ファイルをMP4形式で保存するために使用します。

| FFmpeg | 録画形式 | 再エンコード |
|---|---|---|
| インストール済み | `.mp4` | なし（Stream Copy） |
| 未インストール | `.ts` | なし |

FFmpegがなくても録画機能は使用できます。

**Windows**
- wingetによる自動インストール
- FFmpegの手動ダウンロード・実行ファイル指定

**macOS**
- Homebrewによる自動インストール
- FFmpegの手動ダウンロード・実行ファイル指定

セットアップ画面からインストールや検出を行えます。

## 使い方

### 1. CamLinkを起動

PCでCamLinkを起動します。

初回はセットアップを完了してください。

### 2. QRコードを読み取る

受信画面に表示されるQRコードを、iPhone標準カメラで読み取ります。

表示されたURLをSafariで開いてください。

ngrokの警告ページが表示された場合は「Visit Site」を押して進みます。

### 3. カメラを起動

iPhone側でカメラの使用を許可し、解像度・FPS・コーデックなどを設定します。

「開始」をタップするとPCへの映像転送が始まります。

### 4. 表示・録画モードを選択

PC受信画面の左上にあるメニューから、以下の3つのモードを選択できます。

| モード | 動作 |
|---|---|
| 表示のみ | 映像をデコードして画面に表示 |
| 表示 + 直保存 | 映像を表示しながら同時に録画 |
| 直保存のみ | デコードせず映像を直接録画 |

**直保存のみ**ではPC側で映像をデコードしないため、録画時の処理負荷を大幅に抑えられます。

## 録画ファイルの保存先

録画ファイルはデフォルトで以下のフォルダに保存されます。

- **Windows**：`%USERPROFILE%\Videos\CamLink`
- **macOS**：`~/Videos/CamLink`

環境変数 `REC_DIR` を設定することで保存先を変更できます。

ファイル名は以下の形式です。

`camlink-YYYYMMDD-HHMMSS.mp4`

FFmpegが未導入の場合は拡張子が `.ts` になります。

## 開発者向け（ソースから起動）

### 必要環境

- Node.js / npm
- ngrokアカウント
- FFmpeg（任意）

### インストール・起動

```bash
git clone https://github.com/Yuga-3124/CamLink.git
cd CamLink
npm install
npm start
```

初回起動後、セットアップ画面でngrokのAuthtokenを設定してください。

### ビルド

```bash
# 現在のOS向けにビルド
npm run dist

# Windows x64向けビルド
npm run dist:win
```

## 使用技術

| 技術 | 用途 |
|---|---|
| Electron | デスクトップアプリ |
| Node.js | バックエンド |
| WebRTC | リアルタイム映像転送 |
| WebSocket | シグナリング・録画データ転送 |
| ngrok SDK | HTTPS公開URLの生成 |
| FFmpeg | TSからMP4へのコンテナ変換 |
| MPEG-TS Muxer | エンコード済み映像の多重化 |

## セキュリティ・通信について

- iPhoneとPC間の映像転送にはWebRTCを使用します。
- 通常の構成では映像をP2Pで直接転送し、ngrokはHTTPSページの公開と接続制御に使用します。
- 接続にはランダム生成されたキーを使用します。
- 録画用WebSocketはローカル接続に制限されています。
- ngrokのAuthtokenは他人に共有しないでください。

※ ネットワーク環境や設定によって通信経路は異なります。公開URLを第三者に共有しないでください。

## 制限事項・注意点

- iPhoneのカメラ機能はHTTPS環境でのブラウザ利用を前提としています。
- 解像度・FPS・コーデック・ズーム倍率は端末やブラウザの対応状況に依存します。
- H.265の利用には送受信双方の対応が必要です。
- MP4録画にはFFmpegが必要です。
- FFmpegがない場合はTS形式で保存されます。
- macOS版は動作未確認です。

---

<p align="center">
  <b>CamLink — Turn your iPhone into a wireless camera.</b>
</p>


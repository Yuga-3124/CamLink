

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
  iPhoneをPCの超低遅延Webカメラとして使い、デコードなしで直接MP4/TS録画できるデスクトップアプリ
</p>

---

## PV
[![CamLink PV](https://img.youtube.com/vi/dtpGjHt3580/maxresdefault.jpg)](https://youtu.be/dtpGjHt3580)

## 主な特徴

* **Zero App（専用アプリ不要）**: PC画面のQRコードをiPhoneの標準カメラで読み取るだけで、Safari等のブラウザから即座に映像を送信できます。
* **Zero Latency（超低遅延WebRTC）**: ジッターバッファを最小化し、リアルタイムな映像転送を実現しています。
* **デコードなし直保存**: 受信したH.264 / H.265ストリームをデコードせず直接コンテナ化（`.mp4` / `.ts`）して保存するため、PCのCPU/GPU負荷を極限まで抑えます。
* **柔軟なカメラ制御**: 0.5×（超広角）〜10×ズーム、解像度（720p / 1080p / 4K）、FPS（24 / 30 / 60）、コーデック（H.264 / H.265）、カメラ切り替え、フラッシュ操作に対応しています。

## ダウンロード（Windows / Mac）

[Releases ページ](https://github.com/Yuga-3124/CamLink/releases) から、お使いのOSに合わせたインストーラーをダウンロードしてください。

* **Windows**: `.exe` ファイル
* **Mac**: `.dmg` ファイル

> **初回起動時のセキュリティ警告について**  
> 個人開発アプリのため、初回起動時にOSの警告が表示される場合があります。
> * **Windows**: 「詳細情報」＞「実行」をクリック
> * **Mac**: アプリを右クリック（Control + クリック）＞「開く」を選択

## 動作要件
最初にセットアップ手順は出ます。

* **ngrok**（必須）: 外部公開URLの生成に使用します。インストールおよび認証設定（`ngrok config add-authtoken`）が完了し、パスが通っている必要があります。
* **ffmpeg**（任意）: インストールされている場合は再エンコードなしの `.mp4` で保存され、未導入の場合は `.ts` 形式で保存されます。

## 使い方

1. PCで **CamLink** を起動します。
2. 画面に表示される **QRコード** をiPhoneのカメラで読み取り、ページを開きます。
3. iPhone側で解像度やFPSを選び、**「開始」** をタップするとPC画面に映像が表示されます。
4. PC画面左上のメニューから **「表示のみ」「表示 + 直保存」「直保存のみ」** を切り替えられます。

## 開発者向け（ソースから起動）

```bash
git clone https://github.com/Yuga-3124/CamLink.git
cd CamLink
npm install
npm start
```

## 保存先フォルダ

録画ファイルはデフォルトで以下のフォルダに保存されます（環境変数 `REC_DIR` で変更可能）。
* **Windows**: `C:\Users\<ユーザー名>\Videos\CamLink`
* **Mac**: `~/Movies/CamLink`（または `~/Videos/CamLink`）
(Mac版は動作未確認)

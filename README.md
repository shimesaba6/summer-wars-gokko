# サマーウォーズごっこ

映画『サマーウォーズ』終盤の名シーン「よろしくおねがいしまーす！」を再現した、PC・スマートフォン対応のブラウザゲームです。

## 主な機能
- **全12段階の難易度（小学1年〜高校3年）**: 暗算や軽いメモで制限時間内（小1分 / 中2分 / 高3分）にスッキリ解ける計算問題を毎回ランダム生成（KaTeX で美しく数式表示）。
- **音声認識（Web Speech API）**: `lang = 'ja-JP'`、`continuous = true`、`interimResults = true` によるリアルタイム認識。伸ばし棒や漢字表記ゆれ（「宜しくお願いします」「よろしくおねがいしまーす」等）を自動吸収し、直近5秒バッファ＋Enter押下時の確定待ち（最大約0.8秒）で自然な掛け声体験を実現。
- **カウントダウン演出 & 衝撃クリア演出**: 白×マゼンタピンクの地球シルエット＋`JPN`ラベル＋リアルタイムカウントダウン、巨大ENTERキー叩き込み＋ホワイトフラッシュ＋スクリーンシェイク。
- **Web Audio API 効果音 + BGM**: 外部SE不要のシンセサイザー効果音（カウントダウン電子音、衝撃音、勝利ファンファーレ、失敗アラート）と `public/summer-wars.mp3` のBGM再生、ミュート切り替えに対応。
- **GitHub Pages 対応**: `vite.config.ts` で `base: './'` を設定済み。GitHub Actions (`.github/workflows/deploy.yml`) により `main` へのプッシュだけでHTTPS公開可能。

## ローカル起動方法

```bash
npm install
npm run dev
```

ビルド確認：

```bash
npm run build
npm run preview
```

## GitHub Pages への公開手順

1. GitHub 上で新しいリポジトリを作成します（例：`summer-wars-gokko`）。
2. このプロジェクトディレクトリで以下を実行してプッシュします：

```bash
git init
git add .
git commit -m "Initial commit: サマーウォーズごっこ"
git branch -M main
git remote add origin https://github.com/<あなたのユーザー名>/<リポジトリ名>.git
git push -u origin main
```

3. GitHub リポジトリの **Settings → Pages** を開き、**Build and deployment → Source** を **GitHub Actions** に変更します。
4. Actions タブの `Deploy to GitHub Pages` が完了すると、`https://<あなたのユーザー名>.github.io/<リポジトリ名>/`（HTTPS）で公開されます。

> **推奨環境**: 音声認識（Web Speech API）は HTTPS 環境の Google Chrome（PC / Android）での利用を推奨します。

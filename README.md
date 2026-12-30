# サマーウォーズごっこ

映画『サマーウォーズ』終盤の名シーン「よろしくおねがいしまーす！」を再現した、PC・スマートフォン対応のブラウザゲームです。

## 主な機能
- **全12段階の難易度（小学1年〜高校3年）**: 暗算や軽いメモで制限時間内（小1分 / 中2分 / 高3分）にスッキリ解ける計算問題を毎回ランダム生成（KaTeX で美しく数式表示）。
- **音声認識（Web Speech API）**: `lang = 'ja-JP'`、`continuous = true`、`interimResults = true` によるリアルタイム認識。伸ばし棒や漢字表記ゆれを自動吸収し、直近5秒バッファ＋Enter押下時の確定待ち（最大約0.8秒）に対応。
- **音程（イントネーション）分析・ランク判定**:
  - 事前に抽出した数値データ（`src/data/referencePitch.json`、64ポイント・平均0の半音スケール）のみをアプリへ組み込み（元音源ファイルは非同梱・`.gitignore` 対象）。
  - プレイ中は Web Audio API（`getUserMedia` + バンドパスフィルタ + `AnalyserNode` + YIN法）で直近5秒のピッチ推移を記録し、DTW（動的時間伸縮法）＋相関係数＋語尾抑揚評価で一致度（0〜100%）を算出。
  - 音程一致度 **60%以上** がクリア条件（**RANK SS / S / A / B** 判定＋お手本＆プレイヤーの音程比較グラフをリザルト画面に表示）。
- **カウントダウン演出 & 衝撃クリア演出**: 白×マゼンタピンクの地球シルエット＋`JPN`ラベル＋リアルタイムカウントダウン、巨大ENTERキー叩き込み＋ホワイトフラッシュ＋スクリーンシェイク。
- **GitHub Pages 対応**: `vite.config.ts` で `base: './'` を設定済み。GitHub Actions (`.github/workflows/deploy.yml`) により `main` へのプッシュだけでHTTPS公開可能。

## お手本ピッチデータの再抽出方法

別のお手本 WAV 音源から `src/data/referencePitch.json` を再生成したい場合は、以下のコマンドを実行します（Node.js 標準機能のみで動作します）：

```bash
npm run extract:pitch -- path/to/your-reference.wav --inspect
```

> **著作権対策**: `.gitignore` に `*.mp3`, `*.wav`, `*.m4a` 等が設定されており、元の音声ファイルは GitHub へアップロードされません。

## 音程判定の調整方法
`src/utils/pitchAnalysis.ts` 先頭の `PITCH_CONFIG` で簡単に調整できます：
- `PASS_SCORE_THRESHOLD`: クリア合格ライン（初期値 `60` %）
- `DTW_TOLERANCE_SEMITONES` / `ENDING_TOLERANCE_SEMITONES`: 誤差許容スケール（大きくすると判定が優しく、小さくすると厳しくなります）
- `YIN_THRESHOLD` / `MIN_RMS_FLOOR`: ノイズ環境でのピッチ検出感度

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

# game01（仮）

ブラウザで遊ぶ 3D アクション RPG の制作リポジトリです。タイトル未定。

- 遊ぶ：GitHub Pages の設定後に URL を追記します
- 仕様：[docs/spec.md](docs/spec.md)
- 作業規則：[AGENTS.md](AGENTS.md)

現在の `index.html` は試作エンジン v0（Three.js r128）です。

## 構成（PR-A 以降）

- `src/sim/`：戦闘ロジック（Three.js・DOM に依存しない）
- `src/view/`：描画・演出・HUD（Three.js r128）
- `src/input/`：タッチとキーボード
- `data/combat.json`（Claude 所有）、`data/fx.json`（Codex 所有）、`data/content.json`（文言・名前）

## テスト

```
node --test tests/sim.test.mjs
```

描画なしで sim を動かし、自動プレイでボスまで倒せるか、同じシードで同じ結果になるかなどを確認します（Node 22 で確認）。

# 素材台帳

公開リポジトリのため、外部素材は**登録前に**出典と利用条件を確認し、ここに記録する。公式素材（TYPE-MOON 作品の画像・映像・音楽・音声・ロゴ）は登録しない。

| ファイル | 種類 | 出典・作者 | ライセンス・利用条件 | 追加した人 | 日付 |
| --- | --- | --- | --- | --- | --- |
| （v0 には外部素材なし。モデル・エフェクトはすべてコード生成） | | | | | |
| [主人公Aの立体試作](../assets/hero/model/) | Three.js の形状生成と確認画像 | Codex が #38 のユーザー指定の振袖案を参考にコードで造形。公式データの取り込みなし | 試作用。正式採用とゲーム公開は未決定（spec §6） | Codex | 2026-12-19 |
| [敵5体](../assets/third_party/quaternius/monsters/) | アニメーション付き glTF | Quaternius [Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Codex | 2026-12-19 |
| [木5種・岩3種・茂み2種](../assets/third_party/quaternius/nature/) | glTF とテクスチャ | Quaternius [Stylized Nature MegaKit](https://quaternius.com/packs/stylizednaturemegakit.html) Standard 無料版 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Codex | 2026-12-19 |

### Quaternius（#61）

両公式ページで CC0 を確認。利用・改変・再配布可。公式配布経路から直接取得できなかったため、[公開ミラーの固定コミット](https://github.com/Fester77/game-assets/tree/99269c479a19e061012f7b66dad3c9fe400727f0) の下記 ZIP を使用。Git の blob ID と取得ファイルの一致を確認。配布元とのバイト単位の同一性は未確認。

- `Ultimate Monsters-20261108T144115Z-1-001.zip` の Big/glTF（Demon、BlueDemon、Orc_Skull、Yeti）と Flying/glTF（Ghost）。埋め込みバッファを同名の bin に分離し、JSON の空白を削減。画像も bin に含む。全64クリップを維持。同梱 License.txt の表題は別パック名「Ultimate Platformer Pack」だが、作者の Ultimate Monsters 公式ページで本パックの CC0 を確認した。
- `Stylized Nature MegaKit[Standard].zip` の glTF。CommonTree_1〜5、Rock_Medium_1〜3、Bush_Common、Bush_Common_Flowers。樹皮の法線マップとその参照を省略し、他の画像は共有。木の葉は幹と別マテリアル（Leaves_NormalTree）。色を変える場合は花の茂みとテクスチャが共通なので注意。無料版の License_Standard.txt を同梱。
- [描画見本](../assets/third_party/quaternius/preview.png) は上記15点を Three.js r187 で個別に大きさを揃えて描画。上段は左から BlueDemon、Demon、Ghost、Orc_Skull、Yeti。

外部ライブラリ（CDN）：

| ライブラリ | バージョン | 配信元 | ライセンス |
| --- | --- | --- | --- |
| three.js | r187 (0.187.0) | cdn.jsdelivr.net/npm/three@0.187.0/ | MIT |

## 主人公の人体素体（試作 #93）

- MakeHuman hm08 [base.obj](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) と [caucasian-female-young.target](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/targets/macrodetails/caucasian-female-young.target)。各ファイル先頭の明示的な CC0 宣言（2020年9月）を確認。[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。改変・ゲーム利用・再配布可。MakeHumanのプログラムは含めない。
- 原著作者としてファイルに記載された Data Collection AB、Joel Palmius、Jonas Hauquier（target の原著作者 Manuel Bastioni）。顔・髪・武器はこの素体に含めていない。
- 両ファイルを同じフォルダに保存し、NumPy 2.3.5 のある環境で `python3 tools/hero/fit_base.py フォルダ`。SHA-256照合後、胴・肩から前腕・腿から脛の部分を抽出し、既存の関節・服に合わせて整形。左右の肩の重みを追加して assets/hero/model/hm08.js に出力。肘と膝のウェイトは hero.js 側で生成する。元の2ファイルはゲームに不要。

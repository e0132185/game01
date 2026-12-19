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

### #95 主人公の比較試験（2026-12-20 JST、Codex）

[同じカメラでの比較](../assets/hero/evaluation-95/compare.jpg) ・ [背面の縮小比較](../assets/hero/evaluation-95/small.png)

左から #94（b3f4118）、外部モデル、#94 に外部の顔と髪を仮合わせしたもの。上から顔、正面、背面。画像だけを記録し、ゲームには組み込んでいない。

- 出典は H0541yomi 配布の [Pink Claw-Clip Girl v3.0](https://github.com/H0541yomi/pink-vtuber/tree/99d12dcd07437f2a8e864f9e1a21d9b4d47558b2)。out/pink_vtuber.vrm の Git blob は 1f0ca0ba9a9ad1a599a3fd6cccc0cd126c21184a。配布元は [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) を明記。ファイル内でも改変・再配布可、クレジット不要。過度の暴力・性的表現、政治・宗教、反社会的・差別的用途は VRM メタデータで不可。今回の用途は直立姿勢の比較のみ。
- Chromium / SwiftShader、Three.js r187、正投影 520×580。全身は縦幅 2.26、顔は縦幅 0.68、角度 0.45 rad。外部モデルは倍率 1.25 で腕を下げた。右列は髪の彩度と材質も調整。MToon 専用描画、揺れ、表情制御なし。縮小版は静止画の縮小で、実機画面ではない。
- 不採用。右列は顔周りの髪の流れが自然になる一方、高い結い髪と背中の金飾りが見えなくなる。肩と袖の形も変わらない。丸ごとの転用には衣装と髪の再制作が必要。戦闘時の動きや端末負荷は未確認。

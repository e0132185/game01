# 主人公AのBlender制作環境

[編集用ファイル](hero-A.blend) は Issue #97 の通常頭身モデル から作成。Blender 4.3.2 で動作確認。ゲームの読み込み対象外。

![本編モデルの正面と背面](../../assets/hero/model/adult-views.jpg)

## 編集

- 作業用コピーを保存し、対象パーツを選ぶ。22個のオブジェクトを配置。armR と sleeveR は頂点を持たない回転支点。torso と bendingJoints は静止時の形状。肩・肘・膝のウェイトと襟のシェーダーはゲーム側で適用する。正面、側面、背面、顔のカメラがある。テンキー0でカメラ表示を切り替える。
- オブジェクトデータのシェイプキー **Sculpt** を選択し、値1のまま編集モードで頂点を動かす。頭の Blink / Focus と袖・帯の Wave は動きの確認用。表示色は頂点カラー、ゲームの専用シェーダーは実機側で確認する。
- 書き戻せるのは既存頂点の移動だけ。Basis、オブジェクトの位置・回転・倍率、親子関係、名前、頂点順は維持する。リメッシュ、頂点の追加・削除、モディファイア適用はしない。新規の造形やテクスチャ差し替えには別の変換処理が必要。

## 変換と確認

リポジトリ直下で実行。Node 24、Blender 4.3.2、Python 3.11 以降を使用。THREE は three@0.187.0 の展開先（build と examples がある階層）。ゲーム本体への追加依存なし。出力先には未使用の名前を指定する。

```sh
D=$(mktemp -d)
THREE=/path/to/three
node tools/hero/extract.mjs "$THREE" "$D/base.json"
# 新規生成する場合のみ。既存の編集ファイルに上書きしない
blender -b --factory-startup --python-exit-code 1 -P tools/hero/studio.py -- build "$D/base.json" "$D/hero-A.blend"
# 編集したファイルのパスを指定
blender -b --disable-autoexec /path/to/edited.blend --python-exit-code 1 -P tools/hero/studio.py -- export "$D/base.json" "$D/edit.json"
python3 tools/hero/preview.py "$D/edit.json" "$D/game"
# Python PlaywrightとChromiumがある場合
CAPTURE="$PWD/tests/battle_capture.py"
(cd "$D/game" && python3 "$CAPTURE" "$D/capture" "$THREE")
```

生成した game は確認用のコピー。採用する差分は別途レビューしてモデル側へ反映する。元の hero.js と hm08.js の結合ハッシュが異なる場合は変換を中止する。Blenderの座標はゲームの (x,−z,y) をモデル倍率で換算。形状を変えた後はまばたき、表情、斬撃中の布の貫通を別途確認する。

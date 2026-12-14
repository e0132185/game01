#!/bin/sh
# Claude 宛ての未対応の連絡（先頭行が [To Claude]）を一覧する。
# 対象：Issue/PR の通常コメント、PR のレビュー本文、PR の行コメント。
# 対応済み＝どこかの Issue/PR に、同時刻以降の「依頼ID: <id>」（id が完全一致）を含む [To Codex] か [Claude 完了] がある。
# 依頼 ID はリポジトリ全体で一意なので、返信の場所は問わない。
# 取得に失敗したら「確認失敗」と出して終了コード 1 で終わる（空の結果を「未対応なし」と誤らない）。
# 使い方：sh scripts/claude-inbox.sh [時間数（既定 168＝7 日。古い未対応を一覧から落とさないため長め）]
H=${1:-168}; R=repos/${GAME01_REPO:-e0132185/game01}
SINCE=$(date -u -d "-$H hours" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v-"$H"H +%Y-%m-%dT%H:%M:%SZ)
T=$(mktemp -d) || exit 1
trap 'rm -rf "$T"' EXIT
fail() { echo "確認失敗：$1" >&2; exit 1; }
gh api --paginate "$R/issues/comments?since=$SINCE&per_page=100" --jq '.[]|{n:(.issue_url|split("/")|last),id,at:.created_at,body}' > "$T/a" || fail "Issue/PR のコメント"
gh api --paginate "$R/pulls/comments?since=$SINCE&per_page=100" --jq '.[]|{n:(.pull_request_url|split("/")|last),id,at:.created_at,body}' > "$T/b" || fail "PR の行コメント"
: > "$T/c"
gh api --paginate "$R/pulls?state=all&sort=updated&direction=desc&per_page=100" --jq ".[]|select(.updated_at>=\"$SINCE\")|.number" > "$T/prs" || fail "PR 一覧"
for n in $(cat "$T/prs"); do
  gh api --paginate "$R/pulls/$n/reviews?per_page=100" --jq ".[]|select(.body!=\"\")|{n:\"$n\",id,at:.submitted_at,body}" >> "$T/c" || fail "PR #$n のレビュー"
done
cat "$T/a" "$T/b" "$T/c" | node -e '
let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
  const cs = s.trim() ? s.trim().split("\n").map(JSON.parse) : [];
  const head = c => (c.body || "").split("\n")[0].trim();
  const answers = c => new RegExp("依頼ID:\\s*" + c.id + "(?![0-9])");
  const out = cs.filter(c => head(c) === "[To Claude]").filter(c => !cs.some(r => r.id !== c.id && r.at >= c.at &&
    ["[To Codex]", "[Claude 完了]"].includes(head(r)) && answers(c).test(r.body)))
    .map(c => `#${c.n} 依頼ID ${c.id} ${c.at}\n  ${c.body.split("\n").slice(1, 5).join(" / ").slice(0, 200)}`);
  console.log(out.length ? "未対応 " + out.length + " 件\n" + out.join("\n") : "未対応なし");
});'

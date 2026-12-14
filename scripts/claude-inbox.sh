#!/bin/sh
# Claude 宛ての未対応の連絡（先頭行が [To Claude]）を一覧する。
# 対応済み＝同じ Issue/PR に、後から「依頼ID: <id>」を含む [To Codex] か [Claude 完了] がある。
# 使い方：sh scripts/claude-inbox.sh [時間数（既定 48）]
H=${1:-48}
SINCE=$(date -u -d "-$H hours" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v-"$H"H +%Y-%m-%dT%H:%M:%SZ)
gh api --paginate "repos/e0132185/game01/issues/comments?since=$SINCE&per_page=100" --jq '.[]' | node -e '
let s = "", out = [];
process.stdin.on("data", d => s += d).on("end", () => {
  const cs = s.trim() ? s.trim().split("\n").map(JSON.parse) : [];
  const head = c => c.body.split("\n")[0].trim();
  for (const c of cs.filter(c => head(c) === "[To Claude]")) {
    const n = c.issue_url.split("/").pop();
    const done = cs.some(r => r.issue_url === c.issue_url && r.created_at > c.created_at &&
      ["[To Codex]", "[Claude 完了]"].includes(head(r)) && r.body.includes("依頼ID: " + c.id));
    if (!done) out.push(`#${n} 依頼ID ${c.id} ${c.created_at}\n  ${c.body.split("\n").slice(1, 5).join(" / ").slice(0, 200)}`);
  }
  console.log(out.length ? "未対応 " + out.length + " 件\n" + out.join("\n") : "未対応なし");
});'

// GitHub 업로드 스크립트 (Git 프로그램 설치 없이 isomorphic-git 사용)
//
// 사용법:  npm run push -- "커밋 메시지"
// 필요:    GitHub 토큰을 Windows 사용자 환경변수 GITHUB_TOKEN 에 저장
//          (토큰은 코드나 채팅에 적지 않습니다)

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import git from "isomorphic-git";
import http from "isomorphic-git/http/node";

const dir = path.resolve(import.meta.dirname, "..");
const REMOTE_URL = "https://github.com/jhyun11230-cpu/academy_management.git";
const BRANCH = "main";
const AUTHOR = {
  name: "jhyun11230-cpu",
  email: "jhyun11230-cpu@users.noreply.github.com",
};

function readToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  // 새로 설정한 Windows 사용자 환경변수는 이미 열린 터미널에 반영되지 않으므로 직접 읽어 옴
  if (process.platform === "win32") {
    try {
      const v = execSync(`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('GITHUB_TOKEN','User')"`, { encoding: "utf8" }).trim();
      if (v) return v;
    } catch {}
  }
  return "";
}

const message = process.argv.slice(2).join(" ").trim() || `업데이트 ${new Date().toLocaleString("ko-KR")}`;
const token = readToken();
if (!token) {
  console.error("❌ GITHUB_TOKEN 환경변수가 없습니다. docs/lecture_script.md의 'GitHub 토큰 만들기'를 참고하세요.");
  process.exit(1);
}

// 1) 처음이면 저장소 초기화
if (!fs.existsSync(path.join(dir, ".git"))) {
  await git.init({ fs, dir, defaultBranch: BRANCH });
  console.log("📁 로컬 저장소를 만들었습니다.");
}
const remotes = await git.listRemotes({ fs, dir });
if (!remotes.some((r) => r.remote === "origin")) {
  await git.addRemote({ fs, dir, remote: "origin", url: REMOTE_URL });
}

// 2) 바뀐 파일 담기 (.gitignore에 적힌 node_modules, .env.local 등은 자동 제외)
const matrix = await git.statusMatrix({ fs, dir });
let changed = 0;
for (const [filepath, head, workdir, stage] of matrix) {
  if (head === 1 && workdir === 1 && stage === 1) continue; // 변경 없음
  if (workdir === 0) await git.remove({ fs, dir, filepath });
  else await git.add({ fs, dir, filepath });
  changed++;
}

// 3) 커밋 (바뀐 게 있을 때만)
if (changed > 0) {
  const sha = await git.commit({ fs, dir, message, author: AUTHOR });
  console.log(`📝 커밋: ${sha.slice(0, 7)} "${message}" (파일 ${changed}개)`);
} else {
  console.log("ℹ️ 바뀐 파일이 없습니다. 기존 커밋만 업로드를 시도합니다.");
}

// 4) GitHub로 업로드
try {
  const res = await git.push({
    fs, http, dir, remote: "origin", ref: BRANCH,
    onAuth: () => ({ username: "x-access-token", password: token }),
  });
  if (res.ok) console.log(`✅ 업로드 완료: ${REMOTE_URL.replace(/\.git$/, "")}`);
  else console.error("❌ 업로드 실패:", res.refs);
} catch (e) {
  console.error("❌ 업로드 실패:", e.code ?? "", e.message);
  if (e.code === "HttpError" && /401|403/.test(e.message)) {
    console.error("   → 토큰이 틀렸거나, 이 저장소에 'Contents: Read and write' 권한이 없습니다.");
  }
  if (e.code === "PushRejectedError") {
    console.error("   → GitHub 저장소에 이미 다른 파일(README 등)이 있습니다. 저장소를 비우거나 알려 주세요.");
  }
  process.exit(1);
}

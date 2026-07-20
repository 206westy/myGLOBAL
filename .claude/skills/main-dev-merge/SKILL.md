---
name: main-dev-merge
description: Use when releasing develop → main. develop의 누적 변경사항을 main에 릴리스 머지한다. main과 충돌이 있어도 Git Flow의 release 브랜치 패턴(`-X theirs` 우선 전략)으로 안전하게 처리한다. force-push 사용 금지.
---

# Main-Dev Merge (Release)

Git Flow 기반 develop → main 릴리스 자동화. main은 항상 develop의 릴리스 스냅샷이지만, **머지 커밋 방식으로만** 동기화한다 (force-push는 태그/감사기록/hotfix 흐름을 파괴하므로 금지).

직접 develop→main PR이 충돌나는 경우(과거 main 직접 커밋이 있거나 양쪽이 다르게 진화했을 때), release 브랜치를 경유하여 충돌을 develop 우선으로 해결한다.

## Pre-checks

1. **작업 디렉터리 정리 상태 확인**
   ```bash
   git status
   ```
   - uncommitted 변경 있으면 stash 또는 커밋할지 사용자에게 확인

2. **최신 fetch**
   ```bash
   git fetch origin main develop
   ```

3. **develop이 main보다 앞서있는지 확인**
   ```bash
   git rev-list --count origin/main..origin/develop  # develop ahead by N
   git rev-list --count origin/develop..origin/main  # main ahead by N
   ```
   - develop ahead = 0이면 머지할 게 없음 → 중단
   - main ahead > 0이면 main에 직접 커밋이 있다는 뜻 → 사용자에게 경고 (CLAUDE.md 규칙 위반 가능성). 그래도 진행하면 release 브랜치 패턴으로 처리.

## Release 브랜치 생성 + 머지

4. **main 기반 release 브랜치 분기**
   ```bash
   git checkout -b release/sync-YYYY-MM-DD origin/main
   ```
   - 브랜치명 규칙: `release/sync-` + 오늘 날짜 (예: `release/sync-2026-05-22`)
   - 같은 날 두 번이면 `release/sync-YYYY-MM-DD-2` 처럼 suffix 추가

5. **develop 머지 (develop 우선 자동 해결)**
   ```bash
   git merge origin/develop -X theirs --no-edit
   ```
   - `-X theirs`: 충돌 시 develop(theirs) 채택. main의 stale한 내용 위에 develop이 우선.
   - 충돌이 아예 없으면 그냥 fast-forward 또는 일반 머지 커밋으로 진행됨.

6. **수동 검증: 중요 파일 확인**
   - `README.md`, `CONTRIBUTING.md`, `CLAUDE.md` 같은 메타 문서 — `-X theirs`로 develop 버전이 채택됐는지 확인
   - main에 의도적으로 유지하고 싶은 변경(예: 최근 README 수정)이 있다면 그 부분만 hand-edit으로 복원
   - 차이 점검:
     ```bash
     git diff origin/main..HEAD -- README.md CONTRIBUTING.md CLAUDE.md
     ```

7. **사용자에게 변경 요약 보고**
   - develop이 main에 가져오는 주요 커밋 5~10개를 `git log origin/main..HEAD --oneline | head`로 추출
   - 사용자가 보고 OK 하면 진행

## Push + PR

8. **release 브랜치 push**
   ```bash
   git push -u origin release/sync-YYYY-MM-DD
   ```

9. **기존에 있던 stale한 develop→main PR이 있으면 닫기**
   ```bash
   gh pr list --base main --head develop --state open
   # 있으면: gh pr close <num> --comment "release/sync-... 로 대체"
   ```

10. **PR 생성 (base: main, head: release/sync-...)**
    - 제목: `release: develop → main 동기화 (YYYY-MM-DD)`
    - 본문: Summary / 충돌 해결 방식 / 주요 변경 / Merge 방식 권장
    - reviewer: `206westy`
    ```bash
    gh pr create --base main --head release/sync-YYYY-MM-DD --reviewer 206westy \
      --title "release: develop → main 동기화 (YYYY-MM-DD)" \
      --body "$(cat <<'EOF'
    ## Summary

    develop의 누적 변경사항(N 커밋)을 main으로 릴리스합니다. release 브랜치에서
    develop 우선(-X theirs) 전략으로 충돌 자동 해결.

    ## 주요 변경

    - <git log 요약>

    ## Merge 방식

    **Create a merge commit 권장** — develop 히스토리 보존 + 릴리스 식별 머지 커밋 1개 생성.
    Squash/Rebase는 릴리스 패턴에 부적합.
    EOF
    )"
    ```

## 완료 메시지

11. **PR 링크 출력**
    - `https://github.com/myGLOBAL-PSK/myGLOBAL/pull/<번호>`
    - 안내: "리뷰 후 GitHub UI에서 **Merge pull request** 클릭. release 브랜치는 자동 삭제됨."

## 절대 하지 말 것

- **`git push --force origin develop:main` 같은 force-push 금지** — README.md L114-115 / CLAUDE.md 규칙 + Git Flow 정석 위반. 태그/감사기록/hotfix 흐름을 파괴.
- **main으로 직접 push 금지** — 항상 release 브랜치 → PR.
- **Squash merge 사용 금지** — develop의 58개 커밋이 main 시점에서 1개로 뭉개져 히스토리 손실.

## 트러블슈팅

- **"Base branch was modified" 에러** — GitHub UI 캐시 stale. PR 페이지 새로고침 후 재시도 또는 `gh pr merge <num> --merge --delete-branch`로 CLI 머지.
- **충돌이 남아있는 경우** — `-X theirs`로도 못 푸는 binary 파일 충돌 등. `git status`로 확인 후 hand-resolve → `git add` → `git merge --continue`.
- **main이 develop보다 의미있게 앞서있을 때** — 핫픽스가 main에만 있고 develop에 백머지 안 됐을 가능성. develop으로 cherry-pick 먼저 해서 양쪽 동기화 후 진행.

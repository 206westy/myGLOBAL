---
name: ard
description: Use when starting any work that touches tech stack decisions — adding/replacing libraries, picking a tool for a new capability (auth/cache/email/etc.), or onboarding a new feature area. Loads doc/ARD.md (Architecture Reference Document) and grounds subsequent decisions in the documented stack matrix.
---

# ARD (Architecture Reference Document)

`doc/ARD.md` 를 읽고 현재 기술 스택 매트릭스를 컨텍스트에 적재한다. 신규 도구 도입·교체·미설정 카테고리에 처음 손대는 작업 전에 반드시 실행한다.

## Workflow

1. **ARD 로드**
   - `doc/ARD.md` 를 읽는다.
   - §0 Stack Matrix 의 23 카테고리 / 채택 상태(✓ / ⚠ / ✗) 를 확인한다.

2. **현재 작업 컨텍스트 매핑**
   - 사용자의 작업이 어느 카테고리에 해당하는지 식별한다.
   - 매트릭스 상태에 따라 다음 규칙을 적용한다:
     - **✓ (사용 중)**: 해당 카테고리에 이미 채택된 도구를 사용한다. 같은 카테고리에 다른 도구를 새로 추가하지 않는다 (예: TanStack Query 가 있는데 SWR 추가 금지).
     - **⚠ (부분/한정)**: 기존 부분 채택의 한계를 사용자에게 알리고, 확장이 필요하면 ARD 를 먼저 갱신할지 확인한다.
     - **✗ (미설정)**: 신규 도구 도입을 의미한다 → 사용자에게 후보를 제시하고 선택을 받은 뒤, **코드보다 ARD 를 먼저 갱신**한다 (§0 매트릭스 + 해당 카테고리 상세 섹션 추가, Update Log 기록).

3. **CLAUDE.md / `.ruler/AGENTS.md` 와 충돌 점검**
   - ARD 의 결정과 CLAUDE.md 컨벤션이 어긋나면 사용자에게 알리고 어느 쪽을 따를지 확인.

4. **확인 메시지 출력**
   - 매트릭스 요약(✓/⚠/✗ 카운트)을 한 줄로 보고.
   - 사용자의 작업이 매핑된 카테고리와 적용될 규칙을 보고한 뒤 작업 시작.

## When NOT to use

- 단순 버그 수정·문구 수정·기존 컴포넌트 스타일 조정 등 스택 결정과 무관한 작업.
- 이미 ARD 를 같은 세션에서 로드한 경우 (재실행 불필요).

## Update protocol

신규 도구를 도입하거나 기존 도구를 교체했다면 작업 종료 전에 다음을 수행:

1. `doc/ARD.md` §0 매트릭스의 해당 행을 갱신 (✗ → ✓ 등).
2. 해당 카테고리의 상세 섹션(§1~)에 도구·버전·채택 이유를 기재.
3. `## Update Log` 에 날짜와 변경 요약 추가.

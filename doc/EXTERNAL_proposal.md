# myGLOBAL Platform — 재배치·재설계 및 운영/개발 효율화 설계도 v3

> **버전**: v3 · 2026-05-26
> **공유 범위**: PEE팀 + 당사 합의 자료 (외부 공유 가능)
> **이전 버전**: [v2/EXTERNAL_proposal.md](../v2/EXTERNAL_proposal.md)
> **상세 부록**:
> - [Appendix A — myBOT 데이터 파이프라인 선제 정리](./appendix_A_data_pipeline.md)
> - [Appendix B — GitLab CE 기반 CI/CD와 ArgoCD GitOps](./appendix_B_gitlab_cicd.md)
> - [GLOSSARY — 용어 풀이집](./GLOSSARY.md) — 모르는 단어 사전
> **근거 자료**:
> ① PEE팀 공유 ppt `myGLOBAL.pptx` (7 slides, 마스터플랜 일정 확정)
> ② 당사 4 저장소 코드 실측 (myBOT/myGLOBAL/mySITE/mySUPPORT)
> ③ 사전 미팅 회의록 + 14개 추정 보고서

---

## 한 페이지 요약

PEE팀의 통합 동기("1/N 인수인계 X, 1/1 O"와 "플랫폼간 영역 침범")는 실측 코드에서 그대로 확인된다. 마스터플랜의 4 마감(myBOT/mySUPPORT 연결 5/31, mySITE 2.0 + myATHENA Demo 6/30, GPU/mySUPPORT Go-Live 9/1, **myATHENA Go-Live 11/1**)은 현재 코드 품질 수준으로는 무리다.

본 v3는 v2의 결정 3건(Supabase 덜어내기·데이터 정리·GitOps 도입)을 유지하면서 **2건의 새로운 결정**을 추가한다:

1. **사내 GitLab CE 부서 단독 설치** — PSK 본사의 GitHub Enterprise는 PEE팀에 계정 1개만 부여되어 8 모듈 협업에 부적합. **GitLab CE (Community Edition — 오픈소스 무료판)**을 PEE팀 부서 단독으로 자체 설치하여 코드 + CI(자동 빌드/테스트) + 컨테이너 이미지 저장소를 한 도구 안에 통합.
2. **용어 풀이 강화** — v2까지의 추상 용어("계약", "런타임" 등)를 일상어로 풀어 쓰고, 처음 등장 용어에 짧은 괄호 설명을 단다. 별도 [GLOSSARY.md](./GLOSSARY.md) 용어 사전 제공.

마스터플랜과 정합되는 10개 마일스톤은 그대로.

---

## 0. 본 문서의 범위

| 범위 | 내용 |
|---|---|
| ✅ 포함 | 8(+1) 모듈 통합 운영 모델, 모노레포(여러 모듈을 한 git 저장소에 모음) 레이아웃, 게이트웨이/SSO(Single Sign-On — 한 번 로그인하면 여러 서비스 접근) 토폴로지, **Supabase 정리**, **myBOT 데이터 정리**, **사내 GitLab CE 기반 ArgoCD 배포**, 운영 인력 배분, 10개 마일스톤 |
| ❌ 비포함 | UI/UX 디자인, 신규 기능 사양, Fab(반도체 제조 라인) 내부 PEE Agent 사양(별도 문서) |

**v2 대비 변경점**:
- §10 배포 도구 진입점이 GitHub Actions → **GitLab CE 사내 자체 설치** 로 전환 (부록 B 전면 재작성)
- 모든 처음 등장 용어에 한 줄 괄호 풀이 추가
- "OpenAPI 계약" 표현을 **"API 명세서"** 로 통일 (한국어로 자연스러움)
- v2 부록 B는 v3 [appendix_B_gitlab_cicd.md](./appendix_B_gitlab_cicd.md)로 전면 갱신
- [GLOSSARY.md](./GLOSSARY.md) 별도 용어집 추가

---

## 1. 현황 진단

### 1.1 PEE팀 명시 통합 배경 (ppt slide 1)

| 항목 | 인용 |
|---|---|
| 문제 인식 | "mySITE, mySUPPORT, myBOT, myCOPQ 모두 담당자가 개인에게 국한" |
| 협업 한계 | "팀 단위 협업 어려움, 업무관여 제한적" |
| 인수인계 원칙 | "1/N (X), 1/1 (O)" — 한 사람이 여러 모듈 안 됨, 한 사람당 한 사람 인수인계만 |
| 통합 동기 | "Platform 고도화 진행에 따라 각 Platform 간 영역 침범" |

기능 매트릭스 (As-Is, ppt slide 1):

| Category | mySITE | myBOT | mySUPPORT | myATHENA |
|---|---|---|---|---|
| Dashboard | O | X | O | X |
| RAG (검색+답변 생성) | O | O | X | X |
| 전략/Guide | O | O | X | O |
| 자동 Report | O | O | X | O |
| Prediction | X | X | O | O |

→ 중복 5건, 침범 4건. 같은 기능이 여러 모듈에 흩어져 있다.

### 1.2 코드 실측으로 확인된 증거

| PEE팀 진술 | 코드 실측 증거 |
|---|---|
| "담당자가 개인에게 국한" | mySITE `main.py:1092`에 사번 218006 데스크탑 venv(파이썬 가상환경) 경로가 코드에 박힘. myGLOBAL의 Supabase는 팀장 PC Docker에서 사내망 노출 |
| "영역 침범" | myBOT↔mySITE 양방향 순환 호출(서로 부르고 또 부름), mySITE↔mySUPPORT 사이드바 상호 링크 + 같은 룰을 양쪽에 따로 구현 |
| "팀 단위 협업 어려움" | 4 저장소 중 3개가 단일 commit dump(처음부터 한 덩어리로 push). 코드 안에 `★ [Phase 6 B3 fix]` 같은 인라인 변경 이력 누적 = git 우회 |

### 1.3 보안·재현성 P0(우선 1순위) 항목

| # | 항목 | 위치 | 즉시 영향 |
|---|---|---|---|
| 1 | 평문 비밀번호 `"admin"` fallback(미설정 시 대체값) | `mySITE/modules/auth/authentication.py:32` | 환경변수 미설정 시 무인증 통과 |
| 2 | 하드코딩 비밀번호 `"jh1806@@"` | mySITE 2곳 | 코드 유출 = 영구 노출 |
| 3 | URL 파라미터 인증 우회 | `mySITE/main.py:687` `?authenticated=true` | 임의 접근 |
| 4 | API 무인증 + Supabase Service Role(전체 권한) 사용 | mySUPPORT 33개 라우트 | DB 직접 노출 |
| 5 | 빌드 설정 누락 | mySUPPORT `package.json` 등 | 클론(저장소 받기) 후 빌드 불가 |
| 6 | 인격 의존 | 사번 218006 / 팀장 PC | 한 사람 부재 = 서비스 정지 |

### 1.4 마스터플랜 정합성 (ppt slide 7)

| 모듈 | 마감 | 진단 |
|---|---|---|
| myBOT | mySITE & mySUPPORT 연결 ~5/31 | 진행 중. mySITE 1차 연결됨. 회귀 안전망(테스트) 없음 |
| myBOT | GPU 서버 Go-Live ~9/1 | GPU 인프라/모델 운영 체계 부재 |
| mySITE 2.0 | 검증 완료 ~6/30 | API 100+개, 테스트 0 → 검증 정의 자체 부재 |
| mySUPPORT | Analysis Part 이전 ~5/31 | 빌드 설정 누락으로 이전 불가 |
| mySUPPORT | Go-Live 9/1 | (위와 동일) |
| myATHENA | Demo 6/30 → Go-Live 11/1 | Strategy 6탭 골격 + 보안검토 진행. RLS(행 단위 권한) 미적용 |

**진단**: 마감은 지킬 수 있겠으나 현 품질 수준으로는 **Go-Live 후 운영 단계에서 무너질 위험이 높다**. 본 제안의 핵심은 "마감을 늦추지 않으면서 품질 기준을 끼워 넣는 순서"다.

---

## 2. 통합 6원칙

### 원칙 1. 모노레포 ≠ 단일 이미지

- **하나의 저장소**: 8 모듈 + 공유 패키지 + 인프라
- **모듈별 독립 Dockerfile / 독립 빌드 / 독립 배포 / 독립 롤백**
- 부분 장애 격리, 모듈별 1인 오너십(OWNER)을 폴더 단위로 유지

### 원칙 2. 모듈간 통신은 게이트웨이 + API 명세서로만

- 모든 모듈간 HTTP(웹 통신) 호출은 **API Gateway**(요청 받아 적절한 모듈에 전달하는 중간 서버) 통과
- 응답 형식은 `contracts/` 폴더의 **OpenAPI 명세서**(REST API 표준 설명 형식)가 단일 출처
- 모듈은 명세서에서 클라이언트 자동 생성 (codegen)

### 원칙 3. 외부 시스템에는 어댑터 게이트웨이

- **외부 의존**(SAP, OpenAI 등)은 어댑터(외부 시스템을 감싸는 중간 층)를 거쳐서만 호출
- 외부 장애가 사내 8 모듈로 전이되지 않게 차단막 역할
- 비용·감사·Rate-limit(요청 빈도 제한)·Circuit-break(장애 시 일시 차단)를 일괄 처리
- 예: `llm-gateway`(LLM 호출 어댑터), `sap-adapter`, `external-web-search`

### 원칙 4. 1/1 인수인계는 코드와 문서가 강제

- 모듈별 `OWNERS.md` + `CODEOWNERS`(git 폴더별 책임자 매핑) + `HANDOFF.md`
- **페어드 리뷰어**(옆 모듈 OWNER를 2차 리뷰어로 상호 지정): 휴가·이직 시 1순위 백업 (§12 참조)

### 원칙 5. 시크릿은 코드 밖

- 모든 평문 비밀번호 / 서비스 키 / DB URL → 모듈별 `.env.example`만. 실제 값은 사내 시크릿 관리 도구(Sealed Secrets — k8s Secret을 암호화해서 git 저장 가능하게 또는 HashiCorp Vault)
- CI에서 `gitleaks`(시크릿 스캐너) 게이트
- Pgul SSO(PSK 사내 통합 로그인)를 인증 단일 출처로

### 원칙 6. 품질 기준은 모듈 추가 시 자동 강제

- 신규 모듈 추가 시 `scripts/new-module.sh`가 표준 골격(Dockerfile, CI, 테스트, OpenAPI, OWNERS, HANDOFF, .env.example) 자동 생성
- CI 게이트: 타입 / 테스트 / gitleaks / lint(코드 스타일 검사) / API 명세서 호환성 통과 없이 머지 불가

---

## 3. To-Be 아키텍처

### 3.1 전체 토폴로지 — 4단 계층

본 아키텍처는 **4단 계층**(FE → BFF → BE 모듈 → 데이터/어댑터)으로 책임을 분리한다. 사용자가 직접 보는 화면(FE)부터 DB까지 한 방향으로만 호출이 흐르고, 반대 방향 호출은 금지된다.

```mermaid
flowchart TD
    User([사용자 브라우저])
    Pgul[Pgul SSO<br/>사내 통합 로그인]
    GW{{API Gateway<br/>모든 요청의 단일 진입점<br/>TLS · 인증 검사 · ACL · rate limit · 감사}}

    subgraph FELayer["① FE 계층 - 사용자가 직접 보는 화면 (Next.js)"]
        FEPortal[portal<br/>랜딩]
        FESite[mysite-web<br/>대시보드]
        FESup[mysupport-web<br/>예측]
        FEBot[mybot-chat<br/>채팅]
        FEAth[myathena-web<br/>전략 6탭]
    end

    subgraph BFFLayer["② BFF 계층 - FE 전용 백엔드 - FE와 1:1, 얇은 층"]
        BFFAll["Pgul JWT 검증 · 라우트 가드 · 응답 캐시·ETag · 감사 로그<br/>BE 모듈을 호출하되 비즈니스 로직 없음"]
    end

    subgraph BELayer["③ BE 모듈 계층 - 비즈니스 로직 + DB 접근"]
        BESite[mysite-api]
        BESup[mysupport-api]
        BEAth[myathena-api]
        BEBot[mybot<br/>LangGraph RAG]
    end

    subgraph AdapterLayer["④-A 어댑터 계층 - 외부 시스템 차단막"]
        Llm[llm-gateway]
        Sap[sap-adapter]
        WebAd[external-web]
    end

    subgraph DataLayer["④-B 데이터 평면"]
        DB[(PostgreSQL<br/>+ pgvector + pg_trgm)]
        Qd[(Qdrant<br/>벡터 검색)]
        Mi[(MinIO<br/>파일/이미지)]
    end

    OpenAI[OpenAI gpt-5.4<br/>외부 API]
    SAPSys[SAP ZCSR*<br/>사내 ERP]
    LocalLLM[로컬 LLM<br/>Fab GPU]

    PEE["PEE Agent<br/>Fab 설비 · 별개 망"]

    User -->|HTTPS| GW
    Pgul -.->|OIDC 토큰 검증| GW

    GW --> FEPortal
    GW --> FESite
    GW --> FESup
    GW --> FEBot
    GW --> FEAth

    FEPortal --> BFFAll
    FESite --> BFFAll
    FESup --> BFFAll
    FEBot --> BFFAll
    FEAth --> BFFAll

    BFFAll --> BESite
    BFFAll --> BESup
    BFFAll --> BEAth
    BFFAll --> BEBot

    BEBot --> Llm
    BEAth --> Llm
    BESite --> Sap
    BEBot --> WebAd

    Llm --> OpenAI
    Llm -. PEE Agent용 .-> LocalLLM
    Sap --> SAPSys

    BESite --> DB
    BESup --> DB
    BEAth --> DB
    BEBot --> DB
    BEBot --> Qd
    BESite --> Mi

    DB -.read-only 미러.-> PEE
    Qd -.미러.-> PEE
    Llm -.동일 인터페이스.-> PEE
```

#### 그림 해석 — 위에서 아래로 흐른다

| 층 | 책임 | 비유 |
|---|---|---|
| **① FE 계층** (사용자 직접 접촉) | 사용자 브라우저에서 도는 React/Next.js 화면. HTML 그리기 + 사용자 입력 받기만. 비즈니스 로직 없음. | 매장의 *진열대*. 손님이 직접 보고 만지는 곳. |
| **② BFF 계층** (FE 전용 백엔드) | FE가 호출하는 얇은 백엔드. **FE 하나당 BFF 하나** 1:1 대응. Pgul SSO 토큰 검사·응답 캐시·감사 로그를 여기서 처리. 비즈니스 로직은 안 가짐. | 매장의 *카운터 직원*. 손님(FE)이 주문 적어 가져오면 받아서 주방(BE)에 전달. 주문서 검토·기록만 하고 요리 안 함. |
| **③ BE 모듈 계층** (비즈니스 로직) | 진짜 일하는 백엔드. KPI 계산·RAG 검색·전략 워크플로 등 도메인 로직. DB 접근도 여기서. | 매장의 *주방*. 실제 요리. |
| **④-A 어댑터** (외부 차단막) | 외부 시스템 호출 단일 진입점. BE 모듈이 OpenAI·SAP를 직접 부르지 않고 항상 어댑터 경유. 외부 장애가 사내로 전이되는 것 차단. | 매장의 *식자재 납품 게이트*. 외부 업체와 단일 창구. 한 업체 망해도 매장 전체에 즉시 영향 없음. |
| **④-B 데이터** | DB·벡터 검색·파일 저장 | 매장의 *창고*. |

#### 호출 방향 — 한 방향만 허용

```
사용자 → Gateway → FE → BFF → BE 모듈 → (어댑터 또는 데이터)
```

**역방향 호출 금지** (BE가 FE 호출 안 함, 어댑터가 BE 호출 안 함). 이 규칙이 깨지면 의존성이 순환되어 추적 불가.

#### 예시 흐름 — "myBOT에 KPI 질문하기"

`사용자가 "중국 PSK 2025년 Setup Lead Time 알려줘"라고 myBOT 채팅창에 입력`:

1. **FE** (`mybot-chat`): 입력창 → 텍스트 수집 → BFF에 POST
2. **Gateway**: Pgul 토큰 검증 (한 번)
3. **BFF**: 토큰 한 번 더 검증, 사용자 권한 확인, 감사 로그 기록, BE에 전달
4. **BE 모듈** (`mybot`): LangGraph RAG 워크플로 시작
   - Qdrant 벡터 검색 (사내 매뉴얼)
   - `mysite-api` BE에 KPI 데이터 요청 (BE→BE 호출, 게이트웨이 내부 경로)
   - `llm-gateway` 어댑터에 답변 생성 요청
5. **어댑터** (`llm-gateway`): OpenAI gpt-5.4 호출, 응답 + 토큰 비용 기록
6. 응답이 역순으로 거슬러 올라가 사용자 브라우저에 SSE(서버가 데이터를 흘려보냄)로 도착

각 층의 책임이 단일하기 때문에 **장애 추적이 짧다**. 응답 지연 시 어느 층이 느린지 메트릭(Prometheus)으로 즉시 확인.

#### 왜 BFF가 필요한가 — FE → BE 직접 호출 대신

| 항목 | FE → BE 직접 | FE → BFF → BE |
|---|---|---|
| 인증 토큰 검증 | FE 코드에 분산 | BFF 한 곳 |
| 감사 로그 | 모든 BE가 자체 기록 | BFF 한 곳에서 일괄 |
| 응답 캐시 | 어렵다 | BFF에서 ETag 기반 |
| BE 변경 시 FE 영향 | FE 직접 수정 | BFF가 흡수 가능 |
| Pgul SSO 변경 | 모든 BE 코드 수정 | BFF만 수정 |
| 보안 사고 노출면 | BE 전체 | BFF만 |

BFF가 얇기 때문에 운영 부담 작고, 책임이 명확해서 잘못 설계할 여지 적음. §7.6 "BFF 역할 재정의" 표 참조.

#### Pgul SSO와 외부 시스템

- **Pgul SSO**(사내 통합 로그인): 게이트웨이가 OIDC(SSO 표준 프로토콜)로 Pgul과 연동. 사용자 한 번 로그인하면 모든 모듈에 자동 입장
- **OpenAI / SAP**: 어댑터 뒤에 있어 BE 모듈은 직접 모름. 교체 시 어댑터만 수정
- **PEE Agent**: 사내 시스템과는 *별개 망*(Fab 안). 데이터를 read-only(읽기 전용)로 미러받음. 양방향 동기화 아님.

### 3.1.1 추가 용어 풀이

- **API Gateway**: 외부에서 들어오는 모든 요청의 단일 진입점. 인증 검사·트래픽 분배·기록 등 한 곳에서.
- **TLS**: HTTPS 암호화. 통신 도청 방지.
- **ACL**: 접근 제어 목록. "이 경로는 이 역할만 접근 가능" 룰.
- **OIDC**: Pgul SSO와 게이트웨이가 토큰 주고받는 표준 프로토콜.
- **ETag**: 응답에 붙이는 버전 표식. 클라이언트가 "내가 가진 거랑 같은가" 확인용. 같으면 본문 안 보냄.
- **read-only 미러**: Fab의 PEE Agent에는 데이터를 *읽기 전용으로 복제*. 양방향 동기화 아님.

### 3.2 게이트웨이 경로 규칙

| 경로 | 대상 | 인증 | 비고 |
|---|---|---|---|
| `/` | portal | Pgul SSO | 랜딩 |
| `/dashboard/*` | mySITE | Pgul | Streamlit + FastAPI + Next.js 통합 진입점 |
| `/forecast/*` | mySUPPORT | Pgul | workload, hc-plan, relocation |
| `/chat/*` | myBOT | Pgul + rate limit 20/min | SSE(서버가 데이터를 흘려보냄) |
| `/strategy/*` | myATHENA | Pgul + 역할:cs | CIP 6탭 |
| `/api/_internal/llm/*` | llm-gateway | 내부 토큰 | 외부 노출 금지 |
| `/api/_internal/sap/*` | sap-adapter | 내부 토큰 | 외부 노출 금지 |
| `/api/_internal/*` | 모듈간 호출 | 내부 토큰 | 외부 노출 금지 |

**핵심**: 외부 시스템 호출은 모두 `/api/_internal/*` 어댑터 경유. 모듈 코드에서 OpenAI/SAP 직접 호출 금지.

### 3.3 데이터 평면

- **PostgreSQL 단독 운영** (§7 참조). Supabase 컨테이너 묶음 폐기
- **pgvector**(벡터 검색)/**pg_trgm**(유사도 검색) extension(PostgreSQL 확장 기능)은 그대로 유지
- **myATHENA의 데이터 허브 역할** 명문화 (ppt slide 2): 5 모듈 → myATHENA → myREPORT
- 모듈별 schema(스키마) 단위 격리 + Postgres role + BFF(프론트엔드 전용 백엔드)/BE 권한 모델
- Qdrant(myBOT 벡터 검색용), MinIO(객체 저장소 — 파일 보관)는 모듈 전용

---

## 4. 모노레포 레이아웃

```text
myglobal/                              ← 단일 PSK 저장소 (사내 GitLab CE에 호스팅)
├── apps/                              ← 모듈별 독립 배포 단위
│   ├── gateway/                       ← API Gateway 설정 + ACL
│   ├── portal/                        ← landing (Next.js)
│   ├── mysite-streamlit/              ← legacy UI (현 mySITE main.py + page/)
│   ├── mysite-api/                    ← mySITE FastAPI (단일 데이터 진입점)
│   ├── mysite-web/                    ← Next.js maint-rework
│   ├── mybot/                         ← LangGraph(다단계 AI 워크플로우) RAG 백엔드
│   ├── mysupport/                     ← workload/forecast Next.js
│   ├── myathena/                      ← /strategy (현 myGLOBAL 분리)
│   ├── myworks/                       ← (예정)
│   ├── myvoc/                         ← (예정)
│   ├── myreport/                      ← (예정)
│   ├── mycopq/                        ← (코드 미수신, 빈 골격)
│   ├── llm-gateway/                   ← NEW — LLM 외부 호출 단일 진입점
│   ├── sap-adapter/                   ← NEW — SAP 어댑터
│   └── external-web/                  ← NEW — 외부 웹 검색 어댑터
├── packages/                          ← 공유 라이브러리
│   ├── shared-auth/                   ← Pgul OIDC
│   ├── shared-db/                     ← PostgreSQL 클라이언트 + Drizzle(TS ORM)
│   ├── shared-types/                  ← contracts에서 자동 생성된 TS/Py 타입
│   ├── shared-ui/                     ← shadcn 공유 컴포넌트
│   ├── shared-kpi/                    ← KPI 룰 단일 구현 (mySITE/mySUPPORT 중복 해소)
│   ├── shared-prompts/                ← myBOT 프롬프트 단일 출처 (PEE Agent 동기화 대상)
│   └── shared-utils/
├── contracts/                         ← OpenAPI 명세서 단일 출처
│   ├── mysite-api.yaml
│   ├── mybot-api.yaml
│   ├── mysupport-api.yaml
│   ├── myathena-api.yaml
│   ├── llm-gateway.yaml
│   ├── sap-adapter.yaml
│   └── pee-agent.yaml                 ← 당사와 공유
├── infra/
│   └── docker/                        ← Dockerfile만 (k8s 매니페스트는 별도 deploy 저장소)
├── scripts/
│   ├── new-module.sh                  ← 모듈 추가 시 표준 골격
│   └── codegen-from-openapi.sh
├── .gitlab-ci.yml                     ← GitLab CI 정의 (변경된 모듈만 빌드/테스트)
├── CODEOWNERS
├── AGENTS.md                          ← myATHENA `.ruler/AGENTS.md` 패턴 확장
└── README.md
```

### 4.1 FE/BE 분리

- **FE (Frontend)**: portal, mysite-web, mysupport, myathena-web, mysite-streamlit (legacy)
- **BFF (Backend-for-Frontend)**: 각 FE에 1:1 대응하는 얇은 백엔드. Pgul JWT(서명된 토큰) 검증 + 라우트 가드 + 캐시
- **BE 모듈**: mysite-api, mybot, llm-gateway 등. 비즈니스 로직 + DB 접근 + 외부 어댑터 호출
- **데이터**: PostgreSQL + Qdrant + MinIO

**원칙**: FE는 BFF만, BFF는 BE 모듈만, BE 모듈은 어댑터만 호출. 4단 계층 규율로 권한·캐싱·감사를 단일 위치에 모음.

### 4.2 deploy 저장소 분리

ArgoCD GitOps를 위해 **별도 저장소** `psk-myglobal-deploy/` 운영. k8s 매니페스트(설정 파일)만 보관. 상세는 [Appendix B](./appendix_B_gitlab_cicd.md) §4 참조.

---

## 5. 모듈별 재설계 가이드

### 5.1 mySITE (가장 시급)

**현황**: Python 194k LOC + TS 129k LOC, `print()` 2,247회, 광범위 `except`(예외 처리) 635회, 평문 비밀번호 3건.

**재설계**:
1. **3-runtime(실행 환경 3종) 분리**: `mysite-streamlit` / `mysite-api` / `mysite-web`
2. **`mysite-api`를 단일 데이터 진입점으로**: Streamlit과 Next.js 모두 mysite-api 경유. 직접 DuckDB(파일 기반 분석 DB) 접근 금지
3. **OpenAPI 명세서 작성**: 외부 노출 분 `contracts/mysite-api.yaml`. 8 KPI 우선
4. **거대 파일 분할**: 5,945줄 / 5,438줄 / 5,135줄 / 4,219줄 4건 도메인 단위 분할
5. **시크릿 회전**: 평문 비밀번호 3건 즉시 회전 + git history rewrite. URL 우회 제거
6. **venv/사번 의존 제거**: `MYSITE_PYTHON_BIN` 환경변수화, Dockerfile에서 venv 빌드
7. **`print()` → 표준 logger** 일괄 변환

### 5.2 myBOT

**현황**: 30,401 LOC / 12 파일. `langgraph_complete_agentic.py` 11,401줄, `hybrid_rag_pipeline` 함수 1,576줄 + 인자 28개.

**재설계**:
1. **거대 파일 분할**: `graph/`, `nodes/`, `tools/`, `state/`, `prompts/` 5~6 파일
2. **데이터 정리 6건** (Appendix A): KB(Knowledge Base — 사내 문서) 출처 명확화 / 인덱싱(검색용 변환) 스크립트 표면화 / mySITE OpenAPI 명세서 / 마스터 데이터(공통 기준정보) / **llm-gateway 추상화** / 갱신 정책
3. **`requirements.txt` + `.env.example` + `README.md`** 필수
4. **`print()` 124회 → 표준 logger**, 광범위 `except` 425회 → 좁힌 예외
5. **프롬프트 외부화**: `packages/shared-prompts/` (PEE Agent 동기화 대상)
6. **GPU 서버 준비** (9/1): 모델 호스팅 방식(vLLM/TGI 등), 배포 단위, 모니터링

### 5.3 mySUPPORT

**현황**: 33 API, **빌드 설정 누락**, 모든 API 인증 부재, 일부 파일 3,000줄+.

**재설계**:
1. **빌드 가능 상태 복원** (P0): `package.json`/`tsconfig.json`/`next.config.*` 커밋
2. **인증 미들웨어 추가**: Pgul SSO 세션 검증
3. **Supabase Service Role → BFF 경유 + RBAC**(역할 기반 권한)
4. **거대 컴포넌트 분할**: `WorkLoadAnalysisTab.tsx` (3,274줄), `page.tsx` (2,778줄)
5. **KPI 룰 중복 해소**: `packages/shared-kpi/`로 추출
6. **공휴일 8개국 9년치 하드코딩** → 별도 JSON 또는 사내 휴일 API
7. **fail-safe(실패해도 200 OK 응답) → 정상 HTTP 코드** 정정

### 5.4 myATHENA (=myGLOBAL)

**현황**: 유일한 정상 git 운영, AI 거버넌스 모범 사례. PRD/실제 브랜드 혼재, Service Role + RLS 미적용.

**재설계**:
1. **브랜드 정합화**: PRD/메타데이터 동기화
2. **인증 모델 이관**: Service Role → BFF + RBAC (§7 BFF 재정의 참조)
3. **strict TypeScript 복원**: `next.config.ts` lint 무시 해제, strictNullChecks/noImplicitAny on (단계적)
4. **PR 사이즈 통제**: CI 게이트 lines-changed 한도 (27,699줄 단일 PR 재발 방지)
5. **`.ruler/AGENTS.md` 패턴 모노레포 루트로 승격**

### 5.5 코드 미수신 4 모듈

- 모노레포에 **빈 골격**(`apps/<name>/README.md` + OWNERS + OpenAPI placeholder)만
- `scripts/new-module.sh` 사용 가이드
- myREPORT는 데이터 소비자 → 명세서 명시된 endpoint만 호출

---

## 6. myBOT 데이터 파이프라인 정리

myBOT은 **답변을 만들기 위해 5종 데이터에 의존**한다. 코드만 fork(복제)해서 PEE Agent를 만들면 즉시 발산한다. **데이터 정리가 PEE Agent 미러(똑같이 동작하게 만들기)의 진입 조건**이다.

상세는 [Appendix A](./appendix_A_data_pipeline.md). 본문에는 요약만.

### 6.1 myBOT 데이터 입력 5종

| # | 데이터 | 출처 | 갱신 | 결합도 |
|---|---|---|---|---|
| ① | 정적 KB 파일 (jsonl/json) | 사내 매뉴얼/SOP/GCB | 일배치 추정 | 낮음 |
| ② | Qdrant 벡터 인덱스 (검색용 변환 결과) | KB 인덱싱 결과 | KB 갱신 시 | 중간 |
| ③ | mySITE KPI API | mySITE FastAPI :8001 | 실시간 | **매우 높음** |
| ④ | 마스터 데이터 캐시 (Equip ID 등 공통 기준정보) | (불명) | 재시작만 | 중간 |
| ⑤ | Supabase 대화 히스토리 | 사용자 입력 | 실시간 | 중간 |

추가 외부 의존: ⑥ LLM (gpt-5.4, 직접 호출), ⑦ 웹 검색.

### 6.2 선제 정리 작업 6건

| # | 작업 | 시한 | 책임 |
|---|---|---|---|
| 1 | KB 파일의 출처/저장 위치 명확화 | M1 5/31 | myBOT OWNER + 데이터팀 |
| 2 | Qdrant 재인덱싱(KB → 벡터 변환) 스크립트 표면화 | M2 6/15 | myBOT OWNER |
| 3 | mySITE KPI 응답 OpenAPI 명세서 작성 | **M3 6/30** | mySITE OWNER + myBOT OWNER (ppt 마감 정합) |
| 4 | 마스터 데이터 출처 + 갱신 메커니즘 | M3 6/30 | myBOT OWNER + 데이터팀 |
| 5 | LLM 호출 추상화 (`llm-gateway`) | M4 7/31 | 당사 + myBOT OWNER |
| 6 | 데이터 갱신 빈도 정책 합의 | M2 6/15 | PEE팀장 + 당사 |

### 6.3 핵심 결과물 — llm-gateway

| 항목 | 내용 |
|---|---|
| 위치 | `apps/llm-gateway/` (BE 모듈) |
| 입력 | 표준 프롬프트 + 모델명 |
| 출력 | 표준 응답 |
| 라우팅 | OpenAI / 로컬 LLM (PEE Agent용) 정책 선택 |
| 부가 기능 | 비용 추적 / 토큰 마스킹(민감정보 가리기) / Rate-limit / Circuit-break |
| 효과 | myBOT 코드는 LLM 종류 무지. PEE Agent도 같은 게이트웨이 사용 |

---

## 7. Supabase 의존 정리 — PostgreSQL 단독 운영

### 7.1 결론

**Supabase BaaS 묶음을 폐기하고 PostgreSQL 단독 운영으로 전환**한다. 단, pgvector / pg_trgm extension은 그대로 유지.

용어:
- **Supabase**: PostgreSQL을 묶음 상품으로 만든 BaaS(Backend as a Service — 백엔드 기능 묶음 제공 서비스). Postgres + Auth + Realtime + Storage + Edge Functions + Studio UI 묶음
- **BaaS**: 백엔드 기능을 통째로 묶어 제공하는 서비스 (Supabase, Firebase 등)

### 7.2 왜 그래야 하는가 — 6가지 근거

1. **가치 제공 거의 없음**
   - Supabase의 핵심 가치(BaaS 묶음 — Auth/Realtime/Storage/Edge/RLS) 중 단 하나도 운영에 활용 안 함
   - Postgres + pgvector + pg_trgm만 쓰는데 이는 standalone(독립 운영) PostgreSQL에서 동일하게 가능

2. **RLS는 양면성이 있는 도구**
   - 권한 로직이 SQL에 분산
   - ABAC(속성 기반 권한 — "한국 공장 데이터만" 같은 세밀한 룰)를 SQL로 표현하기 어려움
   - 디버깅 시 여러 정책을 동시에 확인해야 함
   - BFF의 RBAC + BE 모듈의 ABAC 로 책임 분산하는 게 깔끔

3. **FE에 DB 클라이언트가 포함된 구조 (Supabase JS)**
   - BFF 경유 방식 채택 시 Supabase JS의 장점 활용 어려움
   - FE → BFF → BE → DB 4단 구조에서 Supabase JS는 군더더기

4. **로컬 운영 — Cloud 동기화 가치 없음**
   - Supabase의 가치 중 하나는 "로컬 dev ↔ Cloud prod 일치"
   - 운영도 로컬(사내 Docker)이면 그 가치가 0

5. **도구 선택지 사전 차단**
   - Supabase CLI에 묶이면 마이그레이션·ORM·관리 UI 선택지가 좁아짐
   - Drizzle/Kysely/Prisma/sqitch 등 표준 도구 선택 자유 확보

6. **종속성 + 복잡도**
   - Supabase 컨테이너 묶음: Postgres + GoTrue + PostgREST + Realtime + Storage + Studio
   - 안 쓰는 컴포넌트도 같이 실리고, 메모리·디스크 점유

### 7.3 활용 vs 미활용 매트릭스

| Supabase 컴포넌트 | 현재 사용 | 대체 |
|---|---|---|
| Postgres | ✅ | 그대로 Postgres (자체 호스팅) |
| pgvector | ✅ | extension — `CREATE EXTENSION vector;` 한 줄 |
| pg_trgm | ✅ | 동일 — 표준 extension |
| Auth (GoTrue) | ❌ | Pgul SSO + BFF JWT 검증 |
| Realtime | ❌ | 필요 시 BFF가 WebSocket/SSE |
| Storage | ❌ | 필요 시 MinIO 또는 파일시스템 |
| Edge Functions | ❌ | BFF / BE 모듈에 흡수 |
| RLS | 예정→폐기 | BFF/BE의 RBAC + ABAC |
| Supabase JS (FE) | 제거 대상 | 없음 — FE는 BFF만 호출 |
| Supabase CLI | ✅ | Drizzle Kit / sqitch 등 |
| Supabase Studio | 선택 | pgAdmin / DBeaver / TablePlus |

**→ 6개 핵심 컴포넌트 중 2개만 활용 (33%)**. 종속성 대비 가치 회수율 낮음.

### 7.4 PostgreSQL 단독의 장점

- **단순함** — 컨테이너 1개. 장애 분석 시 추적 경로 짧다
- **도구 선택 자유** — 마이그레이션·ORM·UI 모두 팀 선택
- **버전·Extension 통제** — Postgres 버전을 팀이 직접. extension 추가 자유
- **표준 운영 도구** — `pg_dump`(백업)/`pg_basebackup`/WAL 복제/`pg_stat_statements`(쿼리 성능 통계)
- **라이선스 명확** — PostgreSQL License (MIT 유사 — 자유로움)
- **학습·채용 표준** — "Postgres 경험"은 표준, "Supabase 경험"은 좁다

### 7.5 PostgreSQL 단독의 단점 (정직하게)

| 단점 | 설명 | 완화 |
|---|---|---|
| Supabase Studio 같은 무료 GUI 손실 | 데이터 확인이 살짝 번거로워짐 | pgAdmin/DBeaver 무료 |
| Auth (GoTrue) 묶음 손실 | 자체 Auth 구현 필요 | Pgul SSO 사용 → 자체 Auth 불필요. 손실 아님 |
| 마이그레이션 CLI 손실 | Supabase CLI의 빠른 prototype 손실 | Drizzle Kit이 더 강력 |
| 사용자 익숙함 손실 | 팀이 Supabase에 익숙해진 만큼 학습 비용 | 1~2주 학습 |
| RLS 일관성 자동 부재 | "DB가 강제하는 마지막 방어선" 손실 | BE 코드 검증 강화 + 가장 민감 테이블만 RLS 유지 |

**총평**: 단점은 대부분 "익숙함의 비용"이고, 운영 1년차에 회수됨.

### 7.6 BFF 역할 재정의 (핵심)

> Supabase JS가 FE에 있을 때 BFF의 역할은 얇았다(라우팅·SSO 정도). PostgreSQL 단독으로 가면 BFF가 **권한·DB 접근·캐싱·감사의 단일 진입점**. 책임이 명확해지지만 잘못 설계하면 거인이 됨 — **BE 모듈로 책임 분산** 필수.

| 책임 | BFF 단계 | BE 모듈 단계 |
|---|---|---|
| 인증 (Authentication — 누구인지 확인) | **BFF** — Pgul JWT 검증, 세션 컨텍스트 생성 | BFF user-context 신뢰 |
| 인가 — RBAC (역할 기반 권한) | **BFF** — 라우트 가드 | route guard 통과 가정 |
| 인가 — ABAC (속성 기반 권한) | BFF는 1차만 (횡단 차단) | **BE** — 도메인 룰 |
| 비즈니스 룰 | BFF에 두지 않음 | **BE** — 코드 한 곳, 테스트 가능 |
| DB 접근 | BFF는 DB 직접 호출 안 함 | **BE** — Drizzle/Kysely로 쿼리 |
| 캐싱 | **BFF** — 응답 캐시, ETag | BE는 도메인 캐시만 |
| Rate-limit | **BFF** — IP·user 단위 | BE는 외부 API 한도 (어댑터에서) |
| 감사 로그 | **BFF** — 요청·응답 메타데이터 | BE는 도메인 이벤트 로그 |
| 외부 시스템 호출 | BFF는 직접 호출 안 함 | BE → 어댑터 (llm-gateway/sap-adapter) |

### 7.7 마이그레이션 도구

| 도구 | 특징 | 추천 |
|---|---|---|
| **Drizzle Kit** | 스키마 = TS 객체, 타입 안전성, 자동 생성 | **1순위** — TS strict 정합 |
| Kysely | Query Builder, 타입 추론 우수 | ORM 무거움 회피 시 |
| Prisma | 풀 ORM, 마이그레이션·Studio 포함 | 풀스택 ORM 선호 시 |
| node-pg-migrate | 순수 SQL, 가볍고 단순 | ORM 안 쓰고 SQL 직접 |
| sqitch | DBMS 중립, revert/verify 강함 | 대규모 스키마 추적 |

### 7.8 전환 단계

1. 신규 마이그레이션부터 Drizzle Kit으로 작성 (기존 18개는 그대로 유지)
2. FE의 Supabase JS 호출을 BFF 엔드포인트 호출로 모듈별 점진 교체
3. Supabase 로컬 컨테이너 → `postgres:16-alpine` (extension은 동일 활성)
4. Supabase CLI는 마이그레이션 export 후 폐기 (보조 도구로만 유지)
5. RLS는 신규 정책 추가 중단 → 기존 정책 BE 권한 모델로 이관

**일정**: M3(6/30) Drizzle 도입 → M5(8/31) FE Supabase JS 제거 완료 → M7(10/15) RLS 정리 → M8(11/1) Postgres 단독 운영.

---

## 8. 운영 토폴로지

### 8.1 환경 분리

| 환경 | 호스트 | 용도 |
|---|---|---|
| dev | 개발자 PC (Docker Compose) | 1-command 전체 기동 |
| **staging** (QA 환경) | 사내 k3s 클러스터 (~M2 신설) | MR(Merge Request) 머지 후 자동 배포, QA |
| **prod** | 사내 k8s 클러스터 (Linux, ~M6) | tag/release 트리거 배포 |

**중요**: 현재는 staging 환경 자체가 부재한 것으로 보인다 (ppt leadership 자료 §단기 관점 참고). **별도 가벼운 물리서버 증설** 필요 — 개발자 PC에서 검증하기엔 무리.

### 8.2 호스트 OS — Linux 권장

현 Windows Server + WSL2 Docker는 자원 페널티가 크다:

| 자원 | Windows 명목 | WSL2 가용 | 페널티 |
|---|---|---|---|
| CPU | 12 core | 6 core | **-50%** |
| RAM | 256 GB | 128 GB | **-50%** |
| 디스크 I/O | NTFS | WSL2 ext4 VHD | random I/O 30~50% 저하 |
| Docker Desktop 오버헤드 | — | vmmem 상시 1~2GB · GC 시 4~5GB | 고정 비용 |

**권장**: Step 1 (PoC, M2) Windows + WSL2에 k3s. Step 2 (운영, M6 또는 M9) Linux 베어메탈(전용 물리 서버) 또는 VM 이전.

### 8.3 시크릿 관리

- dev: `.env.local` (gitignore — git에 안 올림)
- staging/prod: Sealed Secrets (간단) 또는 External Secrets + Vault (정석)
- CI에서 시크릿 주입 → 컨테이너 env로
- 평문 비밀번호 / 서비스 키 / DB URL은 코드/저장소에 절대 없음

### 8.4 인증 (Pgul SSO)

- 게이트웨이가 OIDC RP(Relying Party — SSO를 사용하는 쪽). 모든 요청은 게이트웨이에서 세션 토큰 검증
- 모듈은 게이트웨이가 서명한 `X-User-Id`, `X-User-Roles` 헤더만 신뢰
- 모듈 자체 비밀번호 모두 제거
- API Key 인증(외부 호출)은 게이트웨이의 별도 ACL

### 8.5 관측가능성(Observability — 시스템 내부 상태를 외부에서 알 수 있는 능력)

- 로그: 컨테이너 stdout → Loki(로그 중앙 수집기). `print()` 모두 제거 후 표준 logger
- 메트릭(숫자 지표): Prometheus(메트릭 수집 도구) exporter. RED(Rate / Errors / Duration — 초당 요청·실패율·응답시간) 모듈별
- 트레이싱(요청 경로 추적): OpenTelemetry. 게이트웨이가 trace-id 발급
- 알람: 모듈별 SLO(Service Level Objective — 서비스 품질 목표). 1차 Slack, 2차 호출

### 8.6 데이터 백업

- PostgreSQL: `pg_dump` 일일 + Point-in-Time Recovery(특정 시점 복구)
- DuckDB(분석 캐시): 재생성 가능 → 백업 비대상, 스크립트 코드화
- Qdrant: 일일 snapshot
- MinIO: replication(복제)

---

## 9. 개발 워크플로

### 9.1 Git Flow

myATHENA 현 패턴 채택:
- `feature/<owner>-<topic>` → `develop` (MR)
- `develop` → `main` (release MR)
- 핫픽스: `hotfix/<topic>` → `main` 직접 + `develop` 백포트
- `main`/`develop` 직접 push 금지

GitLab에서는 PR을 **MR(Merge Request)**로 부른다. 같은 개념.

### 9.2 MR 룰

| 항목 | 룰 |
|---|---|
| 사이즈 | 1,000 lines 초과 시 CI 경고, 5,000 초과 시 차단 |
| 리뷰 | CODEOWNERS 1명 + 페어드 리뷰어 1명 = 2명 승인 |
| CI 게이트 | lint / type / unit test / gitleaks / contract-diff(API 명세서 변경 확인) |
| 머지 방식 | squash(여러 commit 하나로 합침) + MR 제목이 commit message |
| 인라인 변경 로그 금지 | `★ [Phase 6 fix]` 같은 코드 안 변경 이력 금지 |

### 9.3 CI 게이트 (GitLab CI)

상세는 [Appendix B](./appendix_B_gitlab_cicd.md) §11. 핵심:
- paths-filter(파일 변경 감지)로 변경된 모듈만 빌드 → 8 모듈에서도 MR당 평균 1~2분
- contract-check: API 명세서 깨지는 변경 차단
- Cosign(이미지 디지털 서명) + Trivy(취약점 스캔) — CRITICAL 차단

### 9.4 1/1 인수인계 표준

각 `apps/<module>/HANDOFF.md`:
- 환경 재현 절차
- 시크릿 위치 (Vault 경로)
- 배포 명령 + 롤백 명령
- 알려진 이슈
- 의존성 (상류/하류/공유 패키지)

인수인계 시점에 후임자가 모두 ✅ 확인 후 OWNERS MR.

### 9.5 코드 품질 기준 (lint·테스트·시크릿 검사 등 최소 룰)

| 항목 | 적용 |
|---|---|
| 파일 크기 | 800 LOC — CI 1,500 경고, 3,000 차단 |
| 함수 크기 | 50 LOC, 인자 5개 |
| 중첩 | 4 단계 |
| 광범위 `except Exception` | 금지 — 좁힌 예외 또는 `# noqa` |
| `print()` / `console.log` | 금지 — 표준 logger만 |
| 입력 검증 | 시스템 경계 zod/pydantic 필수 |
| 시크릿 하드코딩 | 금지 (gitleaks 게이트) |

기존 코드는 grandfather(기존 코드는 제외), 신규/수정 시 단계적 적용.

---

## 10. 배포·운영 — 사내 GitLab CE + ArgoCD 기반 GitOps

PEE팀이 가장 어려워하는 영역이다. 상세는 [Appendix B](./appendix_B_gitlab_cicd.md). 본문은 핵심 결정사항만.

### 10.1 도구 선택 — GitHub Enterprise 대신 GitLab CE

**제약 인식**:
- PSK 본사는 GitHub Enterprise(상용 git 호스팅)를 표준으로 운영
- PEE팀은 GitHub Enterprise 계정 **1개**만 보유 → 8 모듈 OWNER 각자 계정 못 가짐 → 1/1 인수인계 정책 불가능

**결정**: **GitLab CE(Community Edition — 오픈소스 무료판) 사내 자체 설치**. 부서 단독 운영. 사내 보안팀 승인 후 진행.

### 10.2 도구 스택

| 도구 | 역할 | 비용 |
|---|---|---|
| **GitLab CE** | 코드 저장 + CI(자동 빌드/테스트) + 컨테이너 이미지 저장소 + 이슈 관리 통합 | 오픈소스 무료 |
| **GitLab Runner** | CI 작업을 실제 실행하는 워커 | 오픈소스 무료 |
| **k3s** (PoC) → **k8s** (운영) | 컨테이너 오케스트레이션 (여러 컨테이너 자동 배치/복구) | 오픈소스 무료 |
| **ArgoCD** | git → 클러스터 자동 동기화 | 오픈소스 무료 |
| **ArgoCD Image Updater** | 새 이미지 자동 감지 → 매니페스트 자동 갱신 | 오픈소스 무료 |
| **Sealed Secrets** (PoC) → **Vault** (운영) | 시크릿 관리 | 오픈소스 무료 |
| **Prometheus + Grafana + Loki** | 모니터링 + 로그 + 시각화 | 오픈소스 무료 |

**총 신규 라이선스 비용 0원**. 인프라 비용(서버·디스크)만.

### 10.3 저장소 2개 (GitLab Group 안)

| 저장소 | 역할 | 권한 |
|---|---|---|
| `pee-group/myglobal` | 소스 코드 + Dockerfile + OpenAPI 명세서 | 개발자 |
| `pee-group/myglobal-deploy` | k8s 매니페스트 (어떤 이미지가 어느 환경에 있다) | DevOps + 모듈 OWNER |

권한 분리: 개발 권한 ≠ 운영 권한. 운영 SSH 접근 차단 가능, deploy 저장소 push만이 운영 변경 통로.

### 10.4 3가지 원칙

1. **Build once, Deploy many** — 빌드는 CI에서 1회. 운영에서 재빌드 안 함
2. **Immutable tags for prod** — 운영은 `mybot-api:1.4.2`처럼 절대 안 바뀌는 태그만. `latest`(움직이는 태그) 안 씀
3. **Promotion is tag move** — 스테이징 → 운영 승격은 이미지 재빌드가 아니라 매니페스트의 `newTag` 한 줄 갱신 MR

### 10.5 흐름 한 페이지

```mermaid
flowchart LR
    Dev([개발자]) --> Code[myglobal 저장소<br/>GitLab CE]
    Code --> CI[GitLab CI<br/>빌드/테스트]
    CI --> Reg[(GitLab Container Registry<br/>이미지 저장소)]
    Reg -. 새 태그 감지 .-> Upd[ArgoCD Image Updater]
    Upd --> Deploy[myglobal-deploy 저장소<br/>GitLab CE]
    Deploy --> Argo[ArgoCD]
    Argo --> K8s[(k3s/k8s 클러스터)]
```

MR 머지 → 운영 반영 ~12분 (단일 모듈, DB 변경 없음).

### 10.6 배포 시나리오 4종 (요약)

| 시나리오 | 설명 | 소요 시간 |
|---|---|---|
| A. 일반 버전업 | DB 변경 없음. CI → Registry → 자동 stage → 수동 prod MR | ~12분 |
| B. 롤백 | 이전 불변 태그로 즉시 복귀. 이미지 재빌드 없음 | ~90초 |
| C. DB 마이그레이션 동반 | EMC (Expand-Migrate-Contract — 무중단 DB 변경 3단계) 패턴. Sync Wave로 순차 적용 | 1~7일 |
| D. 신규 모듈 추가 | `scripts/new-module.sh` + Application 정의 1개 추가. 기존 7 모듈 영향 0 | 1일 |

상세 mermaid 다이어그램은 Appendix B §10 참조.

### 10.7 PEE팀 흔한 질문 (선제 답변, Appendix B §18 발췌)

- **Q. PSK 본사 표준이 GitHub Enterprise인데 GitLab을 써도 되나?**
  A. 부서 단독 운영은 표준 위반 아님. 본사 표준은 본사 코드/협업에 적용, 부서 내부 도구는 부서 자율. 단 사내 보안팀 승인 필요.

- **Q. ArgoCD가 죽으면 운영도 죽나?**
  A. 아니오. ArgoCD는 동기화 도구일 뿐, 운영 트래픽 경로에 없음.

- **Q. 도커 컴포즈로도 충분하지 않나?**
  A. 모듈 1~2개면 그렇지만 8 모듈 + 1년 운영이면 추적 불가.

- **Q. 비용은?**
  A. 모든 도구 오픈소스 무료. 인프라 비용만.

- **Q. 누가 ArgoCD 관리?**
  A. 인프라/DevOps 책임자 1명 겸직 30% (§12 운영 인력).

---

## 11. 마스터플랜과 정합되는 10개 마일스톤

ppt slide 7 마감 그대로 존중하면서 본 제안의 품질 정리 작업을 끼워 넣는다.

| M | 기간 | 모듈 | 핵심 산출물 | 마스터플랜 정합 |
|---|---|---|---|---|
| **M0** | ~5/24 | 전체 | **P0 보안 4건** (평문 비밀번호 회전 + mySUPPORT 빌드 설정 복원) | (안전망) |
| **M1** | ~5/31 | myBOT/mySITE/mySUPPORT | OpenAPI 명세서 초안 + 데이터 정리 작업 1 (KB 출처) + **GitLab CE 설치 PoC** | ppt: mySITE 1차 연결 + mySUPPORT 이전 5/31 |
| **M2** | ~6/15 | 인프라 | **모노레포 골격 + k3s + ArgoCD PoC + staging 환경 신설** + 데이터 작업 2, 6 | (사전 준비) |
| **M3** | ~6/30 | myATHENA/mySITE | **myATHENA Demo + mySITE 2.0 검증** + RLS 1차 + 데이터 작업 3, 4 + Drizzle 도입 | ppt: 각각 6/30 |
| **M4** | ~7/31 | mySITE/myBOT | mySITE 3-runtime 분리 + 거대 파일 1차 분할 + **llm-gateway 신설 (데이터 작업 5)** | (이관) |
| **M5** | ~8/31 | mySUPPORT/myBOT | mySUPPORT Pgul 미들웨어 + Supabase JS FE 제거 60% + myBOT 거대 파일 분할 | (Go-Live 준비) |
| **M6** | **9/1** | myBOT/mySUPPORT | **myBOT GPU Go-Live + mySUPPORT Go-Live (ArgoCD 운영 첫 모듈)** + Linux 클러스터 검토 | ppt: 양쪽 9/1 |
| **M7** | ~10/15 | myATHENA | RLS 정리 → BE 권한 모델 / Vault 도입 / Cosign+Trivy 게이트 강제 | (Go-Live 준비) |
| **M8** | **11/1** | myATHENA | **myATHENA Go-Live + 8 모듈 통합 운영 시작 (ArgoCD 풀 운영)** + Supabase 컴포넌트 폐기 완료 | ppt: 11/1 |
| **M9** | ~12/15 | 전체 | 관측가능성 1차(Loki+Grafana) + 인수인계 표준 모든 모듈 + Linux 클러스터 이관 / Q4 회고 | (정착) |

**M0~M3은 ppt 마감과 1:1 정합**. M4~M5는 품질 정리 작업으로 Go-Live(M6/M8) 직전에 흡수.

---

## 12. 운영 인력 배분 — 같은 8명으로 더 안전하게

ppt leadership 자료가 제안한 모델 채택. **증원 없이 구조로 위험 완화**.

| 역할 | 인원 | 비고 |
|---|---|---|
| **① 모듈 OWNER** | 8명 | 현재와 동일. 1인 1모듈 1차 담당. 변경의 최종 책임자 |
| **② 페어드 리뷰어** | 8쌍 신규 | 옆 모듈 담당자를 2차 리뷰어로 **상호 지정**. 휴가·이직 시 1순위 백업. 코드 리뷰 의무 |
| **③ 아키텍처 표준 책임자** | 1명 겸직 30% | 8명 중 1명. 모듈 간 인터페이스(API 명세서)와 표준 일관성 |
| **④ 인프라/DevOps 책임자** | 1명 겸직 30% | 8명 중 1명. **GitLab + ArgoCD + Harbor + 호스트 환경** 운영. 장애 대응 1차 |
| **⑤ 테스트 자동화 관리자** | 1명 겸직 20% | 8명 중 1명. CI 게이트 + 회귀 안전망 |
| **⑥ 전담 책임자** | 1명 필수 | 설계/구현/운영 결정권자. 당사(RTM) 소통 통로 |

**핵심**:
- 본업(담당 모듈)은 그대로. 일부 인원에게 시간 20~30% 겸직 부여
- 페어드 리뷰어는 신규 채용 아니라 **상호 지정**. 비용 0
- 개발/구현은 바이브코딩 하네스(LLM 기반 코딩 도우미) 활용, 기획·검증에 집중

### 12.1 페어드 리뷰어 매칭 (예시)

| 모듈 | OWNER | 페어드 리뷰어 |
|---|---|---|
| myBOT | A | B (mySITE OWNER) |
| mySITE | B | A (myBOT OWNER) — RAG와 데이터 결합 깊음 |
| mySUPPORT | C | D (myATHENA OWNER) — 둘 다 forecast/strategy 도메인 |
| myATHENA | D | C |
| myWORKS | E | F (myVOC OWNER) |
| myVOC | F | E |
| myREPORT | G | H (myCOPQ OWNER) — 데이터 소비 모듈 |
| myCOPQ | H | G |

페어드는 도메인 인접성으로 결정. 휴가·이직 시 즉시 백업.

---

## 13. 의사결정 권한 매트릭스

| 결정 | 권한자 | 시한 |
|---|---|---|
| 모노레포 채택 여부 | PEE팀장 + 당사 책임자 | M0 이전 |
| **사내 GitLab CE 도입 (사내 보안팀 승인 포함)** | PEE팀장 + PSK 보안팀 | M1 이전 |
| Supabase 덜어내기 채택 | PEE팀장 + 데이터팀 | M2 이전 |
| ArgoCD 기반 GitOps 채택 | PEE팀장 + DevOps | M1 이전 |
| 인증 통합(Pgul) | PSK 보안팀 + PEE팀장 | M2 이전 |
| mySITE 3-runtime 분리 | mySITE OWNER | M4 이전 |
| GPU 서버 사양/모델 | myBOT OWNER + 인프라팀 | M6 이전 |
| myATHENA portal 분리 | myATHENA OWNER | M8 이후 |
| Linux 호스트 이관 | PEE팀장 + 인프라팀 | M9 |

---

## 14. 부록

### 14.1 받지 못한 4(+1) 모듈

| 모듈 | ppt 명시 역할 | 상태 |
|---|---|---|
| mySERVICE / GCB | Data Source (원천 데이터) | Go-Live, 코드 미수신 |
| myWORKS | B.P.(Best Practice — 모범 사례) & Workspace, Eng'r Level & 교육 | Go-Live, 코드 미수신 |
| myVOC | Customer & Document, Customer Managing | On Developing |
| myREPORT | Global Status Report | On Developing |
| myCOPQ | (slide 1만 언급) | 코드 미수신, 역할 불명확 |

본 제안 채택 시 동일 골격 적용 가능. 4 모듈 분석/이관 추가 요청 권장.

### 14.2 v2 → v3 변경 요약

| 영역 | v2 | v3 |
|---|---|---|
| CI 도구 | GitHub Actions | **GitLab CI (사내 GitLab CE 자체 설치)** |
| 컨테이너 이미지 저장소 | Harbor | **GitLab Container Registry 내장** (Harbor 옵션 유지) |
| 도구 통합도 | 코드(GitHub) + CI(GitHub Actions) + Registry(Harbor) 3개 | **코드 + CI + Registry 한 도구(GitLab CE) 안** |
| 본사 표준 충돌 | 미인식 | **부서 단독 운영 명문화** |
| 용어 풀이 | 일반 IT 전제 | **모든 어려운 용어에 한 줄 풀이 + 별도 GLOSSARY 제공** |
| "OpenAPI 계약" | 그대로 | **"API 명세서" 로 통일** |
| 마일스톤 M1 | OpenAPI 초안 | OpenAPI 초안 + GitLab CE 설치 PoC 추가 |

### 14.3 용어집

처음 보는 단어는 **[GLOSSARY.md](./GLOSSARY.md)** 참조. 본 문서 본문에서는 핵심 용어만 첫 등장 시 괄호로 짧게 풀이.

---

*EXTERNAL v3 끝.*

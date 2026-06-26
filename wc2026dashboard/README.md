# 2026 북중미 월드컵 진출 확률 대시보드

48개국·12개조(A~L) 조별리그 현황을 한눈에 보고, **모든 국가를 클릭**하면 그 팀의
지난 경기 스코어·승점, 예정된 경기, 그리고 **32강 진출 확률과 모든 경우의 수**를
보여주는 정적 대시보드입니다.

- **매일 한국시간 14:00 자동 갱신** (GitHub Actions cron → GitHub Pages 배포)
- **진출 확률**: 팀 전력 기반 **몬테카를로 시뮬레이션 5만 회** (조 3위 중 상위 8팀
  와일드카드까지 반영)
- **경우의 수**: 잔여경기 결과를 **전수계산**하여 진출 확정/탈락/조건부를 정확히 판정
- 유료 API 불필요 — 조편성·일정은 내장, 스코어만 **TheSportsDB 무료 API**(가입 없이 동작)로
  연동. football-data.org 로도 전환 가능.

## 2026 포맷

- 48개국, 12개조(A~L), 각 조 4팀, 각 팀 3경기.
- **각 조 1·2위(24팀) + 각 조 3위 중 상위 8팀(8팀) = 32강**.
- 이후 32강 → 16강 → 8강 → 4강 → 결승 토너먼트.

## 구조

```
data/            정적 진실원본(조편성·일정). 2025-12-05 최종 추첨 확정값
  teams.json     48개국: 코드/한글명/국기/Pot/전력(rating)
  groups.json    A~L 시드 순서
  fixtures.json  조별 72경기 (canonical 라운드로빈으로 생성)
engine/          공유 계산 로직(엔진+프론트 타입 공유)
  standings.ts   FIFA 타이브레이커 순위표 + 조 3위 교차 8팀 선정
  strength.ts    FIFA랭킹→전력, Poisson 스코어 모델
  montecarlo.ts  잔여경기 N회 시뮬레이션 → 팀별 진출 확률
  scenarios.ts   잔여경기 전수계산 → 진출 확정/탈락/필요조건
scripts/
  bootstrap-fixtures.ts  fixtures.json 재생성
  fetch-results.ts       football-data.org 스코어 → public/data/results.json
  compute.ts             엔진 실행 → public/data/dashboard.json
src/             React + Vite 프론트엔드(개요 + 팀 상세)
public/data/     생성 산출물(dashboard.json, meta.json, results.json)
.github/workflows/update.yml  매일 14:00 KST 갱신·배포
```

## 로컬 실행

```bash
npm install
npm run compute     # public/data/dashboard.json 생성(스코어 없으면 일정만)
npm run dev         # http://localhost:5173
```

기타 스크립트:

```bash
npm test            # 엔진 + 파서 단위 테스트(vitest)
npm run fetch       # 스코어 연동(기본 TheSportsDB, 키 불필요)
npm run build       # 정적 빌드(dist/)
npm run bootstrap   # fixtures.json 재생성
```

### 스코어 소스 선택

| 환경변수 | 기본값 | 설명 |
|---|---|---|
| `SOURCE` | `thesportsdb` | `thesportsdb` / `footballdata` / `none` |
| `SPORTSDB_KEY` | `3` | TheSportsDB 키(무료 테스트키 `3`로 동작) |
| `SPORTSDB_LEAGUE_ID` | (자동탐색) | 지정 시 리그 탐색 생략 |
| `SPORTSDB_SEASON` | `2026` | 시즌 |
| `FOOTBALL_DATA_API_KEY` | — | `SOURCE=footballdata`일 때 필요 |

```bash
# 예: TheSportsDB로 스코어 받아 재계산
npm run fetch && npm run compute
```

## 배포 설정 (GitHub Pages)

1. **Pages 활성화**: 리포지토리 → Settings → Pages → *Build and deployment* →
   **Source: GitHub Actions**.
2. **스코어 자동 연동**: 기본값이 **TheSportsDB**라 별도 키 없이 동작합니다. 더 안정적인
   소스를 원하면 Settings → Secrets and variables → Actions 에서 `SPORTSDB_KEY`(TheSportsDB
   유료키) 또는 `FOOTBALL_DATA_API_KEY`(+ Variable `SOURCE=footballdata`)를 등록하세요.
   연동이 안 돼도 일정·확률·경우의수는 정상 동작하고 스코어만 비어 있습니다.
3. `.github/workflows/update.yml` 이 매일 **14:00 KST(05:00 UTC)** 에 스코어 연동 →
   재계산 → 빌드 → 배포를 수행합니다. Actions 탭에서 **Run workflow** 로 즉시 실행도 가능.

> 스코어를 API 없이 수동으로 넣으려면 `public/data/results.json` 에
> `{ "A-MD1-1": { "homeScore": 2, "awayScore": 1, "status": "FINISHED" }, ... }`
> 형식(키 = `data/fixtures.json` 의 matchId)으로 작성한 뒤 `npm run compute` 하세요.

## 계산 방법 메모

- **전력(rating)** 은 FIFA 랭킹을 참고한 추정치이며 `engine/strength.ts` 상단 상수로
  튜닝할 수 있습니다(개최국 홈 이점 포함). 시뮬레이션은 재현 가능한 시드를 사용합니다.
- **경우의 수**: 자기 조 1·2위 직행 여부는 전수계산으로 정확히 판정합니다. 조 3위
  와일드카드는 본질적으로 타 조 결과에 의존하므로, 그 부분은 몬테카를로 확률로 보완해
  "진출 확정/탈락/조건부" 를 구분합니다.

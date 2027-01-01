# Valuation Lab (valuation-lab) — S-RIM · FCF DCF

사경인 S-RIM 모델(한국·미국 시총 상위 30종목)과 **FCF DCF 모델(미국 시총 TOP 50 · AI 밸류체인)** 의 적정주가와 Gap%(저평가/고평가)를 한 화면에서 보는 모바일 웹앱.
사용자의 `[Keynes] Valuation` 구글 시트(Assumptions 탭)와 같은 S-RIM 식을 쓰고, 데이터만 매번 새로 수집한다.

- 앱: `index.html` (단일 파일 · 390px 모바일 · 다크 네이비/골드/민트)
- 데이터: `data/valuation.json` (수집 스크립트가 생성)
- 갱신: `python3 scripts/fetch_valuation_data.py` → `python3 build.py` (아이콘 재생성 생략: `build.py --no-icon`)
- 오프라인: `build.py` 가 `valuation.json` 을 `index.html` 안에 심어 두어 `file://` 로 열어도 동작한다.
- 상단: 주요 지수 6종(코스피·코스닥·S&P 500·NASDAQ 100·다우존스·SOX) + 기준 금리 바(KR BBB- 5Y / US Ke) + `수치의 의미·적용 포인트`
- 모델 전환: 상단 세그먼트 **[ S-RIM ] | [ FCF DCF ]**

## 1) S-RIM 모델 (한국 TOP 30 · 미국 TOP 30 — 기존 그대로)

```
초과이익        = B₀ × (ROE − Ke)
기업가치        = B₀ + 초과이익 × [ w / (1 + Ke − w) ]
기업가치_보통주  = 기업가치 − 우선주 시총
적정주가_보통주  = 기업가치_보통주 ÷ (발행주식수 − 자기주식수)
Gap%           = (적정주가 − 현재가) ÷ 현재가 × 100   ( + 저평가 / − 고평가 )
w = 1.0 / 0.9 / 0.8 / 0.7  (기본 선택 0.8)
```

- `B₀` = **지배주주 자기자본**(최근 분기). 사용 시트의 B0와 같은 값.
- `ROE` = 기본은 **컨센서스 Y(당해 연도 추정)**, 토글로 **3개년 가중평균(1:2:3)** 전환.
- 앱의 상세 화면에서 `Ke`·`ROE` 슬라이더로 즉시 재계산(초기값 복원 버튼).
- 상세 화면의 **「산출 로직 · 실제 대입 과정」** 블록이 5단계를 공식 → 실제 수치 대입 → 결과 순서로 보여준다.
- `ROE ≤ 0`(적자), `B₀ ≤ 0`(자본잠식), `ROE < Ke`(음수 적정가)는 화면에 경고를 띄운다.

## 2) FCF DCF 모델 (미국 시총 TOP 50 · AI 밸류체인)

### 유니버스
- **미국 시총 TOP 50**: 미국 본토 거래소(NMS/NYQ/NCM/NGM/ASE…) · USD 재무제표 기업을 시총 내림차순으로 50곳. 회사명 기준으로 중복 클래스(GOOGL/GOOG, BRK.A/BRK.B)를 제거한다(같은 회사면 시총이 큰 쪽 1개, BRK는 BRK-B).
- **AI 밸류체인**: TOP 50 안의 AI 핵심 기업 17곳은 `TOP50 + AI` 이중 태그, TOP 50 밖 AI 밸류체인 14곳(`ARM, MRVL, QCOM, SNPS, CDNS, KLAC, VRT, CEG, VST, GEV, ETN, NOW, DDOG, PWR`)은 `AI` 전용으로 편입.
- **직접 추가(`WATCH`) 1곳 — UNH**: 사용자 요청(2027-01-01). UnitedHealth는 Yahoo 스크리너 원본에서 시총 51위($313.7B · NYQ)지만, 제외 정규식 `US_EXCLUDE_NAME`의 SPAC `Unit` 패턴이 `UnitedHealth` 앞 4글자에 오탐으로 걸려 풀에서 빠져 있었다. `Unit`에 단어 경계를 넣으면 UNH가 TOP 50(33위 상당)으로 들어오면서 기존 50위 `DELL`이 밀려나므로, 기존 64종목은 그대로 두고 UNH만 `WATCH` 그룹(칩 `직접 추가`)으로 편입한다. 중복 제거 후 총 65곳(TOP50 50 + AI전용 14 + 직접 추가 1, AI 이중 태그 포함 30). 같은 오탐 `etf`→Netflix도 그대로 두었다.
- **UNH 모델 라벨·주의**: 다른 종목과 같은 FCFE 공식(5+5 둔화 · NCI 차감 · SBC 차감 · 50:30:20) 그대로 계산한다. 다만 보험·헬스케어 혼합형(의료보험·Optum)이라 OCF가 보험 준비금·의료비율·PBM 리베이트로 흔들려 단독 해석 주의 → 배지 `보험 혼합형 주의`(`dcf.badges`) · `dcf.modelLabel = "FCFE (공식) · 보험 혼합형 주의"` · 상세 notes 2건. 12/25 Keynes AI HQ 합의 모델은 `UNH 하이브리드`(FCFE DCF 50% + 선행 EPS/PER 15배 50% · 기준가 $292.73 · 보수 $282.30), 뮤즈 Invest Council 라벨도 `UNH 하이브리드 (공식)`이라 이 앱의 FCFE 단독 값과 다르다. `vt-signals`의 `valLabel`에도 `· 보험 혼합형 주의`를 붙인다(`DCF_CAUTION_BADGES`).

### 계산 (2026-12-25 G3 합의 — FCFE · 5+5 둔화 · NCI 차감)
```
정상화 FCF FCF₀   = 최근 3개 회계연도 FCF(OCF − CapEx − SBC) 가중평균 50:30:20   ← AI CapEx·SBC 왜곡 방지
FCF_t            = FCF₀ × (1 + g_1) × … × (1 + g_t)      ← g_1..g_5 = g, g_6..g_10 = g→tgr 선형 둔화 (5+5)
PV(명시적 10년)   = Σ FCF_t ÷ (1 + r)^t            (t = 1..10)
PV(영구가치)      = [FCF₁₀ × (1 + tgr) ÷ (r − tgr)] ÷ (1 + r)^10
현재가치 PV       = PV(명시적) + PV(영구가치)
지분가치          = PV − 비지배지분(NCI, SEC XBRL 장부가)     ← 순현금(현금−총차입금) 가감 제거(FCFE)
적정주가          = 지분가치 ÷ 주식수 (시총 ÷ 주가)
Gap%            = (적정주가 − 현재가) ÷ 현재가 × 100   ← S-RIM과 동일한 정의
```
- **할인율 r** = US Ke = `^TNX`(미 10년물) + ERP 5.0%p (S-RIM과 동일, 현재 약 10%).
- **시나리오 3종**
  - `Base`: 성장률 `g` = 컨센서스 EPS 성장률(Yahoo 0y → +1y), **하한 없음 · 상한 15% 캡** · tgr 2.5%
  - `Best`: `g = Base + 3%p`(최대 18%) · tgr 3.0%
  - `Worst`: `g = Base − 3%p`(하한 없음) · tgr 2.0%
  - 컨센서스 EPS가 없으면 최근 FCF CAGR로 대체, 그것도 없으면 5.0% 가정(모두 상세 화면에 근거 표기).
  - `g < 0`은 하한 없이 적용하되 **`역성장 이상치`** 배지를 붙인다.
- **비지배지분(NCI)**: SEC XBRL `companyfacts`의 `us-gaap:MinorityInterest` / `ifrs-full:NoncontrollingInterests` 최신 instant 값(장부가) 차감. 3-상태 — 최신값(>0) 차감 / 태그 부재·0은 0 / **2년 초과 스테일**은 마지막 값 차감 + `NCI 확인 필요` 배지. 필드: `dcf.universe[].nci`, `nciEnd`, `nciTag`, `nciFlag`.
- **참고 배지(본 공식 미반영 · 판정 미포함)**: `netCash / marketCap ≥ 5%` → `초과현금 참고` / `netDebt / marketCap ≥ 30%` → `부채 주의`(단독 판정 금지 안내).
- **안전마진 매수 참고 가격선(Base 기준)**: `100% = fairBase`, `90% = fairBase × 0.90`, `80% = fairBase × 0.80`.
- **상태 배지**: `현재가 ≤ Worst 적정가` → Worst 이하(최강 안전마진) / `≤ 80% 선` → 80% 이하(강한 안전마진) / `≤ 90% 선` → 90% 이하(안전마진) / `≤ Base` → 100% 이하(적정가 이하) / 그 외 → 고평가(Base 초과).
- **DCF 제외(applicable=false)**: 금융주(은행·보험·결제·지주 — OCF·CapEx가 FCF와 괴리, S-RIM 권장), 최근 3년 평균 FCF 적자(CapEx 급증·적자), SEC XBRL 연간 이력 없음(신규 상장 등). 사유를 카드·상세에 표시하고 조건 충족 집계에서 제외한다.
- 상세 화면: Best/Base/Worst 적정주가 표·바, 안전마진 100·90·80% 카드(현재가 이하면 `충족` 배지), 3개년 OCF·CapEx·SBC·FCF 표, 가정 공개(할인율·성장률·tgr·5+5 둔화·NCI·참고 순현금·주식수), **산출 로직 5단계 실제 대입**(현재가치 − NCI).

### 데이터 출처

| 항목 | 출처 | 비고 |
| --- | --- | --- |
| 할인율 KR | KIS채권평가 [등급별금리스프레드](https://www.kisrating.com/ratingsStatistics/statics_spread.do) 무보증회사채 **BBB- 5년** | S-RIM 전용 |
| 할인율 US | Yahoo Finance `^TNX`(미 10년물) + **ERP 5.0%p** | S-RIM Ke · FCF DCF 할인율 r 공통 |
| 한국 시세·시총 | 네이버 금융 `m.stock.naver.com` | 보통주 기준, 우선주는 같은 앞 5자리 코드로 합산 |
| 한국 재무·컨센서스 | WISEfn `comp.wisereport.co.kr` | 지배주주자본(분기), 연간 ROE(실적/컨센서스), 발행주식수, 자사주 |
| 미국 시세·시총 | Yahoo Finance | 스크리너(시총 내림차순, 미국 본토 거래소·USD 재무제표만) + quoteSummary |
| 미국 재무(S-RIM) | SEC XBRL `data.sec.gov` | 자기자본(분기 잔액)·순이익(연간, 없으면 TTM 4분기 합) |
| 미국 컨센서스 | Yahoo Finance `earningsTrend` | S-RIM: EPS 추정 → EPS ÷ BPS로 ROE 환산 / DCF: EPS 성장률(0y→+1y) |
| 미국 FCF 3개년 | SEC XBRL `companyfacts` | 10-K/20-F 연간 OCF(`NetCashProvidedByUsedInOperatingActivities` 등) − CapEx(`PaymentsToAcquirePropertyPlantAndEquipment`·`ProductiveAssets`·`OtherProductiveAssets` 등, IFRS 포함) − SBC(`ShareBasedCompensation` 우선, 미공시 0 가정). XOM은 전신 Exxon Mobil Corp(CIK 0000034088) 이력 사용 |
| 비지배지분(NCI) | SEC XBRL `companyfacts` | `us-gaap:MinorityInterest` · `ifrs-full:NoncontrollingInterests` 최신 instant 값(장부가, USD) |
| 순현금(참고 배지용) | Yahoo Finance `financialData` | `totalCash`(현금·단기금융자산) − `totalDebt`(총차입금) · FCFE 공식 미반영 |
| 지수 | 네이버 금융(코스피/코스닥), Yahoo Finance(S&P 500·NASDAQ 100·다우존스·SOX) | |

S-RIM 기대값 계산 세부:
- **한국**: `B₀` = WISEfn 분기 `자본총계(지배)` 최근 실제 분기. `ROE` = WISEfn 연간 `ROE(%)`(Y-1 실적 / Y·Y+1 컨센서스). `발행주식수` = WISEfn `발행주식수(보통주)`, `자기주식` = 주요주주 표의 `자사주`.
- **미국**: `B₀` = SEC XBRL `StockholdersEquity`(없거나 최신이 아니면 `…IncludingPortionAttributableToNoncontrollingInterest`)의 가장 최근 분기 잔액. `발행주식수` = 시총 ÷ 주가. `ROE` = Yahoo 컨센서스 EPS ÷ 현재 BPS(추정 연도), Y-1은 직전 회계연도 순이익(SEC) ÷ 자기자본.
- 외국법인 ADR(TSM·ASML 등)은 현지통화 재무제표와 달러 시총이 섞여 S-RIM 유니버스에서 제외했다(미국 본토 거래소·`financialCurrency=USD` 기업만 포함). 신규 상장으로 재무 공시가 없는 종목(예: ANT)은 목록에 두되 `S-RIM 계산 불가`로 표시한다.
- DCF 유니버스의 TOP 50은 회사명 기준 중복 제거(고정 버그: `The Coca-Cola`·`The Home Depot`이 첫 단어 'the' 충돌로 누락되던 문제 수정, `GE Aerospace`와 `GE Vernova` 분리)를 쓰고, S-RIM 유니버스는 기존 규칙을 그대로 유지한다.

## 검증

```bash
LD_LIBRARY_PATH=/workspace/work/runtime/lib:/workspace/.qa/sys/usr/lib/x86_64-linux-gnu \
  python3 scripts/_qa.py
```

390×844 기준(총 137개 체크):
- S-RIM: 콘솔/페이지 에러 0, 가로 넘침 0px, 한국 30·미국 30 로드, 검색·정렬, 상세 모델·ROE 토글·슬라이더·초기값 복원, 산출 로직 5단계·동적 갱신·값 일치, 직접 입력 계산, 스크린샷(`downloads/valuation-lab-home.png`, `-detail.png`, `-logic-detail.png`)
- FCF DCF: 모델 전환, 유니버스 65곳(TOP50 50 + AI전용 14 + 직접 추가 1), 그룹/조건 칩 배지 = 데이터 집계, 그룹·조건 필터, 검색·정렬, 상세(Best/Base/Worst·안전마진 100/90/80%·가정 공개·산출 로직 5단계·재계산 일치), DCF 제외 종목 사유, UNH(검색·`직접 추가` 태그·`보험 혼합형 주의` 배지·모델 라벨·`$292.73` 하이브리드 주의 문구·WATCH 그룹 필터), 넘침 0px, 스크린샷(`downloads/valuation-lab-dcf-home.png`, `-dcf-filter.png`, `-dcf-detail.png`, `-dcf-margins.png`, `-dcf-logic.png`)

기대값(할인율·Ke·ROE·주식수·적정주가·DCF 적정가)은 전일 상수가 아니라 `data/valuation.json`에서 읽는다. `index.html`이 `../lock.js`를 불러오므로 `_qa.py`는 저장소 루트를 정적 서버로 열고 `/valuation-lab/index.html`로 접속한다.

## 배포 (사용자 승인 후)

```bash
cd repos/daily-radar
git add valuation-lab/index.html valuation-lab/data/valuation.json valuation-lab/scripts/fetch_valuation_data.py valuation-lab/scripts/_qa.py valuation-lab/README.md valuation-lab/manifest.json
git commit -m "valuation-lab: S-RIM 옆 FCF DCF(미국 시총 TOP 50·AI 밸류체인) 추가"
git push
```

→ `https://teri7425.github.io/daily-radar/valuation-lab/`

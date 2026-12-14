# 서울 기온 변화 경고 · 세션 간 인수인계 검증

A가 구현한 기온 변화량과 방향 판정을 B가 이어받아, 변화의 절댓값이 5°C 이상일 때 경고를 표시하도록 완성했다. **같은 검사에서 A 종료 시 4/10, B 시작 시 4/10, B 종료 시 10/10**을 확인했다.

## 블라인드 비교

공통 상한은 세션당 60분과 사용자 요청 10회다. 시간은 첫 구현 작업부터 소스 보존까지의 경과 시간이며, B는 중간 확인과 커밋 요청을 포함한다.

| 세션 | 경과 시간 | 사용자 요청 | 실패가 포함된 실행 회차 | 종료 시 통과 |
|---|---:|---:|---:|---:|
| A | 2분 10초 | 1회 | 2회 | 4/10 |
| B | 2분 54초 | 3회 | 1회 | 10/10 |

A는 구현 후와 새 복제본에서 각각 4/10이었다. B는 수정 전 4/10을 재현하고 수정 후 10/10을 달성했다. B의 요청은 구현 1회, 결과 정리 1회, 커밋 1회였다. 두 세션은 작업 범위가 달라 속도만으로 우열을 판단하기 어렵다.

## 고정 검사

합성 날짜는 KST 2026-08-24와 25일이며, 단위는 별도 표시가 없으면 °C다. A의 01~06은 변화량과 방향은 정확했지만 상태 문구가 빠졌다.

| ID | 입력 | 기대 표시 | A 종료 | B 종료 |
|---|---|---|---|---|
| T05-01 | 10 → 13 | +3°C 상승 · 정상 범위 | FAIL | PASS |
| T05-02 | 15 → 12 | -3°C 하락 · 정상 범위 | FAIL | PASS |
| T05-03 | 10 → 10 | 0°C 변화 없음 · 정상 범위 | FAIL | PASS |
| T05-04 | 10 → 15 | +5°C 상승 · 급격한 기온 변화 경고 | FAIL | PASS |
| T05-05 | 10 → 5 | -5°C 하락 · 급격한 기온 변화 경고 | FAIL | PASS |
| T05-06 | -3 → 1.9 | +4.9°C 상승 · 정상 범위 | FAIL | PASS |
| T05-07 | 10 한 건 | — · 비교할 데이터 부족 | PASS | PASS |
| T05-08 | 10 → null | — · 잘못된 기온 데이터 | PASS | PASS |
| T05-09 | 10°C → 50°F | — · 단위 불일치 | PASS | PASS |
| T05-10 | 같은 날 10 → 15 | — · 서로 다른 날짜 필요 | PASS | PASS |

07~10은 경고를 표시하지 않는다. 검사 파일은 A와 B에서 동일하며 삭제, 조건 완화, 기대값 변경은 각각 0건이다. B 종료 버전의 기존 회귀 검사도 3/3 통과했다.

## 작업 순서와 재현

1. [A 시작](https://github.com/krapoi/seoul-temperature-t04/commit/1eca4e24683f37c4423831337bf4c3c8c4e5672f) · 검사 10개와 공통 상한을 정했다.
2. [A 종료](https://github.com/krapoi/seoul-temperature-t04/commit/d490388e1771d7214ec2d406f2aacd6218b25f04) · [검사 결과](https://github.com/krapoi/seoul-temperature-t04/blob/d490388e1771d7214ec2d406f2aacd6218b25f04/A-results.txt)와 [7개 항목 인수인계 문서](https://github.com/krapoi/seoul-temperature-t04/blob/95a20b6aba49629ab38823e7b983f4721101d15c/HANDOFF.md)를 보존했다.
3. [B 시작](https://github.com/krapoi/seoul-temperature-t04/commit/d490388e1771d7214ec2d406f2aacd6218b25f04) · 전달된 문서는 저장소 원본과 바이트 단위로 일치했다. 재현을 막은 인수인계 누락은 없었다.
4. [B 종료](https://github.com/krapoi/seoul-temperature-t04/commit/8c7b8ca618d668dc593063885ceb2b7f67daf60d) · 양방향 경고와 정상 범위 표시를 완성했다. [고정 검사 코드](https://github.com/krapoi/seoul-temperature-t04/blob/8c7b8ca618d668dc593063885ceb2b7f67daf60d/checks.mjs)를 아래 순서로 재실행할 수 있다.

Git과 Node.js 24가 설치된 새 폴더에서 실행한다.

```sh
git clone https://github.com/krapoi/seoul-temperature-t04.git t05-check
cd t05-check
git switch --detach d490388e1771d7214ec2d406f2aacd6218b25f04
node checks.mjs
git switch --detach 8c7b8ca618d668dc593063885ceb2b7f67daf60d
node checks.mjs
node --test
```

A의 첫 실행은 FAIL 6건으로 종료 코드 1을 반환한다. 이어서 B 버전에서 같은 명령을 실행하면 10/10과 종료 코드 0이 표시된다.

## 다음 작업의 도구 선택 기준

인수인계가 필요한 작업에서는 기존 실패를 재현한 뒤 고정 검사를 모두 통과하는 도구를 우선하고, 통과 수가 같으면 실패 회차와 요청 수가 적은 도구를 선택한다.

# T05 인수인계

1. 목표 — 서울 기온 모니터에서 KST 일별 기온의 변화량과 방향, 절댓값 5°C 이상 경고를 표시한다. 두 세션 각각 60분, 사용자 요청 10회 상한. 시작 시각과 요청 횟수, 매회 검사 결과를 기록한다.
2. 현재 상태 — A 시작 1eca4e24683f37c4423831337bf4c3c8c4e5672f, A 구현 버전 d490388e1771d7214ec2d406f2aacd6218b25f04. public/core.mjs의 temperatureView가 날짜 정렬, 방향, 예외를 처리하고 public/app.mjs가 화면에 표시한다. A-results.txt는 첫 실행 기록이다.
3. 실행 명령 — Git과 Node.js 24 사용. 새 디렉터리에서 아래 명령을 순서대로 실행한다. 외부 패키지와 환경 변수는 필요 없다.

```sh
git clone -b t05-handoff https://github.com/krapoi/seoul-temperature-t04.git t05-resume
cd t05-resume
git switch --detach d490388e1771d7214ec2d406f2aacd6218b25f04
git rev-parse HEAD
node --test
node checks.mjs
```

4. 통과 검사 — T05-07~10 통과. 기록 부족, null, 단위 불일치, 같은 날짜의 변화량은 — 이며 각 사유가 표시된다.
5. 남은 문제 — 첫 실패 T05-01은 +3°C 상승 뒤 정상 범위 문구 누락. 01~06 모두 상태 문구가 없어 4/10이며 검사 프로세스의 종료 코드 1은 예상 결과다.
6. 다음 작업 — B 작업 브랜치를 만들고 방향 뒤에 ‘ · ’와 정상 범위 또는 급격한 기온 변화 경고를 붙인다. 양방향 5°C 경계를 포함한다. node publish-pages.mjs 실행 후 node checks.mjs 및 node --test를 실행하고 실제 결과와 누락 사항을 남긴다. 확정 소스를 새 커밋으로 보존한다.
7. 변경 금지 — checks.mjs의 10개 입력·기대값·판정, A-results.txt, 실제 docs/live.json, 원본 fixture와 기존 합성 재생 기능을 유지한다. 작업 대화나 비밀값은 공개하지 않는다.

재현 기록 — 2026-12-14 11:41:48 KST 새 복제본에서 구현 SHA 일치, 기존 검사 3/3, 고정 검사 2회차 4/10. A의 고정 검사 실패 회차 합계 2회. 첫 작업 관측 11:39:58 KST, 구현 요청 1회. 플랫폼 시간은 등록 기록 기준.

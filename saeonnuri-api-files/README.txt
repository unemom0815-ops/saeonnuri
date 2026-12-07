새온누리 API 추가 파일

GitHub 저장소 최상위에 functions 폴더와 server 폴더를 추가합니다.
functions/api/intake.js: 접수 저장 및 고객/담당자 문자 발송 요청
functions/api/intake-config.js: 접수 설정 확인
server/intake-handler.js: 입력 검증, Turnstile 확인, D1 저장, SOLAPI 서명 및 발송

실제 키 값은 이 파일들에 넣지 않습니다.
필요한 서버 환경 변수: SOLAPI_API_KEY, SOLAPI_API_SECRET, SOLAPI_SENDER, ADMIN_PHONE, TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY
D1 바인딩 이름: DB

퍼펙트케어에서 제공한 onRequestPost 코드와 같은 Cloudflare Pages Functions 실행 방식입니다.
GitHub는 코드를 보관하며 GitHub Pages 자체는 이 API를 실행하지 않습니다. 해당 GitHub 저장소를 Cloudflare Pages의 Git 배포에 연결해야 functions 폴더가 실행됩니다.
기존 직접 업로드 프로젝트에 functions 폴더 ZIP을 올리는 것만으로는 실행되지 않습니다.
기존 _worker.js가 있는 프로젝트에서는 이 functions 방식과 혼용하지 마세요.
서버 주소 허용 목록은 www.saeonnuri.com, saeonnuri.com, saeonnuri-realestate.pages.dev입니다. 새 Pages 프로젝트 주소는 server/intake-handler.js의 HOSTS에 추가해야 합니다.
GitHub 사이트 주소는 https://unemom0815-ops.github.io 이며 Turnstile에도 unemom0815-ops.github.io를 추가해야 합니다.

이 패키지는 API 추가 파일만 포함합니다. 기존 홈페이지를 삭제하지 마세요.
솔라피 v3 고정 IP 제한은 API 파일 추가로 해결되지 않습니다. Forbidden이 발생하면 문자 발송은 실패하고 D1 접수는 남습니다.
아직 실제 배포 및 문자 수신 검증은 하지 않았습니다.

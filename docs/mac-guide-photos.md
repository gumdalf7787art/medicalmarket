# 맥 Codex에 전달할 작업 지침

기존 43편과 연결, 키체인, 예약, 발행 동작을 보존한다. 이 작업에서 새 글을 게시하거나 외부 블로그로 전송하지 않는다.

1. 기존 medicalmarket_guides의 사진 저장 코드를 확인한다. 기본 방법은 guide_photo.py를 기존 MCP 옆에 복사하고 기존 키체인 조회 함수를 그대로 사용해 아래처럼 연결하는 것이다. Windows DPAPI 파일은 필요 없다. 기존 인증 값을 파일이나 로그에 저장하지 않는다.

    from guide_photo import TOOL, download
    # tools/list에 TOOL을 추가하고 tools/call에서 download_guide_photo를 처리한다.
    # 기존 사진 저장 루프에서도 같은 함수를 호출한다.
    result = download({"slug": slug, "image": image_path}, read_token(), photo_folder)

read_token은 맥의 기존 제품 안내 연결 토큰을 반환하는 함수로 맞춘다. photo_folder는 실제 기존 보관 폴더로 지정한다. 외장 볼륨이 마운트됐는지 먼저 확인한다. 기존에 다른 이름으로 구현된 도구는 새 호출로 교체하거나 별칭을 둔다. 네트워크 오류나 ValueError는 각 파일 단위로 기록하고 다음 파일을 처리한다.

2. 기존 MCP 파일을 유지하려면 대안으로 동봉한 medicalmarket_photo_mcp.py를 별도 stdio MCP로 실행할 수 있다. 두 Python 파일을 같은 폴더에 두고 Python 3.10 이상으로 실행한다. 환경변수 MM_KEYCHAIN_SERVICE와 MM_KEYCHAIN_ACCOUNT에는 기존 macOS 일반 암호 항목의 서비스명과 계정명만, MM_PHOTO_DIR에는 저장할 절대경로를 설정한다. 비밀 값은 넣지 않는다. 기존 키체인 형식이 다르면 1번 방식을 쓴다. 두 방식을 중복 등록하지 않는다.

3. 기존 43편의 공개 원고 slug와 원본 /media/파일명.webp를 짝지어 검사한다. 먼저 아래 한 장을 확인하고 보류된 54장의 대응표에서 빠진 파일만 순차 저장한다. 원고별 경로, 파일 크기, SHA256, 실패 코드와 Ray ID를 남긴다. 같은 파일은 덮어쓰지 않는다. 공개 원고에서 직접 선택한 사진만 허용한다. 화면에 자동 보충된 갤러리 사진은 제외될 수 있다. 404는 자동 재시도하지 않는다. 다른 주소로 대체하지 않는다. 인증 오류는 중지한다.

    {"slug":"gas-adapter-and-coupler-ward-replacement-order-labels","image":"/media/2f76a337-0c41-6468-701c-757e1492ea86.webp"}

정상 파일은 8502바이트, SHA256 2f76a3370c416468701c757e1492ea863c9b0c2ee29a45ce6286d6f00a42918c.

GET https://medicalmarket.co.kr/api/guide-photo?slug={slug}&name={filename.webp}
Authorization: Bearer <기존 승인된 mm_guide_ 연결 토큰>
Accept: image/*
User-Agent: MedicalMarket-GuidePublisher/1.1 (+https://medicalmarket.co.kr)

200 image/webp 원본 바이너리. 리디렉션, 인증 전달, 공개 URL 폴백 금지. 403이면 콘텐츠 유형, 응답 시각(UTC), Ray ID와 Cloudflare 오류 번호를 확인한다. HTML 1010이면 실제 요청의 User-Agent 누락, Python 기본값, 프록시가 헤더를 바꾸는지 확인한다. 전용 API의 빈 403이면 guide_status 및 같은 키체인 항목인지 확인한다. 404는 연결되지 않은 파일, 503은 저장소 일시 오류다. 토큰이나 Authorization 헤더를 출력하지 않는다.

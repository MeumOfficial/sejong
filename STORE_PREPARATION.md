# 세종 Microsoft Store 등록 준비

## 등록 정보 (대표자 확인 필요)
- 계정 유형: Company. Microsoft Store의 무료 개발자 등록 https://storedeveloper.microsoft.com/
- 회사 계정, 실제 신원·사업자·고용 검증, 약관 동의는 대표자 본인이 직접 진행해야 합니다.
- 앱 이름: 세종 (가능 여부를 Partner Center에서 확인. 이미 예약됐다면 대표님과 대체 이름 검토)
- 게시자 표시명: NEWEASTART Co. (실제 법인 심사 및 Partner Center 표시명과 일치 확인)
- 범주 후보: 생산성 / 문서 편집. 가격: 무료. 배포 지역은 사용자 검토.
- 지원: https://github.com/MeumOfficial/sejong/issues, info@meum.me
- 개인정보처리방침 초안: docs/privacy.html (공개 HTTPS 주소의 정상 동작을 확인하기 전에는 제출하지 않음)
- 심사 주체: Microsoft Store. 등록·인증·제출 승인 전에는 스토어 공개 완료로 안내하지 않습니다.

## 한국어 스토어 설명
세종은 Windows에서 HWPX 문서를 읽고 편집할 수 있는 무료 오픈소스 문서 편집기입니다. 글자와 문단 서식, 표, 페이지·여백, 머리말과 꼬리말, 인쇄 등의 기본 도구를 제공합니다. 문서는 PC 안에서 처리하며, 별도의 계정이나 구독 없이 사용할 수 있습니다. 시스템 화면 설정에 맞춰 밝은 테마 또는 어두운 테마를 선택할 수 있고, 다크 모드에서도 저장 및 인쇄 시 원래 문서 색상이 유지됩니다.

암호 없는 HWPX를 지원합니다. 구형 HWP, 암호화·배포용 문서, 고급 개체와 일부 복잡한 서식은 지원에 제한이 있습니다. 중요한 문서는 사본으로 편집하세요. 권장 환경은 Windows 10/11 x64, .NET Framework 4.8 및 Microsoft Edge WebView2 런타임입니다. 세종은 한글과컴퓨터와 독립된 MIT 라이선스 오픈소스 프로젝트입니다.

## 핵심 기능
- HWPX 문서 열기, 작성, 저장, 다른 이름으로 저장
- 글자·문단 서식, 표 및 페이지 설정
- 로컬·오프라인 문서 처리
- 시스템 / 라이트 / 다크 화면 테마
- 인쇄 및 텍스트 내보내기

## 인증 메모 초안 (영문)
SEJONG is a free, offline HWPX document editor implemented as a WinForms desktop application with an embedded WebView2 user interface. The runFullTrust capability is needed for its Win32 desktop process, user-initiated local file open/save dialogs, drag and drop, and local printing. It does not require administrator privileges, an account, payment, or remote upload of documents. The built-in sample document lets reviewers test editing immediately. System, light and dark display themes affect only the screen, not exported HWPX formatting or print colors. Please test using a copy of an unencrypted HWPX document. Microsoft Edge WebView2 Runtime and .NET Framework 4.8 are recommended prerequisites.

## 검수 및 제출 자료
- appxmanifest는 Partner Center Product identity에서 정확히 복사한 Package/Identity/Name, Publisher, PublisherDisplayName 및 예약된 표시 이름을 사용.
- MSIX preview는 가짜 검사 ID(LOCAL PREVIEW)로 생성하며 업로드 금지. 실제 ID를 받은 후 Release EXE/버전과 일치하는 패키지 생성.
- 로컬 앱 실제 테스트: 개발자/제품명, Windows WebView2 자체 검사, 자동 테마, 라이트 모드 도구바, 화면 다크 문서, 인쇄 미디어 및 HWPX XML 동일성, 표/문단/저장 회귀.
- 이미지: dist/theme-qa/01-system-dark.png, 02-light-on-dark-system.png (내장 예제 문서), 패키지 출력 폴더 StoreListingLogo300.png.
- Microsoft Store에서 요구하는 개인정보처리방침 URL, 연령 등급 설문 및 종속성, 지원 대상·가격·시장 등을 제출 전에 대표님과 확인.
- 클린 VM 또는 검수 PC의 패키지 설치/실행, Windows App Certification Kit (WACK), 업로드 검증, Microsoft 심사 완료를 각각 별도로 확인.
- Microsoft 공식 문서: https://learn.microsoft.com/windows/apps/publish/store-readiness-checklist ; https://learn.microsoft.com/windows/msix/desktop/desktop-to-uwp-manual-conversion


## 로컬 검수 기록
- 2026-12-31: Windows SDK MakeAppx(10.0.26100.0)로 검수용 x64 MSIX pack 및 unpack 성공. EXE SHA256 동일, manifest의 검수용 identity 일치.
- 검수용 패키지: dist/store-preview-e04035487a6e44f8bb2c896623e98482/Sejong-LOCAL-PREVIEW-NOT-FOR-STORE.msix
- SHA256: 62F08F9EC1C7FF886FC64DCC98EED8A9D45D1CCF1A786E5906996621F79D64F2
- 기존 Windows 개발 모드에서 manifest 등록 후 AUMID로 실제 Win32/WebView2 self-test 활성화: 종료 코드 0. 테스트용 등록만 제거. 시스템 보안 설정 또는 인증서 신뢰 저장소는 변경하지 않음.
- 미확인 사항: Partner Center 정상 법인 인증, 실제 Store 예약명/패키지 ID, 최종 유효 version, 공개 HTTPS 개인정보처리방침, 클린 환경 설치/WACK 및 Store 업로드 검증/인증. WACK 도구는 설치되어 있으나 관리자 권한이 필요한 상태로 실행하지 않음. Microsoft Store가 서명하거나 게시했다고 주장하지 않음.

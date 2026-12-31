# 세종대왕 개발자 안내

[사용자 안내로 돌아가기](README.md) · [빌드와 배포 기록](https://github.com/MeumOfficial/sejong/actions/workflows/release.yml)

## 실행 환경과 로컬 데이터

- Windows 10/11 x64, .NET Framework 4.8, Microsoft Edge WebView2 런타임을 기준으로 합니다.
- 실행 시 `%LOCALAPPDATA%\SejongDaewang`에 WebView2 로더와 프로필을 둡니다. 최근 문서 경로와 화면 테마는 이 폴더의 `Settings-v3.txt`에 기록합니다. 문서 본문은 이 목록에 저장하지 않습니다.

## 개발과 정식 배포

처음 복제할 때는 `git clone --branch dev https://github.com/MeumOfficial/sejong.git`을 사용하세요. GitHub 기본 브랜치는 정식판 기준인 main입니다. 평소에는 dev에서 커밋하고 `git push`합니다. GitHub에 푸시해야 빌드가 시작됩니다.

| 작업 | 결과 |
| --- | --- |
| 최초 main | v1.0.0 정식판 |
| dev에 두 커밋 푸시 | v1.0.1, v1.0.2 개발판 |
| [dev → main PR](https://github.com/MeumOfficial/sejong/compare/main...dev?expand=1)을 Create a merge commit으로 병합 | v1.1.0 정식판 |
| 다음 dev 커밋 | v1.1.1 개발판 |
| dev에서 MAJOR를 1에서 2로 변경하고 정식 병합 | v2.0.0 정식판 |

- 첫 숫자는 MAJOR 파일을 한 단계 올리고 main에 반영할 때 바뀝니다. 두 번째 숫자는 main의 첫 번째 부모를 따라 병합을 세고, 세 번째 숫자는 직전 정식판에 포함되지 않은 dev의 첫 번째 부모 이력을 셉니다. 개발판은 GitHub에서 Pre-release로 표시합니다.
- dev는 병합 후에도 그대로 유지하세요. main에는 dev에서만 병합하고, 다른 기여는 dev로 먼저 병합하세요. 공개한 커밋은 재작성하지 마세요. 개발 중인 버전에 맞춰 MAJOR를 바꾸더라도 다음 정식판부터 반영됩니다.
- [Windows releases](https://github.com/MeumOfficial/sejong/actions/workflows/release.yml)에서 빠진 버전을 찾아 해당 커밋별로 EXE를 빌드하고 테스트한 뒤 SHA256SUMS.txt와 함께 올립니다. 실패하면 Actions 로그를 확인하고 Run workflow를 main에서 다시 실행할 수 있습니다. 빌드에 실패한 커밋의 번호는 건너뛰고 다른 커밋은 계속 처리합니다.
- GitHub Pages는 main의 docs 폴더를 사용합니다. 아래 링크를 외부 홈페이지에 그대로 넣으면 정식판이 바뀔 때도 같은 주소로 다운로드됩니다.

```html
<a href="https://github.com/MeumOfficial/sejong/releases/latest/download/Sejong.exe">세종대왕 다운로드</a>
```

## 소스에서 빌드

Windows에 Node.js 22 이상과 npm을 준비합니다. 브라우저 테스트에는 Chrome이 필요합니다. 저장소 루트에서 PowerShell로 실행합니다.

```powershell
npm ci
node --test scripts/plan.test.mjs
.\build-windows.ps1
node test.mjs
node layout-test.mjs
```

빌드 스크립트는 Microsoft.Web.WebView2 NuGet 패키지 1.0.4443.33을 받고 체크섬을 확인한 뒤 Windows의 .NET Framework 컴파일러로 dist/세종대왕.exe와 동일한 배포용 dist/Sejong.exe를 만듭니다. dist에 함께 생성되는 HTML은 개발용으로 브라우저에서 실행할 경우 저장 시 다운로드가 발생합니다. Windows에서는 EXE를 사용하세요.

test.mjs와 layout-test.mjs는 실제 문서가 없는 복제본에서 실행하세요. 로컬 Chrome을 사용하며 테스트 문서와 스크린샷을 만듭니다. EXE의 --self-test 옵션은 임시 폴더를 사용하여 WebView2의 F5 선택, 파일 저장, 최근 문서와 테마 기록을 검사합니다. 종료 코드 0은 성공입니다.

- Desktop.cs는 Windows 창과 파일 경로, 열기·저장 대화상자를 담당합니다.
- app.js와 keys.js는 편집 명령과 단축키를, table.js는 셀 선택 및 크기 변경을 담당합니다.
- hwpx.js는 압축 처리와 XML 읽기·쓰기를 담당합니다.
- pages.js와 dialogs.js는 화면의 쪽 배치와 서식 대화상자를 담당합니다.
- index.html과 app.css는 화면과 인쇄 레이아웃을 담당합니다.

## 지원 범위

- 암호 없는 HWPX 전용입니다. 구형 .hwp, 배포용 및 암호화 문서, 서명 유지는 지원하지 않습니다. 파일은 50 MB, 압축 해제 결과는 총 160 MB까지로 제한합니다.
- 화면은 웹 엔진이 글꼴과 줄 높이를 측정해 용지별로 나눕니다. 인쇄나 한컴 한글의 쪽 경계와 달라질 수 있습니다. 특히 다단, 복잡한 병합 표, 한 쪽보다 큰 개체와 긴 장평 적용 구간은 화면 배치가 달라질 수 있습니다. 일부 그림은 본문 안에 표시하고 지원하지 않는 개체는 간략히 표시합니다.
- 편집한 문단을 새로 구성할 때 고급 서식, 필드, 글머리표, 책갈피, 변경 기록 등의 정보가 달라지거나 누락될 수 있습니다. 목록은 일반 문자로 저장합니다. 여러 구역의 경계가 손상되면 저장을 중단합니다. 미리 보기 이미지는 갱신하지 않습니다.
- 붙여넣기는 일반 텍스트로 처리합니다. 찾기는 대소문자를 구분하지 않으며 서로 다른 서식 구간에 걸친 문자열은 건너뜁니다. 실행 취소 기록은 문서별로 메모리에 한정된 단계만 보관합니다.

## 라이선스와 참고 자료

자체 코드는 MIT 라이선스입니다. LICENSE와 NOTICE.txt를 함께 보관해 주세요. Skeleton.hwpx는 python-hwpx 7.5.0의 빈 문서이고 Apache-2.0이 적용됩니다. Microsoft WebView2 SDK, Lucide, fflate의 고지문은 NOTICE.txt와 프로그램의 도움말 메뉴에 포함했습니다.

- [한컴 한글 단축키 일람](https://help.hancom.com/hoffice110/ko-KR/Hwp/view/toolbar/shortcut%28table%29.htm)
- [한컴테크 HWPX 포맷 구조](https://tech.hancom.com/hwpxformat/)
- [python-hwpx](https://github.com/airmang/python-hwpx)
- [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/)

# 세종 개발자 안내

[사용자 안내로 돌아가기](README.md) · [빌드와 배포 기록](https://github.com/MeumOfficial/sejong/actions/workflows/release.yml)

## 실행 환경과 로컬 데이터

- Windows 10/11 x64, .NET Framework 4.8, Microsoft Edge WebView2 런타임을 기준으로 합니다.
- 실행 시 `%LOCALAPPDATA%\SejongDaewang`에 WebView2 로더와 프로필을 둡니다. 최근 문서 경로와 화면 테마는 이 폴더의 `Settings-v3.txt`에 기록합니다. 문서 본문은 이 목록에 저장하지 않습니다. 기존 사용자 설정과 최근 파일을 보존하기 위해 내부 데이터 폴더 이름 SejongDaewang은 유지합니다. 첫 줄의 system은 Windows 앱 테마를 사용하며, light/dark는 수동 선택을 보존합니다. 화면 테마는 인쇄나 원본 문서 서식과 분리됩니다.

## 개발과 정식 배포

QR 생성은 저장소에 포함한 uqr 0.1.2(MIT)를 사용합니다. 주소는 로컬에서 PNG로 변환하고 HWPX 내부에 저장합니다. 어두운 종이는 화면 전용 스타일시트에서 글자 대비만 조정합니다. 원본 색을 읽는 저장 코드에는 적용되지 않습니다.

탭과 용지 여백 검증에는 각각 `node tabs-test.mjs`, `node margins-test.mjs`를 사용하세요. `node theme-test.mjs`와 `node qr-test.mjs`는 PDF를 비교하거나 판독하기 위해 PATH의 pdftoppm을 사용합니다. QR 검증에는 jsQR 1.4.0이 필요하며 기존 모듈이 있는 디렉터리를 NODE_PATH로 지정할 수 있습니다. 검증 도구는 실행 파일에 포함되지 않습니다.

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
<a href="https://github.com/MeumOfficial/sejong/releases/latest/download/Sejong.exe">세종 다운로드</a>
```

### Windows 정식판 업데이트

- 정식판(`X.Y.0`, X ≥ 1)만 시작 시, 인터넷 재연결 시, 실행 중 6시간마다 [version.txt](https://github.com/MeumOfficial/sejong/releases/latest/download/version.txt)를 조회합니다. 연결 실패 시 10분 뒤 재시도합니다. 개발판, 로컬 빌드(`0.0.0`), MSIX와 자체 테스트는 조회하지 않습니다.
- 정식 배포 시에만 `scripts/publish.ps1`이 버전 번호만 담은 ASCII 파일을 첨부합니다. 이전 버전에 이 기능이 없다면 최초 한 번은 사용자가 정식판을 직접 내려받아야 합니다.
- 사용자가 확인하고 수정된 모든 탭의 저장이 끝나면 해당 태그의 SHA256SUMS.txt와 Sejong.exe를 받습니다. 해시와 EXE 버전을 확인한 뒤 같은 폴더에서 파일을 교체합니다. 새 프로세스를 시작하지 못하면 이전 EXE로 복구를 시도합니다. 실행 폴더 쓰기 권한이 필요합니다.
- Windows에서 빌드 후 `node update-test.mjs`로 저장·취소 흐름을, `./scripts/update-test.ps1`로 버전 비교와 임시 EXE 교체·재시작을 검증합니다.

## 소스에서 빌드

Windows에 Node.js 22 이상과 npm을 준비합니다. 브라우저 테스트에는 Chrome이 필요합니다. 저장소 루트에서 PowerShell로 실행합니다.

```powershell
npm ci
node --test scripts/plan.test.mjs
.\build-windows.ps1
node test.mjs
node layout-test.mjs
node theme-test.mjs
```

빌드 스크립트는 Microsoft.Web.WebView2 NuGet 패키지 1.0.4443.33을 받고 체크섬을 확인한 뒤 Windows의 .NET Framework 컴파일러로 dist/세종.exe와 동일한 배포용 dist/Sejong.exe를 만듭니다. dist에 함께 생성되는 HTML은 개발용으로 브라우저에서 실행할 경우 저장 시 다운로드가 발생합니다. Windows에서는 EXE를 사용하세요.

test.mjs와 layout-test.mjs는 실제 문서가 없는 복제본에서 실행하세요. 로컬 Chrome을 사용하며 테스트 문서와 스크린샷을 만듭니다. EXE의 --self-test 옵션은 임시 폴더를 사용하여 WebView2의 F5 선택, 파일 저장, 최근 문서와 테마 기록을 검사합니다. 종료 코드 0은 성공입니다.

- Desktop.cs는 Windows 창과 파일 경로, 열기·저장 대화상자를 담당합니다.
- app.js와 keys.js는 편집 명령과 단축키를, table.js는 셀 선택 및 크기 변경을 담당합니다.
- hwpx.js는 압축 처리와 XML 읽기·쓰기를 담당합니다.
- pages.js와 dialogs.js는 화면의 쪽 배치와 서식 대화상자를 담당합니다.
- index.html과 app.css는 화면과 인쇄 레이아웃을 담당합니다.

## 지원 범위

- 일반 HWPX와 열기·쓰기 암호 개발판을 지원합니다. 구형 .hwp, 배포용 문서, 서명 유지, 선택 글자 보호 생성·해제는 지원하지 않습니다. 파일은 50 MB, 압축 해제 결과는 총 160 MB까지로 제한합니다.

### 암호 문서 검증

한컴의 [패키지 설명](https://tech.hancom.com/hwpxformat/)과 [공개 모델](https://github.com/hancom-io/hwpx-owpml-model/blob/main/OWPML/Document.cpp)을 참고합니다. 열기 암호는 각 항목의 암호화 정보를 `META-INF/manifest.xml`에 기록하고 미리보기를 제외합니다. 파일 이름과 패키지 메타데이터는 공개될 수 있습니다. 쓰기 암호는 `settings.xml`의 `ModifyPasswordInfo`로 편집 권한을 확인합니다. 탭별 열기 키는 내보내기 불가능한 Web Crypto 키로 메모리에만 보관합니다.

빌드 후 `node security-test.mjs`로 세종과 Node/OpenSSL 간 양방향 처리, 오입력, 읽기 전용, 암호 해제 및 합성 보호 필드를 검사합니다. 한글 호환 여부는 아래 별도 시험으로 판정합니다.

1. PowerShell에서 `$env:SEJONG_FIXTURES='1'`을 설정하고 `node security-test.mjs`를 실행합니다. 생성 후 `Remove-Item Env:SEJONG_FIXTURES`로 해제합니다.
2. 한글에서 `dist/security-qa`의 `open.hwpx`, `write.hwpx`, `both.hwpx`를 엽니다. 합성 시험용 열기 암호는 `Sejong1234`, 쓰기 암호는 `수정12345`입니다. 틀린 열기 암호의 거부, 쓰기 암호 없이 읽기 전용으로 열리는지 확인합니다.
3. 정상 암호로 열어 본문 뒤에 `HANCOM-OK`를 추가하고 암호 설정을 유지한 채 각각 `hancom-open.hwpx`, `hancom-write.hwpx`, `hancom-both.hwpx`로 저장합니다. `node security-test.mjs --hancom`으로 세종의 재열기와 편집 가능 여부를 검사합니다. 한글 버전과 각 결과를 기록하고 실제 시험 문서는 커밋하지 않습니다.
- 화면은 웹 엔진이 글꼴과 줄 높이를 측정해 용지별로 나눕니다. 인쇄나 한컴 한글의 쪽 경계와 달라질 수 있습니다. 특히 다단, 복잡한 병합 표, 한 쪽보다 큰 개체와 긴 장평 적용 구간은 화면 배치가 달라질 수 있습니다. 일부 그림은 본문 안에 표시하고 지원하지 않는 개체는 간략히 표시합니다.
- 편집한 문단을 새로 구성할 때 고급 서식, 필드, 글머리표, 책갈피, 변경 기록 등의 정보가 달라지거나 누락될 수 있습니다. 목록은 일반 문자로 저장합니다. 여러 구역의 경계가 손상되면 저장을 중단합니다. 미리 보기 이미지는 갱신하지 않습니다.
- 붙여넣기는 일반 텍스트로 처리합니다. 찾기는 대소문자를 구분하지 않으며 서로 다른 서식 구간에 걸친 문자열은 건너뜁니다. 실행 취소 기록은 문서별로 메모리에 한정된 단계만 보관합니다.

## 라이선스와 참고 자료

자체 코드는 MIT 라이선스입니다. LICENSE와 NOTICE.txt를 함께 보관해 주세요. Skeleton.hwpx는 python-hwpx 7.5.0의 빈 문서이고 Apache-2.0이 적용됩니다. Microsoft WebView2 SDK, Lucide, fflate의 고지문은 NOTICE.txt와 프로그램의 도움말 메뉴에 포함했습니다.

- [한컴 한글 단축키 일람](https://help.hancom.com/hoffice110/ko-KR/Hwp/view/toolbar/shortcut%28table%29.htm)
- [한컴테크 HWPX 포맷 구조](https://tech.hancom.com/hwpxformat/)
- [python-hwpx](https://github.com/airmang/python-hwpx)
- [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/)

## Microsoft Store MSIX

세종의 무료 MSIX 스토어 배포 준비 절차는 [STORE_PREPARATION.md](STORE_PREPARATION.md)를 참고합니다. `pwsh -File scripts/package-msix.ps1 -Preview`는 제출용이 아닌 로컬 검수용 미서명 패키지를 생성합니다. 실제 Partner Center 등록·신원 확인과 정확한 앱 ID/Publisher가 있어야 정식 제출용 패키지를 생성할 수 있습니다.

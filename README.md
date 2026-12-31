# 세종대왕

**[Windows 최신 정식판 다운로드](https://github.com/MeumOfficial/sejong/releases/latest/download/Sejong.exe)** · [다운로드 페이지](https://meumofficial.github.io/sejong/) · [이전 버전과 개발판](https://github.com/MeumOfficial/sejong/releases)

Windows x64용 오프라인 HWPX 편집기입니다. 다운로드한 Sejong.exe를 더블클릭하면 됩니다. 한글과컴퓨터와 독립된 오픈소스 프로젝트입니다.

![세종대왕으로 예제 회의록 편집](docs/editor.png)

## 실행과 저장

- Windows 10/11 x64와 .NET Framework 4.8, Microsoft Edge WebView2 런타임이 있는 PC를 권장합니다. 프로그램은 실행 시 사용자 로컬 앱 데이터의 SejongDaewang 폴더에 WebView2 로더와 프로필을 둡니다. 문서는 PC 안에서 처리합니다.
- 폴더 버튼이나 Alt+O로 문서를 엽니다. 창이나 EXE 아이콘에 HWPX 파일을 놓아도 됩니다.
- Ctrl+S 또는 Alt+S는 현재 HWPX 파일에 **덮어씁니다**. 새 문서와 예제는 처음 한 번 저장 위치를 선택합니다. 다른 프로그램이 파일을 바꾼 경우에는 덮어쓰기 전에 확인합니다.
- Alt+V 또는 일반 편집 중 Ctrl+Shift+S로 다른 이름으로 저장합니다. 그 뒤 Ctrl+S는 새 파일에 저장합니다. 상단의 파일 이름을 직접 변경해도 다음 저장 때 경로를 묻습니다. 텍스트 내보내기는 현재 HWPX 저장 경로에 영향을 주지 않습니다.
- 중요한 원본이나 복잡한 서식이 있는 문서는 먼저 Alt+V로 사본을 만들어 편집하세요. 저장 전 새 파일을 같은 폴더에 완성한 다음 교체합니다. 자동 백업과 버전 기록은 없습니다.

## 최근 문서와 테마

- 파일 → 최근 파일 불러오기에서 최근에 열거나 저장한 HWPX 문서 10개를 다시 열 수 있습니다. 목록 지우기는 경로 기록만 없앱니다.
- 오른쪽 위 톱니바퀴나 도구 → 환경 설정에서 라이트 모드 또는 다크 모드를 선택합니다. 다크 모드에서도 용지와 글자색은 인쇄할 색상으로 유지합니다.
- Windows 앱은 최근 경로와 화면 테마를 %LOCALAPPDATA%\\SejongDaewang\\Settings-v3.txt에 기록합니다. 파일 본문은 이 목록에 넣지 않습니다.

## 용지와 쪽 나누기

- F7 또는 쪽 → 편집 용지에서 A3, A4, A5, B4, B5, Letter, Legal, 직접 지정 중 하나를 고릅니다. 방향, 크기, 좌우·위아래 여백과 머리말·꼬리말 위치는 mm 단위입니다. 위아래 여백은 종이 가장자리에서 본문까지의 전체 거리입니다.
- 입력한 본문이 한 장을 넘으면 다음 종이의 위쪽 여백 아래로 이어집니다. 문서를 편집하면 쪽 배치도 다시 계산됩니다. 표 밖에서 Ctrl+Enter를 누르면 다음 쪽에서 시작할 수 있습니다.
- Ctrl+N 다음 H를 누르거나 쪽 → 머리말 / 꼬리말을 선택합니다. 각 쪽에 반복할 글과 정렬 방향을 설정합니다. 쪽 번호 넣기를 누르면 {쪽} 위치에 숫자가 표시됩니다. 지우고 적용하면 삭제됩니다.
- 쪽 설정은 문서 전체에 적용합니다. 서로 다른 용지를 사용한 구역과 홀수·짝수별 머리말은 첫 구역의 모양으로 미리 봅니다. 머리말과 꼬리말을 바꾸면 기존 특수 구성을 단일 줄 텍스트로 교체합니다.

## 문단과 글자

- Alt+T 또는 서식 → 문단 모양에서 정렬, 첫 줄 들여쓰기·내어쓰기, 왼쪽·오른쪽 여백, 문단 위·아래 간격, 줄 간격을 바꿉니다.
- Alt+L 또는 서식 → 글자 모양에서 글꼴, 크기, 자간, 장평, 위·아래 첨자를 지정합니다. 줄 간격은 문단 단위로 적용합니다. 장평 100%가 기본 너비입니다.
- 형광펜은 글자 가장자리에 작은 여유와 둥근 모서리를 둡니다. HWPX에는 글자 배경색이 저장되며 다른 편집기에서는 색칠 범위와 모서리 모양이 다를 수 있습니다.

## 표 사용법

표 안의 경계선을 잡고 끌면 각 열의 너비와 행의 높이가 바뀝니다. 바깥 모서리는 표 전체를 가로와 세로로 조절합니다. 크기를 변경하는 동안 mm 단위가 표시됩니다. 문자가 들어갈 최소 공간과 용지 너비에 따라 실제 크기는 제한됩니다.

| 키 | 표 안에서의 동작 |
| --- | --- |
| F5 한 번 | 현재 셀을 회색으로 선택합니다. 화살표로 선택 셀을 옮깁니다. |
| F5 두 번 또는 Shift+F5 | 빨간 선택 범위를 화살표로 늘리거나 줄입니다. |
| F5 세 번 | 현재 표 전체를 선택합니다. |
| F7 / F8 | 셀 선택 상태에서 칸 전체 / 줄 전체를 선택합니다. |
| Enter / Esc | 셀 선택을 끝내고 편집으로 돌아갑니다. |
| Shift+Esc | 표 밖으로 이동합니다. |
| Tab / Shift+Tab, Alt+화살표 | 다음 / 이전 셀, 방향에 맞는 셀로 이동합니다. |
| Ctrl+Enter / Ctrl+Backspace | 일반 표에서 줄을 추가하거나 삭제합니다. |
| Alt+Insert / Alt+Delete | 줄 또는 칸을 선택해서 추가하거나 삭제합니다. |
| Ctrl+화살표 / Alt+화살표 | 셀 선택 상태에서 줄·칸의 크기를 변경하거나 표 전체 크기를 유지한 채 경계를 이동합니다. |
| H / W | 선택 범위의 줄 높이 / 칸 너비를 맞춥니다. |
| M / S | 선택한 셀을 합치거나 병합된 셀을 분리합니다. |
| P / C | 크기 / 배경색을 변경합니다. |
| Ctrl+C / Ctrl+X / Ctrl+V | 셀 내용을 탭과 줄바꿈으로 구분하여 복사, 잘라내기, 붙여넣기합니다. |
| Delete 또는 Ctrl+E | 선택한 셀의 내용을 지웁니다. |

## 자주 쓰는 단축키

- Alt+N 새 문서, Alt+P 또는 Ctrl+P 인쇄, Alt+X 종료, F1 도움말
- Ctrl+Z 되돌리기, Ctrl+Shift+Z 다시 실행, Ctrl+Y 한 줄 지우기
- F2 또는 Ctrl+F 찾기, Ctrl+F2 또는 Ctrl+H 찾아 바꾸기, Ctrl+L 다시 찾기
- F3 블록 선택, 반복해서 단어·문단·문서 선택
- Alt+L 글자 모양, Alt+T 문단 모양, F6 스타일, Ctrl+F10 문자표
- Ctrl+B / I / U 굵게·기울임·밑줄, Alt+Shift+E / R 글자 크기 변경
- Ctrl+Shift+L / C / R / M 왼쪽·가운데·오른쪽·양쪽 정렬
- Alt+Shift+Z / A 줄 간격 늘리기·줄이기
- Ctrl+N 다음 T 표 만들기, Ctrl+G 다음 W 폭 맞춤, Ctrl+G 다음 Q 100%, Ctrl+G 다음 Z 전체 화면
- Ctrl+M 다음 K / R / B 검정·빨강·파랑, Ctrl+K 다음 숫자는 위치 기억, Ctrl+Q 다음 숫자는 그 위치로 이동

한컴 한글의 기본 단축키를 참고했습니다. 전체 기능과 키 조합이 일치하지는 않습니다. 수식, 매크로, 쉬운 계산식, 고급 개체, 복잡한 셀 분할, 셀 하나만의 독립 크기 조절 및 일부 키는 지원하지 않거나 간소화했습니다. 미구현 명령은 “아직 준비중입니다”라고 표시합니다. 한영 전환 및 시스템 단축키는 Windows 설정을 따릅니다.

## 지원 범위

- 암호 없는 HWPX 전용입니다. 구형 .hwp, 배포용 및 암호화 문서, 서명 유지는 지원하지 않습니다. 파일은 50 MB, 압축 해제 결과는 총 160 MB까지로 제한합니다.
- 화면은 웹 엔진이 글꼴과 줄 높이를 측정해 용지별로 나눕니다. 인쇄나 한컴 한글의 쪽 경계와 달라질 수 있습니다. 특히 다단, 복잡한 병합 표, 한 쪽보다 큰 개체와 긴 장평 적용 구간은 화면 배치가 달라질 수 있습니다. 일부 그림은 본문 안에 표시하고 지원하지 않는 개체는 간략히 표시합니다.
- 편집한 문단을 새로 구성할 때 고급 서식, 필드, 글머리표, 책갈피, 변경 기록 등의 정보가 달라지거나 누락될 수 있습니다. 목록은 일반 문자로 저장합니다. 여러 구역의 경계가 손상되면 저장을 중단합니다. 미리 보기 이미지는 갱신하지 않습니다.
- 붙여넣기는 일반 텍스트로 처리합니다. 찾기는 대소문자를 구분하지 않으며 서로 다른 서식 구간에 걸친 문자열은 건너뜁니다. 실행 취소 기록은 문서별로 메모리에 한정된 단계만 보관합니다.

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

Windows에서 Node.js 22 이상과 npm을 준비하고 압축을 푼 sejong 폴더에서 PowerShell로 실행합니다.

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

## 라이선스와 참고 자료

자체 코드는 MIT 라이선스입니다. LICENSE와 NOTICE.txt를 함께 보관해 주세요. Skeleton.hwpx는 python-hwpx 7.5.0의 빈 문서이고 Apache-2.0이 적용됩니다. Microsoft WebView2 SDK, Lucide, fflate의 고지문은 NOTICE.txt와 프로그램의 도움말 메뉴에 포함했습니다.

- [한컴 한글 단축키 일람](https://help.hancom.com/hoffice110/ko-KR/Hwp/view/toolbar/shortcut%28table%29.htm)
- [한컴테크 HWPX 포맷 구조](https://tech.hancom.com/hwpxformat/)
- [python-hwpx](https://github.com/airmang/python-hwpx)
- [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/)

# 주말 어디갈까

서울·부산·강릉·제주·경주의 여행지를 지역별로 살펴보는 정적 웹사이트입니다. 핑크 테마, 실내만 필터, 대표 사진과 대체 그림을 제공합니다.

공개 사이트: https://dongrami12341.github.io/weekend-places/

## 로컬 실행

`python -m http.server 8000`을 실행하고 http://localhost:8000 을 엽니다.
`index.html`을 직접 열 때도 내장 데이터로 작동합니다.

## 데이터 수정과 자동 검사

1. `data/places.json`을 수정합니다. 모든 장소에는 `region`, `name`, `desc`, `indoor`(true/false), `image`가 있어야 합니다. 지역과 이름의 조합은 중복될 수 없습니다.
2. `powershell -ExecutionPolicy Bypass -File sync-data.ps1`로 HTML 내장 데이터를 동기화합니다.
3. `node tests/indoor-filter.test.cjs`, `node tests/place-images.cjs`를 실행합니다.
4. `python -m pip install Pillow==12.0.0` 후 `python scripts/check_places.py`를 실행합니다. 외부 이미지는 HTTPS 응답과 이미지 디코딩을 검사하고, 저장소 안 SVG도 확인합니다. 네트워크 없는 로컬 작업에서는 `--offline`을 쓸 수 있지만 CI는 항상 온라인 검사를 합니다.
5. 새 브랜치를 push하고 PR을 만듭니다. Actions의 `place-data-check`가 통과해야 main에 병합할 수 있습니다.

GitHub Pages는 main의 루트 폴더를 게시합니다. 병합 뒤 `pages build and deployment`가 성공하면 공개 주소에 반영됩니다. 외부 이미지가 실패하면 검사 로그의 주소를 수정하거나 `images/`의 SVG 임시 그림으로 교체합니다.

게시 시 이전 파일 캐시가 남지 않도록 CSS·JavaScript·JSON URL에 `v=lab7` 버전을 붙였습니다. 파일을 바꾸어 다시 게시할 때 이 버전도 함께 갱신하세요.

# LyricLume · 역광

[中文](README.md) · [English](README.en.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Français](README.fr.md) · [العربية](README.ar.md)

<img src="docs/demo.gif" width="620" alt="LyricLume 데모">

**Spotify에 글자 단위 가사(karaoke)를, 가사는 당신의 언어로.**

원문은 Spotify 자체 가사 API에서 가져옵니다(스크래핑 없음, 곡을 잘못 찾지 않음). 번역은 **中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية** 8개 언어를 지원하며 UI 언어를 자동으로 따릅니다.

---

## 버튼 위치

| 위치 | 버튼 | 기능 |
|---|---|---|
| ![플레이어 바](docs/btn-playerbar.png) | `LL` | 전체 화면 가사 패널 열기 (`Ctrl+Shift+L` 가능) |
| ![재생목록](docs/btn-playlist.png) | `↑` / `◉` | 목록 맨 위로 / 재생 중인 곡으로 이동 |
| ![가사 패널](docs/btn-overlay.png) | `번역` / `한` | 번역 표시·숨기기 / 번역 언어 변경 |

---

## 기능

- **글자 단위 하이라이트** — 줄 전체가 바뀌는 게 아니라 왼쪽에서 오른쪽으로 흐릅니다
- **8개 언어 번역** — 中文 · English · 日本語 · 한국어 · Русский · Español · Français · العربية. 기본값은 UI 언어이며 팔레트 아래 버튼으로 변경
- **번역 켜기/끄기** — 오른쪽 위 `번역 / TR / 译 / 訳 / ПЕР / TRAD` 버튼. 원문과 같은 언어를 고르면 자동으로 회색 처리됩니다
- **플레이어 바에서 열기** — 재생 바의 `LL` 알약 버튼 또는 `Ctrl+Shift+L`
- **재생목록 플로팅 버튼** — 오른쪽 위에 "맨 위로"와 "재생 중인 곡으로 이동"
- **로컬 캐시** — 같은 곡·같은 언어는 한 번만 번역

## 설치

1. [Spotify 공식 버전](https://www.spotify.com/download/windows/)(Microsoft Store 버전 불가), [Node.js](https://nodejs.org/), [Spicetify](https://spicetify.app/) 준비
2. 이 저장소를 내려받아 폴더에서 `install.ps1`을 마우스 오른쪽 클릭 → "PowerShell로 실행"
3. Spotify 재시작

수동 설치와 자세한 절차는 [中文 README](README.md) / [English README](README.en.md)를 참고하세요.

## 사용법

| 동작 | 설명 |
|---|---|
| `LL` 알약 / `Ctrl+Shift+L` | 전체 화면 가사 패널 열기 |
| 오른쪽 위 `번역` 버튼 | 번역 표시/숨기기 |
| 팔레트 아래 언어 버튼 | 번역 대상 언어 선택 |
| 휠 / 드래그 | 가사 스크롤(4초 후 현재 줄로 복귀) |
| 줄에 마우스 오버 | `▶ 0'47''`이 나타나며 그 지점부터 재생 |

## 알려진 문제

| 증상 | 원인 / 대처 |
|---|---|
| 일부 곡에서 번역이 없음 | 무료 번역 API(Google / Bing / Yandex)는 IP 단위로 제한됩니다. 보통 수십 분 내 회복 |
| 번역이 기계적임 | 기계 번역이라 비유와 운율이 손실됩니다 |
| 재시작 후 첫 곡에서 "재생 중인 곡으로 이동"이 안 됨 | Spotify는 재생이 시작되기 전까지 재생 위치를 저장하지 않습니다. 한 번 재생(바로 일시정지해도 됨)하면 정상 동작합니다 |
| 중국어 번역이 QQ뮤직/넷이즈에서 오지 않음 | 원문을 Spotify에서 가져오도록 바뀌었기 때문입니다. Spotify에 가사가 없는 곡만 QQ/넷이즈로 대체합니다 |

## 라이선스

[GPL-3.0](LICENSE)

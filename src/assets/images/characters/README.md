# OVENOTE 캐릭터 이미지

쿠키 16종, 몽실 16종의 개별 투명 배경 PNG입니다. 기본 동작 8종과 추가 동작 8종으로 구성합니다.

- `cookie/`: 쿠키 — 셰프 모자와 노란 체크 앞치마를 입은 초코칩 쿠키
- `mongsil/`: 몽실 — 머리에 버터를 얹은 크림색 반죽 캐릭터
- 미리보기(`preview.html`)와 생성 프롬프트 기록(`generation-prompts.json`)은 앱 코드가 아니라서 **docs 저장소 `characters/`** 로 옮겼습니다. 미리보기는 frontend·docs 저장소를 같은 폴더(`ovenote/`)에 나란히 받아 두면 브라우저에서 바로 열립니다.

각 PNG는 **320 × 320** RGBA이며 실제 알파 투명도를 포함합니다. 화면 최대 표시 크기(160px)의 2배로 줄인 버전이고, 1254 × 1254 원본은 용량(약 27MB) 때문에 저장소 밖에 보관합니다. 배경, 바닥 그림자, 시트 제목과 동작 이름은 제외하고 캐릭터와 해당 동작의 소품·기호를 남겼습니다. 원본 시트를 참조해 이미지 생성 도구로 분리 제작한 결과로, 픽셀 단위의 원본 크롭과는 세부 선·비율이 다를 수 있습니다. 원본 시트는 보존합니다.

## 동작과 파일명

두 캐릭터 폴더에 같은 파일명을 사용합니다.

| 동작 | 파일명 |
| --- | --- |
| 환영해요 | `welcome.png` |
| 첫 기록 | `first-record.png` |
| 기록 중 | `writing.png` |
| 저장 완료 | `saved.png` |
| 분석 중 | `analyzing.png` |
| 분석 완료 | `analysis-complete.png` |
| 다시 도전 | `retry.png` |
| 오류 안내 | `error.png` |
| 이야기해요 | `talking.png` |
| 베이킹 완료 | `baking-complete.png` |
| 기록 비교 | `compare-records.png` |
| 환경 확인 | `environment-check.png` |
| 레시피 저장 | `save-recipe.png` |
| 비공개 기록 | `private-record.png` |
| 검색 결과 없음 | `no-results.png` |
| 괜찮아요 | `reassurance.png` |

## Vue에서 사용

```vue
<script setup>
import cookieWelcome from '@/assets/images/characters/cookie/welcome.png'
</script>

<template>
  <img :src="cookieWelcome" alt="손을 흔들며 반기는 쿠키" width="160" height="160" />
</template>
```

PNG 전체를 `object-fit: contain`으로 표시합니다. 기존 스프라이트 시트용 음수 위치나 확대 비율은 적용하지 않습니다.

## 생성 기록

2026-12-13, 내장 `image_gen` 도구 사용. 사용자가 제공한 쿠키 기본·추가 동작, 몽실 기본·추가 동작 시트의 각 칸을 기준으로 동작별로 분리 생성하고, 형태가 달라진 결과는 확인된 캐릭터 이미지를 참조해 수정했습니다. 몽실 기본 동작은 당시 프로젝트에 있던 몽실 시트(`mongsil-sprite.png`, 현재는 삭제)도 참조했습니다. 공통 요청은 선택한 캐릭터의 디자인·표정·동작·소품을 유지하고, 다른 캐릭터·배경·제목·동작명을 제거하여 실제 투명 배경의 개별 PNG로 만드는 것입니다. 구체적인 최종 프롬프트는 docs 저장소 `characters/generation-prompts.json`에 기록합니다.

# awana-slides-proxy

어와나 LMS 진행 슬라이드 화면에서 공개된 구글 슬라이드를 PDF로 받아 장별 렌더링하기 위한 읽기 전용 CORS 중계 Worker입니다.

## 엔드포인트

- `GET /pdf?id=<presentationId>`
  - `id`는 `/^[a-zA-Z0-9_-]{10,120}$/` 형식만 허용합니다.
  - `https://docs.google.com/presentation/d/<id>/export/pdf`를 따라가 PDF 응답일 때만 `application/pdf`로 중계합니다.
  - 비공개 문서 등으로 HTML이 돌아오면 `403` JSON(`{ "error": "슬라이드가 공개되어 있지 않습니다." }`)을 반환합니다.
  - 기본 캐시는 `public, max-age=60`이며, `t` 쿼리 파라미터를 붙이면 `no-store`로 최신 슬라이드를 다시 받습니다.

## 배포

```bash
cd workers/slides-proxy
npx wrangler deploy
```

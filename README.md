# Sylvan Sanctum — 2D/HD-2D Action RPG

## Cấu trúc thư mục

- `src/` — Mã nguồn ứng dụng React + TypeScript + Three.js:
  - `App.tsx`, `main.tsx`, `index.css` — Entry point và điều phối vòng lặp game / render 3D.
  - `components/` — Giao diện HUD, màn hình chọn tướng, modal kết quả & cài đặt đồ họa.
  - `game/` — Logic gameplay, AI quái/bot PvP, va chạm 2D/3D, audio SFX, sprite catalog.
  - `render3d/` — Trình dựng thế giới 3D Three.js, chunk LOD culling, hiệu ứng gió lá và sprite 3D.
  - `catalog/` — Dữ liệu tướng (`tanks/`), skin Zoro (`zoroCatalog.ts`) và voice (`voiceCatalog.ts`).
- `public/` — Tài nguyên tĩnh được phục vụ trực tiếp ở `/`:
  - `map_manifest.json`, `terrain/`, `sanctum/`, `assets/` — Dữ liệu bản đồ Sylvan Sanctum 3D.
  - `tanks/`, `zoro/`, `voice/` — Sprite animation, icon kỹ năng và âm thanh nhân vật.
  - `sylvan-sanctum.html` — Bản đóng gói HTML độc lập để tải về.
- `docs/` — Tài liệu kỹ thuật (`3D_SKILL_VFX_GUIDE.md`).

## Lệnh phát triển

```bash
npm run dev     # Chạy dev server tại cổng 3000
npm run lint    # Kiểm tra TypeScript (tsc --noEmit)
npm test        # Chạy toàn bộ unit test
npm run build   # Đóng gói production vào dist/
```

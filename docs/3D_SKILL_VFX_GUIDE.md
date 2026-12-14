# Hướng Dẫn Làm Chiêu 3D (Chuẩn Thor E & R) Cho Các Nhân Vật Khác

Tài liệu này lưu lại kiến trúc 5 lớp giúp chiêu **E** và **R** của **Thor** có chiều sâu 3D rõ rệt trên bản đồ Three.js (`src/render3d/WorldRenderer.ts` + `src/game/engine.ts`), để áp dụng nhất quán cho các tướng khác (**Zoro**, **Apocalypse**, **Chopper**, **Panda**, **Kaelen**).

---

## 1. Tại sao chiêu E & R của Thor nhìn như 3D?

Thay vì chỉ vẽ 1 sprite 2D phẳng, mỗi chiêu của Thor kết hợp **hình khối 3D bám địa hình + sprite dựng trục đứng + hạt 3D + phản hồi vật lý/âm thanh**:

### Lớp 1 — Vòng 3D đa tầng bám mặt đất (`updateZones` trong `src/render3d/WorldRenderer.ts`)
Mỗi `ZoneEffect` được render bằng **3 mesh Three.js đồng tâm** (`AdditiveBlending`, `depthWrite: false`, `depthTest: false`, `toneMapped: false`, đặt sát mặt đất `groundY + 0.12 / 0.14 / 0.16`):
- `mesh` (`RingGeometry`): viền vùng ảnh hưởng (`scale = r3d`).
- `innerMesh` (`CircleGeometry`): đĩa năng lượng nền bên trong.
- `pulseMesh` (`RingGeometry`): vòng xung nhịp chuyển động.

**Hai mẫu chuyển động chính của Thor:**
1. **Chiêu R (`thorStrikeCue` — Tụ lực -> Sét giáng 1 lần):**
   - **Pha tích tụ (`!detonated`)**:
     - `prog = clamp(1 - z.delay / maxDelay, 0, 1)`
     - Viền ngoài nhấp nháy theo `sin(simTime * 22)`, đổi màu cảnh báo khi `prog > 0.7` (`#38bdf8` → `#fef08a`).
     - Đĩa trong nở dần từ tâm (`scale = r3d * prog`), độ mờ tăng dần (`0.16 + prog * 0.28`).
     - Vòng xung **thu vào tâm** (`scale = r3d * (1.06 - prog * 0.48)`), kết hợp sẵn sprite vòng xoáy `slow01` (xoay trên mặt đất) và tia tụ điện tại người Thor.
   - **Pha kích nổ (`detonated`)**:
     - `detProg = clamp(1 - z.life / maxLife, 0, 1)` và `fade = Math.pow(1 - detProg, 1.4)`.
     - Vòng xung **phóng ra ngoài** (`scale = r3d * (0.52 + detProg * 0.85)`), chớp `PointLight` chiếu sáng địa hình 3D và phát đúng **1 lần** (`loop = false`, `AdditiveBlending`) các sprite có sẵn của R: `si_leishenr` (cột sét giáng từ trời, `playbackRate = 0.65`), `slow01` (sóng xoáy mặt đất), `normal_bullet_blow02` (sóng xung kích trung tâm + 4 điểm nổ rìa + mục tiêu trúng đòn), không dùng `si_leishenk` của chiêu E và không tự dựng thêm hình khối VFX giả.
2. **Chiêu E (`thorField` — Búa aim theo tâm -> Trường điện từ duy trì):**
   - Búa bay thẳng tới đúng tâm chuột (trong tầm `28–720px`, không dừng sớm khi chạm mục tiêu trên đường bay) rồi kích hoạt `si_leishenk` + `thorField`.
   - Đĩa nền rung nhẹ theo `sin(simTime * 8 + z.id)`, vòng xung lặp từ tâm ra rìa: `ripple = (simTime * 1.15) % 1`, `scale = r3d * (0.38 + ripple * 0.62)`, độ mờ giảm dần `(1 - ripple)`.

### Lớp 2 — Tách Sprite Mặt Đất vs Sprite Dựng Đứng (`updateSpriteEffects` trong `WorldRenderer.ts`)
Kết hợp 2 loại sprite từ atlas vào cùng 1 tọa độ 3D `(x, y)` để tạo giao cắt không gian 3D:
- **Sprite nằm bẹt theo mặt đất** (`GROUND_SKILL_ANIMS`):
  - Ví dụ: `'slow01'` (sóng điện tỏa trên đất).
  - Mesh xoay `rotation.set(-Math.PI / 2, -alpha, 0)`, đặt tại `groundY + 0.38`, `renderOrder = 3`.
- **Sprite dựng đứng hướng camera (Billboard)** (KHÔNG thêm vào `GROUND_SKILL_ANIMS`):
  - Ví dụ: `'si_leishenr'` (cột sét giáng từ trời), `'si_leishenk'` (trường sét), `'normal_bullet_blow02'` (vụ nổ trên không).
  - Dùng `rig.mesh.quaternion.copy(this.camera.quaternion)`.
  - **Bí quyết quan trọng**: Neo điểm gốc sát mặt đất (`basePivotY = groundY + 0.25`) cho hiệu ứng cột/sét giáng (`si_leishenr`, `si_leishenk`) thay vì ngang ngực (`groundY + 1.2`), kết hợp `scale3dBoost` (`1.85` cho AoE lớn) để cột sét mọc thẳng từ tâm vòng tròn 3D dưới đất.

### Lớp 3 — Hạt phát sáng 3D Instanced (`InstancedMesh` + `spawnBurst`)
- **Pha tụ lực (R)**: Hạt sinh ở rìa đang co lại (`r = z.radius * (0.25 + 0.75 * delay/0.6)`) và lao vào tâm (`vx = -cos * 90, vy = -sin * 90`), khớp với vòng `pulseMesh` thu vào.
- **Pha nổ & tick (E/R)**: Gọi `spawnThorElectricBurst(x, y, intensity)` phát **2 tầng màu**: lớp ngoài (`#38bdf8`) + lõi sáng (`#fef08a`), giúp điểm nổ có độ chói trung tâm rõ trên nền tối.

### Lớp 4 — Hitstop, Camera Shake & Status VFX
- Khi kích nổ E/R: `hitstopTimer` (`0.035–0.04s`) + `shakeTrauma` (`0.36–0.4`).
- Gắn thêm hiệu ứng trạng thái lên mục tiêu trúng đòn (`slow`, `buff_leishenb1`, `buff_leishenb2`) để nối tiếp phản hồi thị giác.

### Lớp 5 — Multi-Atlas & Âm Thanh 2 Pha
- Các animation lớn như `si_leishenk` hỗ trợ đọc `frame.atlasUrl` từng frame (nhiều trang `root_0.png`, `root_1.png`).
- Âm thanh tách 2 pha rõ rệt: **Pha tung chiêu / tích tụ** (`playThorHammerThrow`, `playThorRCast`) và **Pha kích nổ / tick** (`playThorHammerDetonate`, `playThorFieldTick`, `playThorRStrike`).

---

## 2. Quy trình 4 bước áp dụng cho nhân vật khác

### Bước 1: Định nghĩa Zone mới trong `src/game/types.ts`
Thêm `kind` mới vào `ZoneEffect['kind']` (hiện có `'thorField' | 'thorStrikeCue'`), ví dụ:
- `'apocBombZone'` (vùng bom/tên lửa tụ lực → nổ)
- `'zoroDomain'` (kiếm khí xoáy / vùng trảm)
- `'chopperHealZone'` (vùng hồi máu / sóng âm)
- `'pandaQuakeZone'` (vùng địa chấn tụ lực / dư chấn)
- `'kaelenAstralZone'` (vùng tinh tú tụ lực → giáng chùm tia)

### Bước 2: Phát sự kiện 2 pha trong `src/game/engine.ts`
1. Khi cast skill: đẩy `ZoneEffect` vào `this.zones` (`delay > 0` nếu có tụ lực, hoặc `delay: 0, detonated: true` nếu nổ/duy trì ngay) + phát SFX pha cast.
2. Trong `updateZones(dt)`:
   - Nếu `!z.detonated`: spawn hạt hút vào tâm mỗi frame, khi `z.delay <= 0` thì set `z.detonated = true`, spawn **1 sprite mặt đất** + **1 sprite billboard neo đất (`groundY + 0.25`)** + **burst 2 tầng màu** + `hitstopTimer` + `shakeTrauma` + SFX pha nổ.
   - Nếu là vùng duy trì (`life > 0`): spawn hạt rải ngẫu nhiên trong bán kính và gây damage/slow theo `tickTimer`.

### Bước 3: Map màu & chuyển động 3D trong `src/render3d/WorldRenderer.ts`
1. **Trong `updateZones(snap)`**: Thêm nhánh `else if (z.kind === '...')` dùng lại `zonePool` (`mesh`, `innerMesh`, `pulseMesh`) với bảng màu của tướng:
   - **Zoro**: Viền `#4ade80` / `#22d3ee`, lõi `#16a34a`, xung `#bbf7d0` (hoặc theo màu skin).
   - **Apocalypse**: Viền `#f97316` → `#ef4444`, lõi `#fb923c`, xung `#fde047`.
   - **Chopper**: Viền `#f472b6` / `#4ade80`, lõi `#fb7185`, xung `#fbcfe8`.
   - **Panda**: Viền `#f59e0b` / `#fbbf24`, lõi `#d97706`, xung `#fef08a`.
   - **Kaelen**: Viền `#3bf0e4` / `#a855f7`, lõi `#0ea5e9`, xung `#e0f2fe`.
2. **Trong `GROUND_SKILL_ANIMS` & `updateSpriteEffects(snap)`**:
   - Đưa animation sóng mặt đất của tướng vào `GROUND_SKILL_ANIMS`.
   - Với animation cột nổ/trụ năng lượng đứng của tướng đó, đặt `basePivotY = groundY + 0.25` và chỉnh `scale3dBoost` (~`1.3`–`1.85`) để khớp bán kính `ZoneEffect`.

### Bước 4: Gắn âm thanh tương ứng trong `src/game/audio.ts` & `src/moba/audio.ts`
- Nếu có `.mp3` trong `catalogData.ts` (`sounds.e`, `sounds.r`), dùng `this.sfx.playClip(...)`.
- Nếu chưa có hoặc cần thêm lớp tiếng tụ lực / kích nổ / tick, tạo hàm Web Audio API tương ứng trong `SoundFX` và `MobaAudio` (theo mẫu `playThorRCast` / `playThorRStrike`) và gọi ở cả pha cast lẫn pha nổ trong `updateZones`.

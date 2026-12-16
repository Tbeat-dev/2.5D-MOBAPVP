# Panda — bộ asset tách riêng

Tank ID: `10000003`. Bộ này được gom theo `dependencyManifests.tanks.10000003` trong catalog, gồm ngoại hình gốc (external 113), 5 ngoại hình/skin được khai báo, skill và các dependency liên quan.

## Thư mục

- `assets/source/zh_CN/...`: file nguồn gốc, đổi tên theo đường dẫn logic để dễ nhận diện; có PNG/JPG, âm thanh và SWF.
- `assets/runtime/html5/...`: atlas/ảnh đã dựng mà client hiện tải; giữ nguyên đường dẫn runtime tương đối.
- `assets/runtime/rez/...`: asset runtime được tải trực tiếp từ `rez`, nếu có.
- `catalog/panda_manifest.json`: ID skill, biến thể ngoại hình, closure dependency và SHA-256 để tra ngược.
- `catalog/asset_index.csv`: bảng tìm nhanh tên asset, đường dẫn trong gói và SHA-256.
- `code/panda_actions.py`: logic gameplay Panda; file này không phải asset animation.

## Nguồn animation

- Ngoại hình gốc: `assets/source/zh_CN/tank/body/gongfuxiongmao03_body.png` và `assets/source/zh_CN/tank/cannon/gongfuxiongmao03_cannon.png`.
- Skill 1, template `301201`: charge effect `3201`, dùng `skill_xiongmao01.swf`.
- Skill 2, template `301301`: skill effect `460`, dùng `blow_xiongmao_k.swf`.
- Đòn thường, template `301100`: bullet exhibit `428`, gồm `baozi.png` và hiệu ứng nổ dùng chung.
- Skill slot 10, template `301401`: animation/va chạm được điều khiển thêm trong `panda_actions.py` và buff của Panda; xem các SWF trong `assets/source/zh_CN/swf/buff/`.
- Hiệu ứng phản đòn `301331` dùng bullet exhibit `205`; code gọi trong nhánh phản đòn của `panda_actions.py`.

Các ID slot được khai báo ngay đầu `panda_actions.py`. Tên phím thực tế có thể thay đổi theo cài đặt của người chơi.

## Chỉnh sửa

Ưu tiên sửa file trong `assets/source`, không sửa atlas trong `assets/runtime` làm nguồn chính. Runtime atlas được sinh/đóng dấu hash và catalog đang tham chiếu đúng các bản đó. Repo chưa có pipeline build lại toàn bộ SWF/catalog từ thư mục tách này; sửa file nguồn ở đây chưa tự cập nhật game. `panda_manifest.json` và `asset_index.csv` giữ mapping/hash để lần sau nối lại quy trình.

## Phạm vi

Đã gom 53 file nguồn gốc (21 SWF) và 54 file runtime; catalog báo không thiếu dependency cho các biến thể đã chọn. Một số hiệu ứng/âm thanh dùng chung với tank khác vẫn được sao chép vì Panda tham chiếu đến chúng.

## Combat demo trong `zoro_duel`

`config/tanks.json` marks Panda as `panda_demo`. The local combat implementation follows `code/panda_actions.py`; cooldowns, target checks and order of effects were read from that module rather than inferred from the UI labels.

| Slot | Implemented action | Original visuals/audio |
| --- | --- | --- |
| Basic · `301100` | Physical projectile. A landed basic hit restores 1% maximum HP, matching `on_bullet_hit`. | Exhibit `428`: `baozi.png`, `normal_bullet_blow.swf`, `xiongmao_mantou.mp3`. |
| Q · `301201` | After 100 ms, cleanse slow/stun, grant a 15% maximum HP shield for 4 seconds, pull an enemy within 192 to 72 range, stun for 0.5 seconds, then deal 157% physical attack. Q remains usable while stunned. Cooldown: 8 seconds. | Exhibit `3201`: `skill_xiongmao01.swf`, `buff_xiongmao01.swf`, `slow.swf`, `xiongmao_hudun.mp3`. |
| E · `301301` | After 100 ms, teleport to an enemy within 336, deal 233% physical attack with full lifesteal, then create a 5 second aura. Every 250 ms, targets within 192 take 25% attack damage, are slowed, and heal Panda for damage dealt. Incoming energy attacks reflect 50% of the attacker's attack stat as physical damage and lifesteal that amount. Cooldown starts after the aura and lasts 20 seconds. | Exhibit `460`: `blow_xiongmao_k.swf`, `buff_xiongmao02.swf`, `slow01.swf`, `xiongmao_shengnongdaxia.mp3`. |
| R · `301401` | Roll up to 336 at 720 units/second. A crossed enemy takes 171% physical attack, is stunned for 1 second and slowed 50% for 2 seconds. Cooldown: 6 seconds. | `buff_xiongmao03.swf`, `slow.swf`, `slow01.swf`, `xiongmao_r.mp3`. |

This duel only has one opponent per side, so the native multi-target pulls, aura ticks and roll hit set can affect at most that opponent. Panda's E movement is immediate after its 100 ms ready time; there are no map obstacles to stop the roll.

The combat path is `game/match.py` (`panda_demo` handlers), `game/bot.py` (bot ability choices), and `web/game.js` (aura, pull, teleport, roll, clip and sound presentation). The importer adds the listed SWFs to `animation_catalog.json` when a derived runtime clip exists; keep the source asset and native ID mapping intact when editing the skill.

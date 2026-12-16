# Apocalypse · tank 10000072

Đây là tank thử nghiệm thứ hai đã được nối vào duel server theo action riêng. `code/apocalypse_actions.py` là nguồn hành vi gốc; registry và asset được tra theo skill/buff ID, không suy đoán từ tên file.

## Đường đi từ source tới trận đấu

1. `tank_manifest.json` xác định module `apocalypse_actions` và danh sách resource gốc.
2. `config/tanks.json` gắn tank `10000072` với các ID đánh thường/nội tại/Q/E/R: `346100`, `346101`, `346201`, `346301`, `346401`.
3. `code/apocalypse_actions.py` định nghĩa slot (`SLOTS`), điều kiện cast, cooldown, đòn trì hoãn, buff, projectile, sát thương và hồi máu.
4. `tools/import_91_tanks.py` nối các skill/exhibit/buff tới MP3 và SWF gốc; clip đã chuyển đổi được ghi vào `animation_catalog.json` cùng atlas, frame và timing.
5. `game/match.py` chạy luật `apocalypse_demo`, rồi gửi event chứa vị trí, animation và sound.
6. `web/game.js` đọc event để vẽ projectile, hình nón/nổ, chạy clip từ catalog và phát MP3 trong package.

## Kỹ năng và luật đã ánh xạ

| Slot | ID gốc | Luật trong duel server | Animation / sound |
| --- | --- | --- | --- |
| Đánh thường | `346100` | Sát thương bằng 150% attack, projectile nhanh hơn 1,5 lần; tầm 580. | `bullet_tianqi01.png`, `tianqi_p.mp3`; trúng mục tiêu chạy `tianqi03_blow.swf`. |
| Nội tại hồi phục | `346101`; buff `346112`, `346113` | Khi nhận sát thương HP và còn sống dưới 50% HP: xóa slow/choáng, hồi ngay 10% HP rồi hồi 4% mỗi giây trong 5 giây; hồi chiêu 30 giây. | `buff_tianqi01.swf`. |
| Nội tại bắn nhanh | buff `346121`, `346131`, `346132` | Mỗi 3 giây nạp một lượt đánh thường ba viên. Mỗi lần dùng skill nạp hai lượt đánh thường ba viên và tăng tốc đánh 50% trong 2 giây. | `buff_tianqi03.swf`; hai viên phụ bay sau viên đầu 100 ms và 200 ms. |
| Q · Chấn Động Oanh Kích | `346201` | Khóa di chuyển 100 ms, đánh dải thẳng dài 480/rộng 72, sát thương 150%; Apocalypse tăng tốc di chuyển 50% trong 2 giây. Không áp slow lên địch. Hồi chiêu 6 giây. | `skill_tianqi01.swf`, `tianqi_e.mp3`, va chạm `tianqi02_blow.swf`; buff tốc chạy dùng `buff_tianqi03.swf`. |
| E · Phi Đạn Bạo Phá | `346301` | Khóa di chuyển 100 ms, bắn tên lửa xuyên vật cản; chạm địch đầu tiên nổ bán kính 120 và choáng 0,5 giây. Sát thương tăng từ 203% tới 518% theo quãng bay. Hồi chiêu 25 giây. | Nạp `skill_tianqi03.swf` theo hướng cố định tại tank, phóng `skill_tianqi02.swf` xoay theo hướng ngắm; đạn `bullet_tianqi02.png`, nổ `si_tianqi01_blow.swf`, choáng `slow.swf`, âm thanh `tianqi_k_01.mp3`. |
| R · Bách Phát Bách Trúng | `346401` | Khóa di chuyển 100 ms; đẩy mục tiêu trong hình nón 30°/tầm 168 lùi tối đa 240; bắn 5 viên theo góc −15°, −7,5°, 0°, 7,5°, 15°. Mỗi mục tiêu nhận tối đa 250% attack từ cả loạt, bị slow 50% trong 2 giây. Hồi chiêu 8 giây. | `skill_tianqi02.swf`, `bullet_tianqi03.png`, va chạm `tianqi02_blow.swf`, slow `slow01.swf`, `tianqi_p.mp3`. |

## Kiểm tra khi chỉnh tank

- Đối chiếu slot với `SLOTS` trong action module trước khi đổi `native_skill_ids` hoặc hồ sơ Q/E/R.
- Khi thiếu hình, kiểm tra `animation_catalog.json` có clip và atlas tương ứng; khi thiếu tiếng, kiểm tra đường dẫn file trong `assets/source/zh_CN/sound/` và event `sound`.
- Skill trong demo dùng thang cân bằng chung của server (500 HP, 34 attack); các hệ số, khoảng cách, cast delay, hồi chiêu và trạng thái Apocalypse lấy theo action gốc.
- Đấu trường local không mô phỏng vật cản/map, nên thuộc tính xuyên vật cản của E không thể hiện khác biệt so với bay thẳng. Chỉ Apocalypse có action model riêng trong mốc này; các tank chưa làm vẫn chạy sandbox chung.

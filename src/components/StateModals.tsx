import type { HUDState } from '../game/types';
import { getHeroSpec } from '../catalog/tanks/registry';

interface StateModalsProps {
  hud: HUDState;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function StateModals({
  hud,
  onResume,
  onRestart,
  onReturnTitle,
}: StateModalsProps) {
  if (hud.phase !== 'paused' && hud.phase !== 'victory' && hud.phase !== 'gameover') {
    return null;
  }

  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = hud.elapsedSeconds % 60;
  const timeLabel = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

  const isPaused = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';
  const isPvp = hud.mode === 'pvp';
  const botName = getHeroSpec(hud.botHeroId).name;

  const heading = isPaused
    ? 'Tạm Dừng'
    : isPvp
      ? isVictory
        ? 'Chiến Thắng Đấu Trường 1v1'
        : 'Thất Bại Trong Trận 1v1'
      : isVictory
        ? 'Thánh Địa Được Thanh Tẩy'
        : 'Hành Trình Gục Ngã';

  const subtitle = isPaused
    ? isPvp
      ? 'Trận đấu 1v1 đang tạm dừng. Sẵn sàng trở lại giao chiến?'
      : 'Lửa trại vẫn cháy. Sẵn sàng trở lại chiến đấu?'
    : isPvp
      ? isVictory
        ? `Bạn đã đánh bại Bot ${botName} trong trận quyết đấu tại Thánh Địa.`
        : `Bot ${botName} đã giành phần thắng. Hãy điều chỉnh chiến thuật và tái đấu!`
      : isVictory
        ? 'Bạn đã đánh bại toàn bộ quái vật trấn giữ đền cổ.'
        : 'Ánh đuốc đã tắt giữa rừng đêm. Hãy đứng dậy thử lại.';

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 16, 0.72)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="w-full max-w-md rounded-lg border p-6 md:p-7 text-center"
        style={{
          backgroundColor: '#111926',
          borderColor: isVictory ? 'rgba(255, 209, 102, 0.45)' : 'rgba(59, 240, 228, 0.3)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65)',
        }}
      >
        <h2
          id="modal-title"
          className="font-display-serif text-2xl md:text-3xl font-bold tracking-wide mb-2"
          style={{ color: isVictory ? '#ffd166' : isPaused ? '#eef5fc' : '#ff6b81' }}
        >
          {heading}
        </h2>
        <p className="text-sm text-[#9eb2c7] mb-6">{subtitle}</p>

        {/* 3 Run Summary Stat Tiles */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="rounded-md bg-[#0b111b] border border-white/10 py-3 px-2">
            <div className="text-[11px] text-[#7f95ab] font-semibold">
              {isPvp ? 'CHẾ ĐỘ' : 'ĐỢT'}
            </div>
            <div className="text-lg font-bold text-[#f0f6fc] tabular-nums">
              {isPvp ? 'PvP 1v1' : `${hud.wave}/${hud.maxWaves}`}
            </div>
          </div>
          <div className="rounded-md bg-[#0b111b] border border-white/10 py-3 px-2">
            <div className="text-[11px] text-[#7f95ab] font-semibold">
              {isPvp ? 'ĐỐI THỦ' : 'ĐÃ HẠ'}
            </div>
            <div className="text-lg font-bold text-[#3bf0e4] tabular-nums truncate">
              {isPvp ? `Bot ${botName}` : hud.kills}
            </div>
          </div>
          <div className="rounded-md bg-[#0b111b] border border-white/10 py-3 px-2">
            <div className="text-[11px] text-[#7f95ab] font-semibold">THỜI GIAN</div>
            <div className="text-lg font-bold text-[#ffd166] tabular-nums">{timeLabel}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {isPaused && (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-md bg-[#3bf0e4] hover:bg-[#6ff7ee] text-[#081218] font-semibold text-sm transition-colors cursor-pointer"
            >
              Tiếp Tục (Esc)
            </button>
          )}

          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className={`w-full py-3 rounded-md font-semibold text-sm transition-colors cursor-pointer ${
              isPaused
                ? 'bg-[#1a2638] hover:bg-[#233249] text-[#e6f0fa] border border-white/10'
                : 'bg-[#3bf0e4] hover:bg-[#6ff7ee] text-[#081218]'
            }`}
          >
            Chơi Lại
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 rounded-md bg-transparent hover:bg-white/5 text-[#a7bbd0] font-medium text-sm border border-white/10 transition-colors cursor-pointer"
          >
            Màn Hình Chính
          </button>

          <a
            href="/sylvan-sanctum.html"
            download="sylvan-sanctum.html"
            className="w-full py-2.5 rounded-md bg-transparent hover:bg-white/5 text-[#88d8d0] font-medium text-xs border border-[#3bf0e4]/20 transition-colors"
          >
            Tải Bản 1 File HTML Độc Lập
          </a>
        </div>
      </div>
    </div>
  );
}

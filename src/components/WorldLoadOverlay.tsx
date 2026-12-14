import type { WorldLoadProgress } from '../render3d/WorldRenderer';

interface WorldLoadOverlayProps {
  progress: WorldLoadProgress;
  ready: boolean;
  error: string | null;
  onRetry: () => void;
}

export function WorldLoadOverlay({
  progress,
  ready,
  error,
  onRetry,
}: WorldLoadOverlayProps) {
  if (ready) {
    return null;
  }

  const clampedPercent = Math.max(0, Math.min(100, Math.round(progress.percent)));

  return (
    <div
      data-testid="world-load-overlay"
      className="fixed inset-0 z-40 flex items-center justify-center p-6 select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #132131 0%, #0b121b 55%, #070b11 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-label="Đang tải thế giới 3D"
    >
      <div className="w-full max-w-md rounded-lg border border-white/12 bg-[#0d1520] p-7 text-center shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
        <div className="mx-auto mb-4 w-16 h-16 flex items-center justify-center">
          <svg
            viewBox="-32 -34 64 68"
            className="w-16 h-16 overflow-visible"
            aria-hidden="true"
          >
            <polygon
              points="0,-30 24,-9 16,24 -16,24 -24,-9"
              fill="#111a26"
              stroke="#3bf0e4"
              strokeWidth="2"
            />
            <path
              d="M0,-22 L6,6 L0,16 L-6,6 Z"
              fill="#ffd166"
              stroke="#0b1018"
              strokeWidth="1.5"
            />
            <circle cx="0" cy="-6" r="3.5" fill="#3bf0e4" />
            <path
              d="M-13,11 Q0,20 13,11"
              fill="none"
              stroke="#499b7c"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <h1 className="font-display-serif text-2xl font-bold tracking-[0.08em] text-[#f3f7fc]">
          SYLVAN SANCTUM
        </h1>
        <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8ba5bd]">
          Thánh Địa Rừng Cổ · 3D HD-2D
        </p>

        {error ? (
          <div className="mt-6 rounded-md border border-rose-400/40 bg-[#1c0f16] p-4 text-left">
            <div className="text-xs font-bold text-rose-300 mb-1">
              Không tải được tài nguyên 3D
            </div>
            <p className="text-xs text-rose-200/85 leading-relaxed mb-4">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="w-full py-2.5 rounded-md bg-[#3bf0e4] hover:bg-[#6ff7ee] text-[#081218] text-xs font-bold transition-colors cursor-pointer"
            >
              Thử Lại
            </button>
          </div>
        ) : (
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#c5d7e8] font-medium truncate pr-3">
                {progress.stageLabel || 'Đang khởi tạo bản đồ 3D...'}
              </span>
              <span className="text-[#3bf0e4] font-bold tabular-nums shrink-0">
                {clampedPercent}%
              </span>
            </div>

            <div className="h-2.5 w-full rounded-sm bg-[#070b12] border border-white/10 overflow-hidden">
              <div
                className="h-full w-full transition-transform duration-200 ease-out"
                style={{
                  transform: `scaleX(${clampedPercent / 100})`,
                  transformOrigin: 'left center',
                  background: 'linear-gradient(90deg, #2ec4b6 0%, #3bf0e4 60%, #ffd166 100%)',
                }}
              />
            </div>

            <div className="mt-3 text-[11px] text-[#7c94ab]">
              Đang nạp địa hình, kiến trúc thánh địa và hệ thực vật rừng cổ
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

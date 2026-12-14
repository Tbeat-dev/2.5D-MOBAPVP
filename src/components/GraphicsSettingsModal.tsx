import { useEffect, useState } from 'react';
import {
  DEFAULT_KEY_BINDINGS,
  formatKeyCodeLabel,
  KEYBIND_ACTION_LIST,
  type KeyAction,
  type KeyBindings,
  rebindKeyAction,
} from '../game/keybindings';
import {
  GRAPHICS_PRESETS,
  type GraphicsQualityPreset,
  type GraphicsSettings,
  MAX_CAMERA_Y_ANGLE_DEG,
  MAX_CAMERA_Y_YAW_DEG,
  MAX_RENDER_DISTANCE_M,
  MIN_CAMERA_Y_ANGLE_DEG,
  MIN_CAMERA_Y_YAW_DEG,
  MIN_RENDER_DISTANCE_M,
  type ShadowQuality,
} from '../render3d/WorldRenderer';

interface GraphicsSettingsModalProps {
  open: boolean;
  settings: GraphicsSettings;
  keyBindings: KeyBindings;
  onChange: (next: GraphicsSettings) => void;
  onChangeKeyBindings: (next: KeyBindings) => void;
  onClose: () => void;
}

type SettingsTab = 'graphics' | 'controls';

const MODIFIER_ONLY_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
]);

const WASD_PRESET_BINDINGS: KeyBindings = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  basicAttack: 'KeyJ',
  skillQ: 'KeyQ',
  skillE: 'KeyE',
  skillR: 'KeyR',
  spellHeal: 'Digit1',
  spellFlash: 'Digit2',
  openChest: 'KeyF',
};

const PRESET_OPTIONS: { id: GraphicsQualityPreset; label: string; meta: string }[] = [
  { id: 'low', label: 'Thấp', meta: '15m' },
  { id: 'medium', label: 'Trung Bình', meta: '35m' },
  { id: 'high', label: 'Cao', meta: '70m' },
];

const DISTANCE_QUICK_STEPS = [15, 35, 70, 120] as const;
const Y_ANGLE_QUICK_STEPS = [-10, 0, 10, 20] as const;
const Y_YAW_QUICK_STEPS = [-90, -45, 0, 45, 90] as const;

const SHADOW_OPTIONS: { id: ShadowQuality; label: string }[] = [
  { id: 'off', label: 'Tắt' },
  { id: 'low', label: 'Thấp' },
  { id: 'high', label: 'Cao' },
];

const RESOLUTION_OPTIONS: { value: number; label: string }[] = [
  { value: 0.75, label: '75%' },
  { value: 0.85, label: '85%' },
  { value: 1.0, label: '100%' },
];

export function GraphicsSettingsModal({
  open,
  settings,
  keyBindings,
  onChange,
  onChangeKeyBindings,
  onClose,
}: GraphicsSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('graphics');
  const [capturingAction, setCapturingAction] = useState<KeyAction | null>(null);

  useEffect(() => {
    if (!open) {
      setCapturingAction(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (capturingAction) {
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape' || e.key === 'Escape') {
          setCapturingAction(null);
          return;
        }
        if (MODIFIER_ONLY_CODES.has(e.code)) {
          return;
        }
        onChangeKeyBindings(rebindKeyAction(keyBindings, capturingAction, e.code));
        setCapturingAction(null);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, capturingAction, keyBindings, onChangeKeyBindings, onClose]);

  if (!open) {
    return null;
  }

  const applyPreset = (presetId: GraphicsQualityPreset) => {
    onChange({
      ...GRAPHICS_PRESETS[presetId],
      unlockYAxis: settings.unlockYAxis,
      cameraYOffsetDeg: settings.cameraYOffsetDeg,
      cameraYYawDeg: settings.cameraYYawDeg,
    });
  };

  const updatePartial = (patch: Partial<GraphicsSettings>) => {
    const nextDist = Math.max(
      MIN_RENDER_DISTANCE_M,
      Math.min(MAX_RENDER_DISTANCE_M, patch.renderDistanceMeters ?? settings.renderDistanceMeters)
    );
    const nextYDeg = Math.max(
      MIN_CAMERA_Y_ANGLE_DEG,
      Math.min(MAX_CAMERA_Y_ANGLE_DEG, patch.cameraYOffsetDeg ?? settings.cameraYOffsetDeg)
    );
    const nextYawDeg = Math.max(
      MIN_CAMERA_Y_YAW_DEG,
      Math.min(MAX_CAMERA_Y_YAW_DEG, patch.cameraYYawDeg ?? settings.cameraYYawDeg)
    );
    onChange({
      ...settings,
      ...patch,
      renderDistanceMeters: nextDist,
      cameraYOffsetDeg: nextYDeg,
      cameraYYawDeg: nextYawDeg,
    });
  };

  const summonerActions = KEYBIND_ACTION_LIST.filter((a) => a.group === 'summoner');
  const combatActions = KEYBIND_ACTION_LIST.filter((a) => a.group === 'combat');
  const moveActions = KEYBIND_ACTION_LIST.filter((a) => a.group === 'move');

  const renderKeyRow = (item: (typeof KEYBIND_ACTION_LIST)[number]) => {
    const isCapturing = capturingAction === item.action;
    const keyLabel = formatKeyCodeLabel(keyBindings[item.action]);
    return (
      <div
        key={item.action}
        className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-md border border-white/10 bg-[#0a1019]"
      >
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#e6eff8] truncate">{item.label}</div>
          <div className="text-[10px] text-[#7f97af] truncate">{item.hint}</div>
        </div>
        <button
          type="button"
          tabIndex={-1}
          data-testid={`rebind-${item.action}`}
          onClick={(e) => {
            e.currentTarget.blur();
            setCapturingAction(isCapturing ? null : item.action);
          }}
          className={`shrink-0 min-w-[78px] px-2.5 py-1.5 rounded border text-xs font-extrabold tracking-wide transition-colors cursor-pointer ${
            isCapturing
              ? 'bg-[#2a2210] border-[#ffd166] text-[#ffd166] animate-pulse'
              : 'bg-[#122030] border-[#3bf0e4]/40 text-[#e6fcf9] hover:border-[#3bf0e4]'
          }`}
        >
          {isCapturing ? 'Nhấn phím...' : keyLabel}
        </button>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 16, 0.72)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="graphics-modal-title"
        data-testid="graphics-settings-modal"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-white/15 bg-[#0f1724] p-5 md:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/10">
          <div>
            <h2
              id="graphics-modal-title"
              className="font-display-serif text-xl font-bold tracking-wide text-[#f2f6fc]"
            >
              Cài Đặt Game
            </h2>
            <p className="text-xs text-[#8ea6be] mt-0.5">
              Tùy chỉnh đồ họa 3D và phím điều khiển theo thói quen
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="px-2.5 py-1 rounded text-xs font-semibold text-[#9bb1c7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>

        {/* Settings Tab Switcher */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="settings-tab-graphics"
            onClick={(e) => {
              e.currentTarget.blur();
              setCapturingAction(null);
              setActiveTab('graphics');
            }}
            className={`py-2 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'graphics'
                ? 'bg-[#132836] border-[#3bf0e4] text-[#f2f8fc]'
                : 'bg-[#0a1019] border-white/10 text-[#9db3c9] hover:border-white/25'
            }`}
          >
            Đồ Họa 3D
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="settings-tab-controls"
            onClick={(e) => {
              e.currentTarget.blur();
              setActiveTab('controls');
            }}
            className={`py-2 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'controls'
                ? 'bg-[#132836] border-[#3bf0e4] text-[#f2f8fc]'
                : 'bg-[#0a1019] border-white/10 text-[#9db3c9] hover:border-white/25'
            }`}
          >
            Điều Khiển & Phím Tắt
          </button>
        </div>

        {activeTab === 'controls' ? (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="text-[11px] text-[#9ab1c8]">
                Bấm vào ô phím rồi nhấn phím mới để đổi (tự hoán đổi nếu trùng).
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setCapturingAction(null);
                    onChangeKeyBindings({ ...WASD_PRESET_BINDINGS });
                  }}
                  className="px-2.5 py-1 rounded border border-white/15 bg-[#0a1019] hover:border-[#ffd166]/60 text-[11px] font-semibold text-[#ffd166] transition-colors cursor-pointer"
                >
                  Mẫu WASD (1/2)
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="reset-keybindings"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setCapturingAction(null);
                    onChangeKeyBindings({ ...DEFAULT_KEY_BINDINGS });
                  }}
                  className="px-2.5 py-1 rounded border border-white/15 bg-[#0a1019] hover:border-[#3bf0e4]/60 text-[11px] font-semibold text-[#9dece5] transition-colors cursor-pointer"
                >
                  Mặc Định (D/F)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6ee7b7]">
                Phép Bổ Trợ
              </div>
              {summonerActions.map(renderKeyRow)}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8ba4bd]">
                Kỹ Năng & Tương Tác
              </div>
              {combatActions.map(renderKeyRow)}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8ba4bd]">
                Di Chuyển
              </div>
              {moveActions.map(renderKeyRow)}
            </div>
          </div>
        ) : (
        <div className="mt-4 space-y-5">
          {/* Quality Presets */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8ba4bd] mb-2">
              Mức Đồ Họa Nhanh
            </div>
            <div className="grid grid-cols-3 gap-2">
              {PRESET_OPTIONS.map((opt) => {
                const isMatched =
                  settings.preset === opt.id &&
                  settings.renderDistanceMeters === GRAPHICS_PRESETS[opt.id].renderDistanceMeters &&
                  settings.shadows === GRAPHICS_PRESETS[opt.id].shadows &&
                  Math.abs(settings.resolutionScale - GRAPHICS_PRESETS[opt.id].resolutionScale) < 0.02 &&
                  settings.brazierLights === GRAPHICS_PRESETS[opt.id].brazierLights;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    tabIndex={-1}
                    data-testid={`gfx-preset-${opt.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      applyPreset(opt.id);
                    }}
                    className={`px-3 py-2 rounded-md border text-center transition-colors cursor-pointer ${
                      isMatched
                        ? 'bg-[#132836] border-[#3bf0e4] text-[#f2f8fc]'
                        : 'bg-[#0a1019] border-white/10 text-[#9db3c9] hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[10px] text-[#7ea1bc] tabular-nums">{opt.meta}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Render Distance (Minimum 15m) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="render-distance-slider"
                className="text-[11px] font-bold uppercase tracking-wider text-[#8ba4bd]"
              >
                Tầm Nhìn Render
              </label>
              <span
                data-testid="render-distance-value"
                className="text-sm font-bold text-[#3bf0e4] tabular-nums"
              >
                {settings.renderDistanceMeters}m
              </span>
            </div>
            <input
              id="render-distance-slider"
              data-testid="render-distance-slider"
              type="range"
              min={MIN_RENDER_DISTANCE_M}
              max={MAX_RENDER_DISTANCE_M}
              step={5}
              value={settings.renderDistanceMeters}
              onChange={(e) =>
                updatePartial({ renderDistanceMeters: Number(e.target.value) })
              }
              className="w-full accent-[#3bf0e4] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[10px] text-[#7e96ae] mt-1">
              <span>Tối thiểu {MIN_RENDER_DISTANCE_M}m</span>
              <div className="flex items-center gap-1">
                {DISTANCE_QUICK_STEPS.map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      updatePartial({ renderDistanceMeters: dist });
                    }}
                    className={`px-1.5 py-0.5 rounded tabular-nums transition-colors cursor-pointer ${
                      settings.renderDistanceMeters === dist
                        ? 'bg-[#3bf0e4] text-[#07111a] font-bold'
                        : 'bg-[#0a1019] text-[#9eb4ca] hover:bg-white/10'
                    }`}
                  >
                    {dist}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Shadows */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8ba4bd] mb-2">
              Đổ Bóng Mặt Trời
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SHADOW_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    updatePartial({ shadows: opt.id });
                  }}
                  className={`py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                    settings.shadows === opt.id
                      ? 'bg-[#1a2938] border-[#ffd166] text-[#ffd166]'
                      : 'bg-[#0a1019] border-white/10 text-[#9db3c9] hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Resolution Scale */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8ba4bd] mb-2">
              Độ Nét Phân Giải
            </div>
            <div className="grid grid-cols-3 gap-2">
              {RESOLUTION_OPTIONS.map((opt) => {
                const active = Math.abs(settings.resolutionScale - opt.value) < 0.02;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      updatePartial({ resolutionScale: opt.value });
                    }}
                    className={`py-1.5 rounded-md border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#132836] border-[#3bf0e4] text-[#3bf0e4]'
                        : 'bg-[#0a1019] border-white/10 text-[#9db3c9] hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brazier Lights */}
          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-xs font-semibold text-[#e2ecf6]">
                Ánh Sáng Đuốc & Phản Chiếu
              </div>
              <div className="text-[11px] text-[#7f97af]">
                Tắt để giảm tải GPU trên máy yếu
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                updatePartial({ brazierLights: !settings.brazierLights });
              }}
              className={`px-3.5 py-1.5 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
                settings.brazierLights
                  ? 'bg-[#132836] border-[#3bf0e4] text-[#3bf0e4]'
                  : 'bg-[#0a1019] border-white/15 text-[#9db3c9]'
              }`}
            >
              {settings.brazierLights ? 'Đang Bật' : 'Đang Tắt'}
            </button>
          </div>

          {/* Unlock Camera Y-Axis */}
          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#e2ecf6]">
                  Mở Khóa Trục Y Camera
                </div>
                <div className="text-[11px] text-[#7f97af]">
                  Kéo chuột giữa, Alt+Chuột trái hoặc phím [ ] để xoay trục Y camera
                </div>
              </div>
              <button
                type="button"
                tabIndex={-1}
                data-testid="toggle-unlock-y-axis"
                onClick={(e) => {
                  e.currentTarget.blur();
                  updatePartial({ unlockYAxis: !settings.unlockYAxis });
                }}
                className={`shrink-0 px-3.5 py-1.5 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
                  settings.unlockYAxis
                    ? 'bg-[#2a2210] border-[#ffd166] text-[#ffd166]'
                    : 'bg-[#0a1019] border-white/15 text-[#9db3c9]'
                }`}
              >
                {settings.unlockYAxis ? 'Đang Mở' : 'Đang Khóa'}
              </button>
            </div>

            {settings.unlockYAxis && (
              <div className="space-y-3">
                {/* Camera Y-axis Rotation (Yaw) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="camera-y-yaw-slider"
                      className="text-[11px] font-bold uppercase tracking-wider text-[#8ba4bd]"
                    >
                      Xoay Trục Y Camera
                    </label>
                    <span
                      data-testid="camera-y-yaw-value"
                      className="text-sm font-bold text-[#ffd166] tabular-nums"
                    >
                      {settings.cameraYYawDeg > 0
                        ? `+${settings.cameraYYawDeg}°`
                        : `${settings.cameraYYawDeg}°`}
                    </span>
                  </div>
                  <input
                    id="camera-y-yaw-slider"
                    data-testid="camera-y-yaw-slider"
                    type="range"
                    min={MIN_CAMERA_Y_YAW_DEG}
                    max={MAX_CAMERA_Y_YAW_DEG}
                    step={5}
                    value={settings.cameraYYawDeg}
                    onChange={(e) =>
                      updatePartial({ cameraYYawDeg: Number(e.target.value) })
                    }
                    className="w-full accent-[#ffd166] cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] text-[#7e96ae] mt-1">
                    <span>Phím [ / ] hoặc Alt+Cuộn</span>
                    <div className="flex items-center gap-1">
                      {Y_YAW_QUICK_STEPS.map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            updatePartial({ cameraYYawDeg: deg });
                          }}
                          className={`px-1.5 py-0.5 rounded tabular-nums transition-colors cursor-pointer ${
                            settings.cameraYYawDeg === deg
                              ? 'bg-[#ffd166] text-[#07111a] font-bold'
                              : 'bg-[#0a1019] text-[#9eb4ca] hover:bg-white/10'
                          }`}
                        >
                          {deg > 0 ? `+${deg}°` : `${deg}°`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Camera Y Elevation (Pitch) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="camera-y-angle-slider"
                      className="text-[11px] font-bold uppercase tracking-wider text-[#8ba4bd]"
                    >
                      Độ Cao / Góc Nâng Camera
                    </label>
                    <span
                      data-testid="camera-y-angle-value"
                      className="text-sm font-bold text-[#3bf0e4] tabular-nums"
                    >
                      {settings.cameraYOffsetDeg > 0
                        ? `+${settings.cameraYOffsetDeg}°`
                        : `${settings.cameraYOffsetDeg}°`}
                    </span>
                  </div>
                  <input
                    id="camera-y-angle-slider"
                    data-testid="camera-y-angle-slider"
                    type="range"
                    min={MIN_CAMERA_Y_ANGLE_DEG}
                    max={MAX_CAMERA_Y_ANGLE_DEG}
                    step={1}
                    value={settings.cameraYOffsetDeg}
                    onChange={(e) =>
                      updatePartial({ cameraYOffsetDeg: Number(e.target.value) })
                    }
                    className="w-full accent-[#3bf0e4] cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] text-[#7e96ae] mt-1">
                    <span>Shift + Cuộn</span>
                    <div className="flex items-center gap-1">
                      {Y_ANGLE_QUICK_STEPS.map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            updatePartial({ cameraYOffsetDeg: deg });
                          }}
                          className={`px-1.5 py-0.5 rounded tabular-nums transition-colors cursor-pointer ${
                            settings.cameraYOffsetDeg === deg
                              ? 'bg-[#3bf0e4] text-[#07111a] font-bold'
                              : 'bg-[#0a1019] text-[#9eb4ca] hover:bg-white/10'
                          }`}
                        >
                          {deg > 0 ? `+${deg}°` : `${deg}°`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        )}

        <div className="mt-6 pt-3 border-t border-white/10 flex justify-end">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="px-5 py-2 rounded-md bg-[#3bf0e4] hover:bg-[#6ff7ee] text-[#081218] text-xs font-bold transition-colors cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}

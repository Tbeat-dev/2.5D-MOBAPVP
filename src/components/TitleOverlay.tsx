import type { GameMode, HeroId, ZoroSkinId } from '../game/types';
import { formatKeyCodeLabel, type KeyBindings } from '../game/keybindings';
import { getRpgSkillCost } from '../game/rules';
import { getHeroSpec, PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import { ZORO_SKINS, ZORO_SKIN_LIST } from '../catalog/zoroCatalog';
import { HeroPortrait } from './HeroPortrait';

interface TitleOverlayProps {
  selectedHero: HeroId;
  selectedSkin: ZoroSkinId;
  selectedMode: GameMode;
  selectedBotHero: HeroId;
  keyBindings: KeyBindings;
  onSelectHero: (heroId: HeroId, zoroSkin?: ZoroSkinId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectBotHero: (botHero: HeroId) => void;
  onStart: () => void;
}

export function TitleOverlay({
  selectedHero,
  selectedSkin,
  selectedMode,
  selectedBotHero,
  keyBindings,
  onSelectHero,
  onSelectMode,
  onSelectBotHero,
  onStart,
}: TitleOverlayProps) {
  const activeSpec = getHeroSpec(selectedHero);
  const botSpec = getHeroSpec(selectedBotHero);

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between p-4 pb-16 sm:p-6 md:p-10 pointer-events-none overflow-y-auto">
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 26% 36%, rgba(8, 12, 20, 0.84) 0%, rgba(8, 12, 20, 0.52) 52%, rgba(8, 12, 20, 0.22) 100%)',
        }}
      />

      <div className="relative z-10 max-w-4xl mt-2 md:mt-4 pointer-events-auto">
        {/* Bespoke SVG Title Crest & Lockup */}
        <div className="mb-3">
          <svg
            viewBox="0 0 420 116"
            className="w-full max-w-[390px] h-auto overflow-visible"
            role="img"
            aria-label="Sylvan Sanctum — Thánh Địa Rừng Cổ"
          >
            <g transform="translate(36, 52)">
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
            </g>

            <text
              x="82"
              y="50"
              fill="#f3f7fc"
              stroke="#090e16"
              strokeWidth="4"
              paintOrder="stroke fill"
              style={{
                fontFamily: "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif",
                fontSize: '34px',
                fontWeight: 700,
                letterSpacing: '0.06em',
              }}
            >
              SYLVAN SANCTUM
            </text>
            <line x1="84" y1="64" x2="365" y2="64" stroke="#3bf0e4" strokeOpacity="0.45" strokeWidth="1.5" />
            <text
              x="84"
              y="86"
              fill="#a9c2d6"
              style={{
                fontFamily: "'Segoe UI', system-ui, sans-serif",
                fontSize: '14px',
                fontWeight: 600,
                letterSpacing: '0.12em',
              }}
            >
              THÁNH ĐỊA RỪNG CỔ · 3D HD-2D ACTION RPG
            </text>
          </svg>
        </div>

        {/* Mode Toggle: PvE Wave RPG vs PvP 1v1 Solo vs Bot */}
        <div className="mb-4 max-w-3xl">
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#88a4bd] mb-1.5">
            Chế Độ Chơi
          </div>
          <div className="grid grid-cols-2 gap-2.5 max-w-xl">
            <button
              type="button"
              data-mode="pve"
              onClick={() => onSelectMode('pve')}
              className={`px-3.5 py-2.5 rounded-md border text-left transition-all cursor-pointer ${
                selectedMode === 'pve'
                  ? 'bg-[#132535]/95 border-[#3bf0e4] shadow-[0_0_14px_rgba(59,240,228,0.22)]'
                  : 'bg-[#0e1724]/85 border-white/12 hover:border-white/30'
              }`}
            >
              <div className="text-xs font-bold text-[#f1f6fb]">Chinh Chiến PvE</div>
              <div className="text-[10px] text-[#94adc4]">Vượt 3 đợt quái vật bảo vệ đền cổ</div>
            </button>
            <button
              type="button"
              data-mode="pvp"
              onClick={() => onSelectMode('pvp')}
              className={`px-3.5 py-2.5 rounded-md border text-left transition-all cursor-pointer ${
                selectedMode === 'pvp'
                  ? 'bg-[#2a1420]/95 border-[#ff4769] shadow-[0_0_16px_rgba(255,71,105,0.28)]'
                  : 'bg-[#0e1724]/85 border-white/12 hover:border-white/30'
              }`}
            >
              <div className="text-xs font-bold text-[#f1f6fb]">Đấu Trường PvP 1v1</div>
              <div className="text-[10px] text-[#fda4af]">Solo đối kháng trực tiếp vs Bot</div>
            </button>
          </div>
        </div>

        {/* Playable Characters Grid */}
        <div className="mb-3.5">
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#88a4bd] mb-2">
            Chọn Chiến Binh Của Bạn ({PLAYABLE_HERO_ORDER.length} Nhân Vật Huyền Thoại)
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-5 gap-2 max-w-4xl">
            {PLAYABLE_HERO_ORDER.map((id) => {
              const spec = getHeroSpec(id);
              const isSelected = id === selectedHero;
              return (
                <button
                  key={id}
                  type="button"
                  data-hero-id={id}
                  onClick={() => onSelectHero(id)}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-md border text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#132535]/95 border-[#3bf0e4] shadow-[0_0_16px_rgba(59,240,228,0.28)]'
                      : 'bg-[#0e1724]/85 border-white/12 hover:border-white/30'
                  }`}
                >
                  <HeroPortrait
                    heroId={id}
                    zoroSkin={id === 'zoro' ? selectedSkin : '593'}
                    className="w-10 h-10 rounded-md border border-white/20"
                  />
                  <div className="text-xs font-bold text-[#f1f6fb] leading-tight">{spec.name}</div>
                  <div className="text-[10px] text-[#94adc4] leading-tight">
                    {spec.roleLabel.split(' · ')[0]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bot Opponent Selector when PvP Mode is selected */}
        {selectedMode === 'pvp' && (
          <div className="mb-3.5 max-w-4xl">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#fda4af] mb-1.5">
              Chọn Đối Thủ Bot (PvP 1v1)
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-5 gap-2">
              {PLAYABLE_HERO_ORDER.map((id) => {
                const spec = getHeroSpec(id);
                const isBotSelected = id === selectedBotHero;
                return (
                  <button
                    key={id}
                    type="button"
                    data-bot-hero-id={id}
                    onClick={() => onSelectBotHero(id)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-left transition-all cursor-pointer ${
                      isBotSelected
                        ? 'bg-[#2a1420]/95 border-[#ff4769] shadow-[0_0_14px_rgba(255,71,105,0.26)]'
                        : 'bg-[#0e1724]/80 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <HeroPortrait
                      heroId={id}
                      zoroSkin={id === 'zoro' ? '10642' : '593'}
                      className="w-7 h-7 rounded border border-white/20 shrink-0"
                    />
                    <span className="text-[11px] font-bold text-[#f1f6fb] truncate">{spec.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Hero Kit & Zoro Skin Picker */}
        <div
          className="max-w-3xl rounded-md border border-[#3bf0e4]/25 p-3.5 mb-5"
          style={{ backgroundColor: 'rgba(11, 18, 28, 0.88)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <span className="text-base font-bold text-[#f8fafc]">{activeSpec.name}</span>
              <span className="mx-2 text-[#3bf0e4]/50">·</span>
              <span className="text-xs font-medium text-[#9cc2dc]">{activeSpec.title}</span>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white/10 text-[#ffd166]">
              {activeSpec.roleLabel}
            </span>
          </div>

          <div className="text-xs text-[#c5d6e6] mb-2.5">
            <span className="font-semibold text-[#3bf0e4]">Nội tại · {activeSpec.passiveName}: </span>
            {activeSpec.passiveSummary}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            {(['q', 'e', 'r'] as const).map((slot) => {
              const sk = activeSpec.skills[slot];
              const rpgCost = getRpgSkillCost(selectedHero, slot);
              const iconUrl =
                selectedHero === 'zoro'
                  ? slot === 'q'
                    ? ZORO_SKINS[selectedSkin].iconQUrl
                    : slot === 'e'
                      ? ZORO_SKINS[selectedSkin].iconEUrl
                      : sk.iconUrl
                  : sk.iconUrl ?? activeSpec.avatarUrl;
              return (
                <div
                  key={slot}
                  className="rounded border border-white/10 bg-[#080e17]/80 p-2 flex flex-col gap-1"
                >
                  <div className="flex items-center gap-1.5 font-bold text-[#f0f6fc]">
                    {iconUrl && <img src={iconUrl} alt="" className="w-7 h-7 rounded object-cover shrink-0" />}
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] text-[#081218]"
                      style={{ backgroundColor: sk.color }}
                    >
                      {sk.key}
                    </span>
                    <span className="truncate">{sk.shortName}</span>
                    <span className="ml-auto text-[10px] text-[#7dd3fc] tabular-nums">{rpgCost} MP</span>
                  </div>
                  <p className="text-[#9cb3c9] leading-snug line-clamp-3">{sk.description}</p>
                </div>
              );
            })}
          </div>

          {selectedHero === 'zoro' && (
            <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-[#9fb7cd]">Ngoại hình Zoro:</span>
              {ZORO_SKIN_LIST.map((skin) => (
                <button
                  key={skin.id}
                  type="button"
                  onClick={() => onSelectHero('zoro', skin.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                    selectedSkin === skin.id
                      ? 'bg-[#173026] border-[#4ade80] text-[#dcfce7]'
                      : 'bg-[#0b121c] border-white/10 text-[#9ab1c6] hover:border-white/25'
                  }`}
                >
                  {skin.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className={`px-7 py-3 text-sm md:text-base font-semibold active:scale-[0.98] rounded-md transition-[transform,background-color] duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              selectedMode === 'pvp'
                ? 'text-white bg-[#ff4769] hover:bg-[#ff6582] shadow-[0_8px_28px_rgba(255,71,105,0.32)]'
                : 'text-[#081218] bg-[#3bf0e4] hover:bg-[#6ff7ee] shadow-[0_8px_28px_rgba(59,240,228,0.28)]'
            }`}
          >
            {selectedMode === 'pvp'
              ? `Vào Đấu PvP 1v1 (${activeSpec.name} vs Bot ${botSpec.name})`
              : `Bắt Đầu Chơi (${activeSpec.name})`}
          </button>
        </div>
      </div>

      <div className="relative z-10 mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs md:text-sm text-[#9cb2c9] tracking-wide">
        <span>
          {formatKeyCodeLabel(keyBindings.moveUp)}/
          {formatKeyCodeLabel(keyBindings.moveDown)}/
          {formatKeyCodeLabel(keyBindings.moveLeft)}/
          {formatKeyCodeLabel(keyBindings.moveRight)} Di chuyển
        </span>
        <span className="text-[#3bf0e4]/60" aria-hidden="true">·</span>
        <span>Chuột trái / {formatKeyCodeLabel(keyBindings.basicAttack)} Đánh thường</span>
        <span className="text-[#3bf0e4]/60" aria-hidden="true">·</span>
        <span>
          {formatKeyCodeLabel(keyBindings.skillQ)} / {formatKeyCodeLabel(keyBindings.skillE)} /{' '}
          {formatKeyCodeLabel(keyBindings.skillR)} Kỹ năng
        </span>
        <span className="text-[#3bf0e4]/60" aria-hidden="true">·</span>
        <span className="text-[#86efac] font-semibold">
          {formatKeyCodeLabel(keyBindings.spellHeal)} Hồi phục
        </span>
        <span className="text-[#3bf0e4]/60" aria-hidden="true">·</span>
        <span className="text-[#fde047] font-semibold">
          {formatKeyCodeLabel(keyBindings.spellFlash)} Tốc biến
        </span>
        <span className="text-[#3bf0e4]/60" aria-hidden="true">·</span>
        <span>{formatKeyCodeLabel(keyBindings.openChest)} Mở rương</span>
        <span className="text-[#3bf0e4]/60" aria-hidden="true">·</span>
        <span>Esc Tạm dừng</span>
      </div>
    </div>
  );
}

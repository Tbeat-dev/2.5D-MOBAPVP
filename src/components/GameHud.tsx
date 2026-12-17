import type { RefObject } from 'react';
import { formatKeyCodeLabel, type KeyBindings } from '../game/keybindings';
import { getRpgEffectiveSkillCost } from '../game/rules';
import type { HUDState } from '../game/types';
import { getHeroSpec } from '../catalog/tanks/registry';
import { ZORO_SKINS } from '../catalog/zoroCatalog';
import { HeroPortrait } from './HeroPortrait';

interface GameHudProps {
  hud: HUDState;
  keyBindings: KeyBindings;
  hpFillRef: RefObject<HTMLDivElement | null>;
  hpGhostRef: RefObject<HTMLDivElement | null>;
  manaFillRef: RefObject<HTMLDivElement | null>;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export function GameHud({
  hud,
  keyBindings,
  hpFillRef,
  hpGhostRef,
  manaFillRef,
  onToggleMute,
  onTogglePause,
  onRestart,
}: GameHudProps) {
  const lowHp = hud.hp > 0 && hud.hp <= Math.round(hud.maxHp * 0.28);
  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = hud.elapsedSeconds % 60;
  const timeLabel = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  const spec = getHeroSpec(hud.heroId);
  const zoroSkin = hud.heroId === 'zoro' ? ZORO_SKINS[hud.zoroSkin] : null;
  const shieldRatio = hud.maxHp > 0 ? Math.min(1, hud.shield / hud.maxHp) : 0;

  const botSpec = hud.bot ? getHeroSpec(hud.bot.heroId) : null;
  const copiedKakashiSkill =
    hud.heroId === 'kakashi' && hud.kakashiBorrowedHeroId
      ? getHeroSpec(hud.kakashiBorrowedHeroId).skills.e
      : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4 md:p-5">
      {lowHp && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 110px rgba(255, 59, 92, 0.42)',
          }}
        />
      )}

      {/* Top Perimeter Clusters */}
      <div className="relative z-10 flex items-start justify-between gap-2 sm:gap-4 max-w-full">
        {/* Top-Left: Hero, Vitality (+Shield), Stamina, Mana & Sword Power */}
        <div
          className="flex flex-col gap-1.5 sm:gap-2 px-2.5 py-2 sm:px-3.5 sm:py-3 rounded-md border border-[#3bf0e4]/25 min-w-0"
          style={{
            backgroundColor: 'rgba(13, 20, 30, 0.86)',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.42)',
          }}
        >
          <div className="flex items-center gap-2 pb-1 border-b border-white/10">
            <HeroPortrait
              heroId={hud.heroId}
              zoroSkin={hud.zoroSkin}
              className="w-6 h-6 sm:w-7 sm:h-7 rounded border border-[#3bf0e4]/40 shrink-0"
            />
            <div className="leading-tight min-w-0">
              <div className="text-[11px] sm:text-xs font-bold text-[#f1f6fb] truncate">{spec.name}</div>
              <div className="text-[9px] sm:text-[10px] text-[#8fa7be] truncate">{spec.roleLabel}</div>
            </div>
            {hud.shield > 0 && (
              <span className="ml-auto px-1.5 py-0.5 rounded bg-slate-200/15 border border-slate-200/35 text-[10px] font-bold text-slate-100 tabular-nums shrink-0">
                +{hud.shield} Khiên
              </span>
            )}
          </div>

          {/* HP Bar */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true">
              <path
                d="M12 21s-7.5-4.7-9.2-9C1.5 8.7 3.6 5 7.2 5c2 0 3.7 1.1 4.8 2.8C13.1 6.1 14.8 5 16.8 5 20.4 5 22.5 8.7 21.2 12c-1.7 4.3-9.2 9-9.2 9z"
                fill="#ff4769"
                stroke="#090d14"
                strokeWidth="2"
              />
            </svg>
            <div className="w-32 sm:w-44 md:w-52">
              <div className="flex items-baseline justify-between text-[10px] sm:text-[11px] font-semibold tracking-wider text-[#dbe6f2] mb-0.5">
                <span>MÁU (HP)</span>
                <span className="tabular-nums text-[11px] sm:text-xs" data-testid="hud-hp">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="relative h-2 sm:h-2.5 bg-[#090e16] rounded-xs overflow-hidden border border-white/10">
                <div
                  ref={hpGhostRef}
                  className="absolute inset-0 bg-[#ffb3c1]/65 origin-left"
                  style={{ transform: `scaleX(${hud.hp / hud.maxHp})` }}
                />
                <div
                  ref={hpFillRef}
                  className="absolute inset-0 bg-[#ff4769] origin-left"
                  style={{ transform: `scaleX(${hud.hp / hud.maxHp})` }}
                />
                {shieldRatio > 0 && (
                  <div
                    className="absolute inset-y-0 right-0 bg-slate-100/85"
                    style={{ width: `${Math.round(shieldRatio * 100)}%` }}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Mana Bar */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true">
              <polygon
                points="12,2 20,12 12,22 4,12"
                fill="#3bf0e4"
                stroke="#090d14"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            <div className="w-32 sm:w-44 md:w-52">
              <div className="flex items-baseline justify-between text-[9px] sm:text-[10px] font-semibold tracking-wider text-[#b7c8da] mb-0.5">
                <span>NĂNG LƯỢNG (MP)</span>
                <span className="tabular-nums" data-testid="hud-mana">
                  {hud.mana}/{hud.maxMana}
                </span>
              </div>
              <div className="relative h-1.5 bg-[#090e16] rounded-xs overflow-hidden border border-white/10">
                <div
                  ref={manaFillRef}
                  className="absolute inset-0 bg-[#3bf0e4] origin-left"
                  style={{ transform: `scaleX(${hud.mana / hud.maxMana})` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 mt-0.5 border-t border-white/10 text-[10px] sm:text-[11px] font-medium text-[#b9cadb]">
            <span className="flex items-center gap-1">
              Cổ Khí Lv.<span className="tabular-nums text-[#ffd166] font-bold">{hud.swordLevel}</span>
            </span>
            <span className="tabular-nums text-[#a6fff8]">
              Rương {hud.chestsOpened}/{hud.totalChests}
            </span>
          </div>
        </div>

        {/* Top-Right: PvP Bot Card OR PvE Wave Status + Utility Buttons */}
        <div className="flex flex-col-reverse sm:flex-row items-end sm:items-start gap-1.5 sm:gap-2.5 shrink-0">
          {hud.mode === 'pvp' && hud.bot && botSpec ? (
            <div
              className="flex flex-col gap-1.5 px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-md border border-[#ff4769]/35 min-w-[162px] sm:min-w-[215px]"
              style={{
                backgroundColor: 'rgba(18, 14, 24, 0.88)',
                boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
              }}
            >
              <div className="flex items-center gap-2 pb-1 border-b border-white/10">
                <HeroPortrait
                  heroId={hud.bot.heroId}
                  zoroSkin={hud.bot.zoroSkin}
                  className="w-7 h-7 rounded border border-[#ff4769]/50 shrink-0"
                />
                <div className="leading-tight">
                  <div className="text-xs font-bold text-[#ffe4e9]">BOT · {botSpec.name}</div>
                  <div className="text-[10px] text-[#fda4af] tabular-nums">1v1 PvP · {timeLabel}</div>
                </div>
                {hud.bot.shield > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 rounded bg-slate-200/15 border border-slate-200/35 text-[10px] font-bold text-slate-100 tabular-nums">
                    +{hud.bot.shield}
                  </span>
                )}
                {hud.bot.stunned && (
                  <span className="ml-auto px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-[10px] font-bold text-amber-200">
                    CHOÁNG
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-baseline justify-between text-[10px] font-semibold tracking-wider text-[#fecdd3] mb-0.5">
                  <span>MÁU BOT</span>
                  <span className="tabular-nums text-xs" data-testid="hud-bot-hp">
                    {hud.bot.hp}/{hud.bot.maxHp}
                  </span>
                </div>
                <div className="relative h-2 bg-[#090e16] rounded-xs overflow-hidden border border-white/10">
                  <div
                    className="absolute inset-y-0 left-0 bg-[#ff4769]"
                    style={{
                      width: `${Math.round((hud.bot.hp / Math.max(1, hud.bot.maxHp)) * 100)}%`,
                    }}
                  />
                  {hud.bot.shield > 0 && (
                    <div
                      className="absolute inset-y-0 right-0 bg-slate-100/85"
                      style={{
                        width: `${Math.min(100, Math.round((hud.bot.shield / Math.max(1, hud.bot.maxHp)) * 100))}%`,
                      }}
                    />
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between text-[10px] font-semibold tracking-wider text-[#b7c8da] mb-0.5">
                  <span>NĂNG LƯỢNG</span>
                  <span className="tabular-nums">
                    {hud.bot.mana}/{hud.bot.maxMana}
                  </span>
                </div>
                <div className="relative h-1.5 bg-[#090e16] rounded-xs overflow-hidden border border-white/10">
                  <div
                    className="absolute inset-y-0 left-0 bg-[#fb7185]"
                    style={{
                      width: `${Math.round((hud.bot.mana / Math.max(1, hud.bot.maxMana)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-md border border-[#3bf0e4]/20 text-right whitespace-nowrap"
              style={{
                backgroundColor: 'rgba(13, 20, 30, 0.84)',
                boxShadow: '0 6px 20px rgba(0, 0, 0, 0.42)',
              }}
            >
              <div className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-[#8fa7be]">
                ĐỢT <span className="tabular-nums text-[#f0f6fc]">{hud.wave}/{hud.maxWaves}</span>
                <span className="mx-1.5 text-[#3bf0e4]/50">·</span>
                <span className="tabular-nums">{timeLabel}</span>
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#e6f0fa] tabular-nums" data-testid="hud-enemies">
                Còn {hud.enemiesRemaining} quái · Hạ {hud.kills}
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
              title={hud.muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border border-white/15 bg-[#0e1724]/90 hover:bg-[#192638] text-[#d5e3f0] transition-colors cursor-pointer"
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 010 7" />
                </svg>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Tạm dừng (Esc)"
              title="Tạm dừng (Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border border-white/15 bg-[#0e1724]/90 hover:bg-[#192638] text-[#d5e3f0] transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Chơi lại"
              title="Chơi lại"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-md border border-white/15 bg-[#0e1724]/90 hover:bg-[#192638] text-[#d5e3f0] transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Ephemeral Prompts + Compact Q/E/R/Space Skill Bar */}
      <div className="relative z-10 flex flex-col items-center gap-2 mb-12 sm:mb-0.5">
        {hud.bannerText && (
          <div
            className="px-4 py-1.5 rounded-md border border-[#ffd166]/40 text-xs md:text-sm font-semibold text-[#ffe8a3] tracking-wide"
            style={{ backgroundColor: 'rgba(13, 20, 30, 0.88)' }}
          >
            {hud.bannerText}
          </div>
        )}
        {hud.nearbyChestLabel && (
          <div
            className="px-4 py-1.5 rounded-md border border-[#3bf0e4]/45 text-xs md:text-sm font-semibold text-[#b8fff9]"
            style={{ backgroundColor: 'rgba(13, 20, 30, 0.9)' }}
          >
            {hud.nearbyChestLabel}
          </div>
        )}

        {/* Active State Badges */}
        {(hud.scatterShots > 0 ||
          hud.parryActive ||
          hud.reflectCharges > 0 ||
          hud.apocBurstReady ||
          hud.apocCastBurstCount > 0 ||
          hud.narutoShots > 0 ||
          hud.narutoNineTailsActive ||
          hud.kakashiBorrowedHeroId !== null ||
          hud.kakashiEmpowerActive ||
          hud.kakashiStacks > 0 ||
          hud.kakashiKamuiActive ||
          hud.doraemonFlightActive ||
          hud.doraemonPortalActive ||
          hud.luffyChanneling ||
          hud.sasukeSusanooActive ||
          hud.sasukeIndraReady ||
          hud.sasukeCounterStanceActive ||
          hud.sasukeCounterReady ||
          hud.sasukeStealthActive ||
          hud.sasukeWards > 0 ||
          hud.silenceActive ||
          hud.rootActive ||
          hud.auraActive) && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
            {hud.silenceActive && (
              <span className="px-2 py-0.5 rounded bg-fuchsia-950/90 border border-fuchsia-400/75 text-fuchsia-300">
                Câm Lặng
              </span>
            )}
            {hud.rootActive && (
              <span className="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/75 text-cyan-300">
                Định Thân
              </span>
            )}
            {hud.scatterShots > 0 && (
              <span className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/60 text-emerald-300">
                Tán Xạ ×{hud.scatterShots}
              </span>
            )}
            {hud.narutoShots > 0 && (
              <span className="px-2 py-0.5 rounded bg-orange-950/90 border border-orange-400/70 text-orange-300">
                Phân Thân ×{hud.narutoShots}
              </span>
            )}
            {hud.narutoNineTailsActive && (
              <span className="px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400/75 text-amber-300">
                Cửu Vĩ Cuồng Nộ
              </span>
            )}
            {copiedKakashiSkill && (
              <span className="px-2 py-0.5 rounded bg-red-950/90 border border-red-400/70 text-red-300">
                Đã sao chép: {copiedKakashiSkill.shortName} ({formatKeyCodeLabel(keyBindings.skillQ)} · 0 MP)
              </span>
            )}
            {hud.kakashiEmpowerActive && (
              <span className="px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400/70 text-sky-300">
                Lôi Độn Thuật
              </span>
            )}
            {hud.kakashiKamuiActive && (
              <span className="px-2 py-0.5 rounded bg-indigo-950/90 border border-indigo-400/70 text-indigo-300">
                Kamui ({formatKeyCodeLabel(keyBindings.skillE)} để hủy)
              </span>
            )}
            {hud.kakashiStacks > 0 && (
              <span className="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/70 text-cyan-300">
                Ấn Ký Thần Uy ×{hud.kakashiStacks} (+{hud.kakashiStacks * 5}%)
              </span>
            )}
            {hud.parryActive && (
              <span className="px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400/70 text-amber-300">
                Đỡ Đòn Tam Đao
              </span>
            )}
            {hud.reflectCharges > 0 && (
              <span className="px-2 py-0.5 rounded bg-yellow-950/90 border border-yellow-400/70 text-yellow-300">
                Phản Kiếm ×{hud.reflectCharges} ({formatKeyCodeLabel(keyBindings.skillR)} / Chuột Phải)
              </span>
            )}
            {(hud.apocBurstReady || hud.apocCastBurstCount > 0) && (
              <span className="px-2 py-0.5 rounded bg-orange-950/90 border border-orange-400/70 text-orange-300">
                Liên Xạ 3 Viên
              </span>
            )}
            {hud.doraemonFlightActive && (
              <span className="px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400/70 text-sky-300">
                Chong Chóng Tre
              </span>
            )}
            {hud.doraemonPortalActive && (
              <span className="px-2 py-0.5 rounded bg-fuchsia-950/90 border border-fuchsia-400/70 text-fuchsia-300">
                Không Gian Thần Kỳ
              </span>
            )}
            {hud.luffyChanneling && (
              <span className="px-2 py-0.5 rounded bg-red-950/90 border border-red-400/75 text-red-200">
                Cao Su Liên Hoàn Đấm
              </span>
            )}
            {hud.sasukeSusanooActive && (
              <span className="px-2 py-0.5 rounded bg-purple-950/90 border border-purple-400/75 text-purple-200">
                Susanoo Huyết Nhãn
              </span>
            )}
            {hud.sasukeIndraReady && (
              <span className="px-2 py-0.5 rounded bg-indigo-950/90 border border-indigo-400/75 text-indigo-200">
                Mũi Tên Indra ({formatKeyCodeLabel(keyBindings.skillE)} · 0 MP)
              </span>
            )}
            {hud.sasukeCounterStanceActive && (
              <span className="px-2 py-0.5 rounded bg-slate-900/90 border border-indigo-400/75 text-indigo-200">
                Thuấn Thân (Miễn đòn)
              </span>
            )}
            {hud.sasukeCounterReady && (
              <span className="px-2 py-0.5 rounded bg-violet-950/90 border border-violet-400/75 text-violet-200">
                Dịch Chuyển Phản Công ({formatKeyCodeLabel(keyBindings.skillR)} · 0 MP)
              </span>
            )}
            {hud.sasukeStealthActive && (
              <span className="px-2 py-0.5 rounded bg-purple-950/90 border border-fuchsia-400/70 text-fuchsia-200">
                Ẩn Thân Phục Kích
              </span>
            )}
            {hud.sasukeWards > 0 && (
              <span className="px-2 py-0.5 rounded bg-rose-950/90 border border-rose-400/70 text-rose-200">
                Sharingan Lưu Ảnh ×{hud.sasukeWards}
              </span>
            )}
            {hud.auraActive &&
              !hud.narutoNineTailsActive &&
              !hud.kakashiEmpowerActive &&
              hud.kakashiBorrowedHeroId === null &&
              !hud.doraemonFlightActive &&
              !hud.doraemonPortalActive &&
              !hud.luffyChanneling &&
              !hud.sasukeSusanooActive &&
              !hud.sasukeCounterStanceActive && (
              <span className="px-2 py-0.5 rounded bg-teal-950/90 border border-teal-400/70 text-teal-200">
                Hào Quang Kích Hoạt
              </span>
            )}
          </div>
        )}

        {/* Skill Bar + 2 Summoner Spell Slots */}
        <div
          className="flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 sm:px-3 sm:py-2 rounded-md border border-[#3bf0e4]/25"
          style={{
            backgroundColor: 'rgba(11, 18, 28, 0.88)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.48)',
          }}
        >
          {(['q', 'e', 'r'] as const).map((slot) => {
            const sk = spec.skills[slot];
            const borrowedE =
              hud.heroId === 'kakashi' && slot === 'q' && hud.kakashiBorrowedHeroId
                ? getHeroSpec(hud.kakashiBorrowedHeroId).skills.e
                : null;
            const isKamuiRecast = hud.heroId === 'kakashi' && slot === 'e' && hud.kakashiKamuiActive;
            const displayShortName = borrowedE ? borrowedE.shortName : isKamuiRecast ? 'Hủy Kamui' : sk.shortName;
            const cost = getRpgEffectiveSkillCost(
              {
                heroId: hud.heroId,
                sasukeIndraReadyTimer: hud.sasukeIndraReady ? 1 : 0,
                sasukeCounterMarkTimer: hud.sasukeCounterReady ? 1 : 0,
                kakashiBorrowedHeroId: hud.kakashiBorrowedHeroId,
                kakashiKamuiActive: hud.kakashiKamuiActive,
              },
              slot
            );
            const cd = slot === 'q' ? hud.qCd : slot === 'e' ? hud.eCd : hud.rCd;
            const charges = slot === 'q' ? hud.qCharges : slot === 'e' ? hud.eCharges : hud.rCharges;
            const maxCharges =
              slot === 'q' ? hud.qMaxCharges : slot === 'e' ? hud.eMaxCharges : hud.rMaxCharges;
            const rechargeTimer =
              slot === 'q'
                ? hud.qRechargeTimer
                : slot === 'e'
                  ? hud.eRechargeTimer
                  : hud.rRechargeTimer;
            const iconUrl = borrowedE
              ? borrowedE.iconUrl ?? spec.avatarUrl
              : hud.heroId === 'zoro' && zoroSkin
                ? slot === 'q'
                  ? zoroSkin.iconQUrl
                  : slot === 'e'
                    ? zoroSkin.iconEUrl
                    : sk.iconUrl
                : sk.iconUrl ?? spec.avatarUrl;
            const onCd =
              !borrowedE && !isKamuiRecast && (cd > 0 || (maxCharges > 1 && charges <= 0));
            const needsCopyTarget =
              hud.heroId === 'kakashi' && slot === 'q' && !borrowedE && !onCd && !hud.kakashiCopyReady;
            const noMana = hud.mana < cost && !(hud.heroId === 'zoro' && slot === 'r' && hud.reflectCharges > 0);
            const boundCode =
              slot === 'q'
                ? keyBindings.skillQ
                : slot === 'e'
                  ? keyBindings.skillE
                  : keyBindings.skillR;
            const keyLabel = formatKeyCodeLabel(boundCode);

            return (
              <div
                key={slot}
                className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded border flex flex-col items-center justify-center overflow-hidden ${
                  needsCopyTarget
                    ? 'border-amber-400/25 bg-[#09101a]/90 opacity-75'
                    : onCd || noMana
                      ? 'border-white/15 bg-[#09101a]/90 opacity-85'
                      : 'border-[#3bf0e4]/50 bg-[#122032]/90'
                }`}
              >
                {iconUrl ? (
                  <img
                    src={iconUrl}
                    alt={displayShortName}
                    className={`absolute inset-0 w-full h-full object-cover ${
                      onCd ? 'opacity-25' : needsCopyTarget ? 'opacity-25 grayscale' : 'opacity-55'
                    }`}
                  />
                ) : null}
                <div
                  className={`relative z-10 flex flex-col items-center text-center px-0.5 sm:px-1 ${
                    onCd ? 'opacity-0' : ''
                  }`}
                >
                  <span className="text-[10px] sm:text-[11px] font-extrabold text-[#f8fafc] drop-shadow">
                    {keyLabel}
                  </span>
                  <span className="text-[8px] sm:text-[9px] font-semibold text-[#dbeafe] leading-tight truncate max-w-[44px] sm:max-w-[50px]">
                    {displayShortName}
                  </span>
                  <span
                    className={`text-[8px] sm:text-[9px] tabular-nums ${
                      needsCopyTarget ? 'font-bold text-amber-300' : 'text-[#7dd3fc]'
                    }`}
                  >
                    {needsCopyTarget ? 'Cần MT' : `${cost}MP`}
                  </span>
                </div>

                {maxCharges > 1 && (
                  <span className="absolute top-0.5 right-1 z-20 text-[10px] font-extrabold text-[#ffd166] tabular-nums">
                    {charges}
                  </span>
                )}

                {onCd && (
                  <div className="absolute inset-0 z-20 bg-[#060b12]/80 flex flex-col items-center justify-center tabular-nums">
                    <span className="text-[9px] font-bold text-[#94a3b8] leading-none mb-0.5">
                      {keyLabel}
                    </span>
                    <span className="text-xs font-extrabold text-white leading-none">
                      {(cd > 0 ? cd : rechargeTimer).toFixed(1)}s
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          <div className="w-px h-9 sm:h-10 bg-white/15 mx-0.5" aria-hidden="true" />

          {/* Summoner Spell 1: Hồi Phục (D, CD 60s) */}
          <div
            data-testid="summoner-heal-slot"
            className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded border flex flex-col items-center justify-center overflow-hidden ${
              hud.healCd > 0
                ? 'border-white/15 bg-[#09101a]/90 opacity-85'
                : 'border-emerald-400/60 bg-[#0d241c]/90'
            }`}
          >
            <div className={`flex flex-col items-center justify-center ${hud.healCd > 0 ? 'opacity-0' : ''}`}>
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 mb-0.5 shrink-0" aria-hidden="true">
                <path
                  d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"
                  fill="#4ade80"
                  stroke="#062816"
                  strokeWidth="1.5"
                />
              </svg>
              <span className="text-[9px] sm:text-[10px] font-extrabold text-[#86efac] leading-none">
                {formatKeyCodeLabel(keyBindings.spellHeal)}
              </span>
              <span className="text-[8px] sm:text-[9px] font-semibold text-[#dcfce7] leading-tight">
                Hồi Phục
              </span>
            </div>
            {hud.healCd > 0 && (
              <div className="absolute inset-0 bg-[#060b12]/82 flex flex-col items-center justify-center tabular-nums">
                <span className="text-[9px] font-bold text-[#86efac]/75 leading-none mb-0.5">
                  {formatKeyCodeLabel(keyBindings.spellHeal)}
                </span>
                <span className="text-xs font-extrabold text-white leading-none">
                  {hud.healCd >= 10 ? `${Math.ceil(hud.healCd)}s` : `${hud.healCd.toFixed(1)}s`}
                </span>
              </div>
            )}
          </div>

          {/* Summoner Spell 2: Tốc Biến (F, CD 120s) */}
          <div
            data-testid="summoner-flash-slot"
            className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded border flex flex-col items-center justify-center overflow-hidden ${
              hud.flashCd > 0
                ? 'border-white/15 bg-[#09101a]/90 opacity-85'
                : 'border-amber-400/60 bg-[#261e0c]/90'
            }`}
          >
            <div className={`flex flex-col items-center justify-center ${hud.flashCd > 0 ? 'opacity-0' : ''}`}>
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 mb-0.5 shrink-0" aria-hidden="true">
                <path
                  d="M13 2L5 13h6l-1 9 9-12h-6l0-8z"
                  fill="#fde047"
                  stroke="#291d04"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-[9px] sm:text-[10px] font-extrabold text-[#fde047] leading-none">
                {formatKeyCodeLabel(keyBindings.spellFlash)}
              </span>
              <span className="text-[8px] sm:text-[9px] font-semibold text-[#fef9c3] leading-tight">
                Tốc Biến
              </span>
            </div>
            {hud.flashCd > 0 && (
              <div className="absolute inset-0 bg-[#060b12]/82 flex flex-col items-center justify-center tabular-nums">
                <span className="text-[9px] font-bold text-[#fde047]/75 leading-none mb-0.5">
                  {formatKeyCodeLabel(keyBindings.spellFlash)}
                </span>
                <span className="text-xs font-extrabold text-white leading-none">
                  {hud.flashCd >= 10 ? `${Math.ceil(hud.flashCd)}s` : `${hud.flashCd.toFixed(1)}s`}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

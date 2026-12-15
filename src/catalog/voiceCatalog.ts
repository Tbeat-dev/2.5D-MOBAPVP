import type { HeroId } from '../game/types';

export type HeroVoiceEvent =
  | 'idle'
  | 'attack'
  | 'hit'
  | 'skillQ'
  | 'skillE'
  | 'skillR'
  | 'dead'
  | 'win';

export type HeroVoiceSet = Record<HeroVoiceEvent, readonly string[]>;

export const HERO_VOICE_CATALOG: Partial<Record<HeroId, HeroVoiceSet>> = {
  zoro: {
    idle: [
      '/voice/zoro/zoro_idle_1.mp3',
      '/voice/zoro/zoro_idle_2.mp3',
      '/voice/zoro/zoro_idle_3.mp3',
    ],
    attack: ['/voice/zoro/zoro_attack_1.mp3'],
    hit: ['/voice/zoro/zoro_attack_1.mp3'],
    skillQ: ['/voice/zoro/zoro_skill1.mp3'],
    skillE: ['/voice/zoro/zoro_skill2.mp3', '/voice/zoro/zoro_skill2_2.mp3'],
    skillR: ['/voice/zoro/zoro_skill3.mp3', '/voice/zoro/zoro_skill3_2.mp3'],
    dead: ['/voice/zoro/zoro_dead.mp3'],
    win: ['/voice/zoro/zoro_win.mp3'],
  },
  chopper: {
    idle: [
      '/voice/chopper/chopper_idle_1.mp3',
      '/voice/chopper/chopper_idle_2.mp3',
    ],
    attack: ['/voice/chopper/chopper_attack_1.mp3'],
    hit: ['/voice/chopper/chopper_hit_1.mp3'],
    skillQ: ['/voice/chopper/chopper_skill1.mp3'],
    skillE: ['/voice/chopper/chopper_skill2.mp3'],
    skillR: ['/voice/chopper/chopper_skill3.mp3', '/voice/chopper/chopper_skill3_2.mp3'],
    dead: ['/voice/chopper/chopper_dead.mp3'],
    win: ['/voice/chopper/chopper_win.mp3', '/voice/chopper/chopper_win_2.mp3'],
  },
};

export function hasHeroVoice(heroId: HeroId): boolean {
  return Boolean(HERO_VOICE_CATALOG[heroId]);
}

export function pickHeroVoiceUrl(
  heroId: HeroId,
  event: HeroVoiceEvent,
  variantIndex?: number
): string | null {
  const set = HERO_VOICE_CATALOG[heroId];
  if (!set) return null;
  const list = set[event];
  if (!list || list.length === 0) return null;
  if (variantIndex !== undefined) {
    const safeIdx = ((Math.floor(variantIndex) % list.length) + list.length) % list.length;
    return list[safeIdx];
  }
  const idx = Math.floor(Math.random() * list.length);
  return list[idx];
}

export function getAllHeroVoiceUrls(): string[] {
  const urls = new Set<string>();
  for (const set of Object.values(HERO_VOICE_CATALOG)) {
    if (!set) continue;
    for (const list of Object.values(set)) {
      for (const url of list) {
        urls.add(url);
      }
    }
  }
  return Array.from(urls);
}

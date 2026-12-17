import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getTankCatalog, resolveTankAnim, TANK_CATALOG } from '../catalog/tanks/catalog';
import { HERO_REGISTRY, PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import {
  getAllZoroSpriteUrls,
  getZoroSpriteFrameSpec,
  resolveZoroSpriteDirection,
} from '../catalog/zoroCatalog';
import { getAllHeroVoiceUrls, pickHeroVoiceUrl } from '../catalog/voiceCatalog';
import {
  getAllTankSpriteUrls,
  getTankSpriteAttackDuration,
  getTankSpriteFrameSpec,
} from './tankSpriteCatalog';
import { getHeroAccentTint } from './heroCharacters';
import { SoundFX } from './audio';
import {
  DEFAULT_KEY_BINDINGS,
  FLASH_SPELL_COOLDOWN,
  formatKeyCodeLabel,
  HEAL_SPELL_COOLDOWN,
  rebindKeyAction,
  sanitizeKeyBindings,
} from './keybindings';
import {
  activateSasukeCounter,
  advanceSpriteEffectLifetime,
  applyAmaterasuIgnite,
  applyChestReward,
  applyDoraemonMark,
  applyLuffyPhysicalMitigation,
  applyNarutoBasicHitPassive,
  applyNarutoCloneStack,
  applyPlayerDamageWithShield,
  applyThorMarkToEnemy,
  breakSasukeStealthToWards,
  buildWorldData,
  computeApocMissileDamage,
  computeBlinkDestination,
  computeKakashiSkillPassiveTrueDamage,
  computeLuffyPushCollisionDamage,
  computeMeleeDamage,
  computeNarutoEnhancedShotDamage,
  computeObstacleSafeDestination,
  consumeSasukeWard,
  createInitialChests,
  createInitialPlayer,
  createPvpBot,
  createWaveEnemies,
  DEFAULT_ATTACK_SPEED_MULT,
  endDoraemonFlight,
  findKakashiCopyTarget,
  getComboStepStats,
  getDoraemonTrapLineAngle,
  getHeroBasicAttackCooldown,
  getKakashiBasicComboSpec,
  getKakashiEffectivePower,
  getKakashiSkillMultiplier,
  getNarutoBasicComboSpec,
  getRpgEffectiveSkillCost,
  getRpgSkillCost,
  getSasukeBasicComboSpec,
  grantKakashiMasteryStack,
  grantSasukeWards,
  isMeleeDuelistHero,
  isPointInCone,
  KAKASHI_COPY_RANGE,
  isPointInsideObstacle,
  isPointInStrip,
  isTargetInMeleeArc,
  KAKASHI_BASIC_COMBO_SPECS,
  tryTriggerLuffyLastStandPassive,
  NARUTO_BASIC_COMBO_SPECS,
  PVP_HP_MULTIPLIER,
  resolveCircleObstacles,
  resolveMovementFacingAngle,
  SASUKE_BASIC_COMBO_SPECS,
  spawnEnemy,
  stepEnemyAI,
  stepPvpBotDecision,
  triggerDoraemonDamageSpeedBoost,
  triggerDoraemonFlightPassive,
  triggerZoroOniMarkHit,
} from './rules';

test('player starts on open temple ground clear of obstacles for all heroes', () => {
  const world = buildWorldData();
  for (const heroId of ['zoro', 'apocalypse', 'chopper', 'panda', 'thor', 'naruto', 'kakashi', 'doraemon'] as const) {
    const player = createInitialPlayer(heroId);
    assert.equal(isPointInsideObstacle(player.x, player.y, world.obstacles, player.radius), false);
    const pvpPlayer = createInitialPlayer(heroId, '593', 'pvp');
    const pvpBot = createPvpBot(heroId, '10642');
    assert.equal(isPointInsideObstacle(pvpPlayer.x, pvpPlayer.y, world.obstacles, pvpPlayer.radius), false);
    assert.equal(isPointInsideObstacle(pvpBot.x, pvpBot.y, world.obstacles, pvpBot.radius), false);
    assert.equal(pvpPlayer.maxHp, player.maxHp * PVP_HP_MULTIPLIER);
    assert.equal(pvpBot.isBot, true);
    assert.equal(pvpBot.team, 'bot');
  }
});

test('5 tanks initialize authentic charges, tankIds, and Chopper passive shield', () => {
  const zoro = createInitialPlayer('zoro');
  assert.equal(zoro.tankId, '10000077');
  assert.equal(zoro.eMaxCharges, 3);
  assert.equal(zoro.eCharges, 3);

  const chopper = createInitialPlayer('chopper');
  assert.equal(chopper.tankId, '10000029');
  assert.equal(chopper.shield, Math.round(chopper.maxHp * 0.25));
  assert.equal(chopper.shieldSource, 'chopperPassive');
  assert.equal(chopper.rMaxCharges, 2);

  const thor = createInitialPlayer('thor');
  assert.equal(thor.tankId, '10000039');
  assert.equal(thor.qMaxCharges, 2);

  const apoc = createInitialPlayer('apocalypse');
  assert.equal(apoc.tankId, '10000072');
  assert.equal(apoc.apocReloadTimer, 3.0);

  const panda = createInitialPlayer('panda');
  assert.equal(panda.tankId, '10000003');

  const naruto = createInitialPlayer('naruto');
  assert.equal(naruto.tankId, '10000044');
  assert.equal(naruto.maxHp, 115);
  assert.equal(naruto.maxMana, 100);
  assert.equal(naruto.baseDamage, 25);
  assert.equal(naruto.qMaxCd, 5);
  assert.equal(naruto.eMaxCd, 25);
  assert.equal(naruto.rMaxCd, 8);
  assert.equal(naruto.narutoEnergyTimer, 3.0);
  assert.equal(PLAYABLE_HERO_ORDER[5], 'naruto');

  const kakashi = createInitialPlayer('kakashi');
  assert.equal(kakashi.tankId, '10000055');
  assert.equal(kakashi.maxHp, 100);
  assert.equal(kakashi.maxMana, 150);
  assert.equal(kakashi.baseDamage, 24);
  assert.equal(kakashi.qMaxCd, 7);
  assert.equal(kakashi.eMaxCd, 30);
  assert.equal(kakashi.rMaxCd, 8);
  assert.equal(kakashi.kakashiEnergyTimer, 1.0);
  assert.equal(PLAYABLE_HERO_ORDER[6], 'kakashi');
});

test('circle-vs-AABB collision pushes player cleanly outside obstacle', () => {
  const obstacles = [{ id: 'p', x: 100, y: 100, w: 40, h: 40, kind: 'pillar' as const }];
  const pos = { x: 105, y: 120 };
  resolveCircleObstacles(pos, 15, obstacles);
  assert.ok(pos.x <= 85.001, `expected pos.x <= 85, got ${pos.x}`);
});

test('3-hit combo scales damage and triggers crit on 3rd strike', () => {
  const hit1 = computeMeleeDamage(24, 1, 1);
  const hit2 = computeMeleeDamage(24, 1, 2);
  const hit3 = computeMeleeDamage(24, 1, 3);
  assert.equal(hit1.isCrit, false);
  assert.equal(hit2.isCrit, false);
  assert.equal(hit3.isCrit, true);
  assert.ok(hit2.damage > hit1.damage);
  assert.ok(hit3.damage > hit2.damage);

  const upgraded = computeMeleeDamage(24, 2, 1);
  assert.ok(upgraded.damage > hit1.damage);
});

test('melee arc hit detection respects facing angle and reach', () => {
  assert.equal(
    isTargetInMeleeArc(100, 100, 0, 150, 100, 14, 58, Math.PI * 0.8),
    true
  );
  assert.equal(
    isTargetInMeleeArc(100, 100, 0, 40, 100, 14, 58, Math.PI * 0.8),
    false
  );
});

test('chest rewards heal or upgrade sword only once', () => {
  const player = createInitialPlayer('zoro');
  player.hp = 40;
  player.mana = 10;
  const chests = createInitialChests();
  const healChest = chests.find((c) => c.reward === 'heal')!;
  const swordChest = chests.find((c) => c.reward === 'sword')!;

  const r1 = applyChestReward(player, healChest);
  assert.equal(r1.applied, true);
  assert.equal(player.hp, 90);
  assert.equal(player.mana, 55);
  assert.equal(applyChestReward(player, healChest).applied, false);

  const r2 = applyChestReward(player, swordChest);
  assert.equal(r2.applied, true);
  assert.equal(player.swordLevel, 2);
});

test('enemy AI transitions patrol -> chase -> windup -> attack and respects stun/slow', () => {
  const player = createInitialPlayer('naruto');
  const slime = spawnEnemy(1, 'slime', player.x + 80, player.y, 1);
  const acolyte = spawnEnemy(2, 'acolyte', player.x + 220, player.y, 2);

  stepEnemyAI(slime, player, 0.016, true);
  assert.equal(slime.aiState, 'chase');

  stepEnemyAI(slime, player, 0.016, true);
  assert.equal(slime.aiState, 'windup');

  // Stun cancels windup and freezes AI
  slime.stunTimer = 1.0;
  const stunnedOut = stepEnemyAI(slime, player, 0.2, true);
  assert.equal(stunnedOut.meleeHitPlayer, false);
  assert.equal(slime.aiState, 'chase');

  stepEnemyAI(acolyte, player, 0.016, true);
  assert.equal(acolyte.aiState, 'chase');
  stepEnemyAI(acolyte, player, 0.016, true);
  assert.equal(acolyte.aiState, 'windup');
  const res = stepEnemyAI(acolyte, player, 0.7, true);
  assert.equal(res.spawnProjectile, true);
});

test('Chopper shield absorbs damage and schedules 15s recovery on break', () => {
  const chopper = createInitialPlayer('chopper');
  const initialShield = chopper.shield;
  const res = applyPlayerDamageWithShield(chopper, initialShield + 10);
  assert.equal(res.shieldLoss, initialShield);
  assert.equal(res.hpLoss, 10);
  assert.equal(res.brokeChopperShield, true);
  assert.equal(chopper.chopperShieldReturnTimer, 15.0);
});

test('Thor 3-mark passive stuns enemy and triggers 3s mark immunity', () => {
  const slime = spawnEnemy(1, 'slime', 900, 600, 1);
  assert.equal(applyThorMarkToEnemy(slime), 'mark1');
  assert.equal(applyThorMarkToEnemy(slime), 'mark2');
  assert.equal(applyThorMarkToEnemy(slime), 'stun');
  assert.ok(slime.stunTimer >= 1.5);
  assert.equal(slime.thorMarkImmunityTimer, 3.0);
  assert.equal(applyThorMarkToEnemy(slime), 'none');
});

test('Zoro Oni Mark basic hit heals and reduces Q/E/R cooldowns', () => {
  const zoro = createInitialPlayer('zoro');
  zoro.hp = 60;
  zoro.qCd = 4.0;
  zoro.eCd = 1.0;
  zoro.rCd = 5.0;
  const heal = triggerZoroOniMarkHit(zoro);
  assert.ok(heal > 0);
  assert.ok(zoro.hp > 60);
  assert.equal(zoro.qCd, 3.5);
  assert.equal(zoro.eCd, 0.5);
  assert.equal(zoro.rCd, 4.5);
});

test('Apocalypse missile scales from 203% to 518% and obstacle-safe blink/push avoids walls', () => {
  const near = computeApocMissileDamage(20, 0);
  const far = computeApocMissileDamage(20, 840);
  assert.equal(near, Math.round(20 * 2.03));
  assert.equal(far, Math.round(20 * 5.18));

  const obstacles = [{ id: 'w', x: 500, y: 500, w: 80, h: 80, kind: 'wall' as const }];
  const blink = computeBlinkDestination(400, 540, 540, 540, 456, 18, obstacles);
  assert.equal(isPointInsideObstacle(blink.x, blink.y, obstacles, 18), false);

  const push = computeObstacleSafeDestination(400, 540, 1, 0, 240, 18, obstacles);
  assert.ok(push.x < 500);

  assert.equal(isPointInStrip(200, 105, 100, 100, 400, 100, 300, 36), true);
  assert.equal(isPointInCone(180, 105, 100, 100, 200, 100, 168, 30), true);
});

test('Thor E/R sounds resolve and multi-atlas si_leishenk preserves both atlas pages', () => {
  const thorCat = getTankCatalog('thor')!;
  assert.equal(thorCat.sounds.e, '/tanks/10000039/assets/source/zh_CN/sound/bullet/thor_E.mp3');
  assert.equal(thorCat.sounds.r, '/tanks/10000039/assets/source/zh_CN/sound/bullet/thor_R.mp3');

  const anim = resolveTankAnim('si_leishenk', '10000039')!;
  const urls = new Set(anim.frames.map((f) => f.atlasUrl));
  assert.ok(urls.size >= 2);
});

test('wave enemies increase across waves', () => {
  const w1 = createWaveEnemies(1, 1);
  const w3 = createWaveEnemies(3, 100);
  assert.ok(w3.length > w1.length);
});

test('humanoid hero accent tints match all 6 heroes and Zoro skins', () => {
  const zoro593 = createInitialPlayer('zoro', '593');
  const zoro10642 = createInitialPlayer('zoro', '10642');
  assert.notEqual(getHeroAccentTint(zoro593), getHeroAccentTint(zoro10642));

  for (const heroId of ['zoro', 'chopper', 'thor', 'panda', 'apocalypse', 'naruto', 'kakashi', 'doraemon'] as const) {
    const tint = getHeroAccentTint(createInitialPlayer(heroId));
    assert.ok(tint.startsWith('#') && tint.length >= 4);
  }
});

test('PvP Bot AI closes distance for melee, kites for ranged, and dodges Thor R strike zone', () => {
  const world = buildWorldData();
  const player = createInitialPlayer('zoro', '593', 'pvp');
  const meleeBot = createPvpBot('panda');
  meleeBot.x = player.x + 300;
  meleeBot.y = player.y;

  const brain = { strafeSign: 1, strafeSwitchTimer: 1.0, skillThinkTimer: 0 };
  const meleeDec = stepPvpBotDecision(meleeBot, player, world.obstacles, [], brain, 0.016);
  assert.ok(meleeDec.moveX < 0, 'melee bot should close toward opponent to the west');

  const rangedBot = createPvpBot('apocalypse');
  rangedBot.x = player.x + 90;
  rangedBot.y = player.y;
  const rangedDec = stepPvpBotDecision(rangedBot, player, world.obstacles, [], brain, 0.016);
  assert.ok(rangedDec.moveX > 0, 'ranged bot should kite away when opponent gets too close');
  assert.equal(rangedDec.wantsBasic, true);

  const dodgeDec = stepPvpBotDecision(
    rangedBot,
    player,
    world.obstacles,
    [
      {
        id: 999,
        kind: 'thorStrikeCue',
        owner: 'player',
        x: rangedBot.x - 10,
        y: rangedBot.y,
        radius: 120,
        delay: 0.3,
        life: 0.45,
        maxLife: 0.45,
        detonated: false,
        damage: 40,
        power: 20,
        tickTimer: 0,
        ticksLeft: 0,
      },
    ],
    brain,
    0.016
  );
  assert.equal(dodgeDec.wantsFlash, true);
  assert.ok(dodgeDec.moveX > 0);
});

test('all heroes apply default 40% attack speed reduction', () => {
  assert.equal(DEFAULT_ATTACK_SPEED_MULT, 0.6);
  assert.equal(getHeroBasicAttackCooldown('zoro'), 0.7);
  assert.equal(getHeroBasicAttackCooldown('apocalypse', false), 0.75);
  assert.equal(getHeroBasicAttackCooldown('apocalypse', true), 0.5);
  assert.equal(getHeroBasicAttackCooldown('chopper'), 0.8);
  assert.equal(getHeroBasicAttackCooldown('panda'), 0.75);
  assert.equal(getHeroBasicAttackCooldown('thor'), 0.8);
  assert.equal(getComboStepStats(1, 1).cooldown, 0.417);
  assert.equal(getComboStepStats(3, 1).cooldown, 0.7);
});

test('Zoro uploaded sprite animations resolve 8 directions, states, and existing public PNG files', () => {
  assert.equal(resolveZoroSpriteDirection(0), 'east');
  assert.equal(resolveZoroSpriteDirection(Math.PI / 4), 'south-east');
  assert.equal(resolveZoroSpriteDirection(Math.PI / 2), 'south');
  assert.equal(resolveZoroSpriteDirection((3 * Math.PI) / 4), 'south-west');
  assert.equal(resolveZoroSpriteDirection(Math.PI), 'west');
  assert.equal(resolveZoroSpriteDirection((-3 * Math.PI) / 4), 'north-west');
  assert.equal(resolveZoroSpriteDirection(-Math.PI / 2), 'north');
  assert.equal(resolveZoroSpriteDirection(-Math.PI / 4), 'north-east');

  const idle = getZoroSpriteFrameSpec(
    { facingAngle: Math.PI / 2, isMoving: false, attackTimer: 0, moveAnimTime: 0 },
    0.5
  );
  assert.equal(idle.state, 'idle');
  assert.equal(idle.direction, 'south');
  assert.equal(idle.url, '/zoro/animations/idle/south/frame_004.png');

  const run = getZoroSpriteFrameSpec(
    { facingAngle: 0, isMoving: true, attackTimer: 0, moveAnimTime: 0.25 },
    1.0
  );
  assert.equal(run.state, 'running');
  assert.equal(run.direction, 'east');
  assert.equal(run.frameIndex, 3);

  const atkStart = getZoroSpriteFrameSpec(
    { facingAngle: Math.PI, isMoving: true, attackTimer: 0.24, moveAnimTime: 1.0 },
    2.0
  );
  const atkEnd = getZoroSpriteFrameSpec(
    { facingAngle: Math.PI, isMoving: true, attackTimer: 0.01, moveAnimTime: 1.0 },
    2.2
  );
  assert.equal(atkStart.state, 'attack');
  assert.equal(atkStart.direction, 'west');
  assert.equal(atkStart.frameIndex, 0);
  assert.equal(atkEnd.state, 'attack');
  assert.equal(atkEnd.frameIndex, 8);

  const allUrls = getAllZoroSpriteUrls();
  assert.equal(allUrls.length, 200);
  for (const url of allUrls) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged Zoro sprite frame: ${filePath}`);
  }
});

test('movement facing follows WASD direction and holds facing when idle or mid-attack', () => {
  assert.equal(resolveMovementFacingAngle(0, -1, 0, 0, 0), Math.PI);
  assert.equal(resolveMovementFacingAngle(0, 0, -1, 0, 0), -Math.PI / 2);
  assert.equal(resolveMovementFacingAngle(Math.PI, 0, 0, 0, 0), Math.PI);
  assert.equal(resolveMovementFacingAngle(0, -1, 0, 0.2, 0), 0);
  assert.equal(resolveMovementFacingAngle(0.5, 1, 0, 0, 0.05), 0.5);
});

test('Panda and Thor sprite animations resolve 8 directions, states, and staged PNG files', () => {
  for (const [heroId, tankId] of [
    ['panda', '10000003'],
    ['thor', '10000039'],
  ] as const) {
    assert.ok(getTankSpriteAttackDuration(heroId) > 0);
    const idle = getTankSpriteFrameSpec(
      { heroId, facingAngle: Math.PI / 2, isMoving: false, moveAnimTime: 0, spriteAttackTimer: 0 },
      0.5
    )!;
    assert.equal(idle.state, 'idle');
    assert.equal(idle.direction, 'south');
    assert.equal(idle.url, `/tanks/${tankId}/animations/idle/south/frame_004.png`);

    const run = getTankSpriteFrameSpec(
      { heroId, facingAngle: 0, isMoving: true, moveAnimTime: 0.25, spriteAttackTimer: 0 },
      1.0
    )!;
    assert.equal(run.state, 'running');
    assert.equal(run.direction, 'east');
    assert.equal(run.frameIndex, 3);

    const atkEnd = getTankSpriteFrameSpec(
      { heroId, facingAngle: Math.PI, isMoving: false, moveAnimTime: 0, spriteAttackTimer: 0.01 },
      2.0
    )!;
    assert.equal(atkEnd.state, 'attack');
    assert.equal(atkEnd.direction, 'west');
    assert.equal(atkEnd.frameIndex, 8);
  }

  const allTankUrls = getAllTankSpriteUrls();
  assert.ok(allTankUrls.some((u) => u.startsWith('/tanks/10000003/animations/')));
  assert.ok(allTankUrls.some((u) => u.startsWith('/tanks/10000039/animations/')));
  for (const url of allTankUrls) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged tank sprite frame: ${filePath}`);
  }
});

test('Zoro and Chopper voice catalog resolves all events and staged MP3 files exist', () => {
  for (const heroId of ['zoro', 'chopper'] as const) {
    for (const ev of ['idle', 'attack', 'hit', 'skillQ', 'skillE', 'skillR', 'dead', 'win'] as const) {
      const url = pickHeroVoiceUrl(heroId, ev, 0);
      assert.ok(url && url.startsWith(`/voice/${heroId}/`), `Expected voice URL for ${heroId}.${ev}`);
    }
  }

  const allVoiceUrls = getAllHeroVoiceUrls();
  assert.equal(allVoiceUrls.length, 22);
  for (const url of allVoiceUrls) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged voice file: ${filePath}`);
  }
});

test('Thor skill SFX methods exist and run safely in headless env, and 3D VFX guide is saved', () => {
  const sfx = new SoundFX();
  for (const audio of [sfx]) {
    assert.doesNotThrow(() => {
      audio.playThorChainBounce();
      audio.playThorHammerThrow();
      audio.playThorHammerDetonate();
      audio.playThorFieldTick();
      audio.playThorRCast();
      audio.playThorRStrike();
      audio.playThorMarkStun();
    });
  }

  const guidePath = path.join(process.cwd(), 'docs', '3D_SKILL_VFX_GUIDE.md');
  assert.ok(fs.existsSync(guidePath), `Missing 3D skill VFX guide at ${guidePath}`);
});

test('Summoner spells (Heal 60s CD & Flash 120s CD) and customizable keybindings work cleanly', () => {
  const player = createInitialPlayer('thor');
  assert.equal(player.healMaxCd, HEAL_SPELL_COOLDOWN);
  assert.equal(player.healMaxCd, 60);
  assert.equal(player.flashMaxCd, FLASH_SPELL_COOLDOWN);
  assert.equal(player.flashMaxCd, 120);

  assert.equal(DEFAULT_KEY_BINDINGS.spellHeal, 'Digit1');
  assert.equal(DEFAULT_KEY_BINDINGS.spellFlash, 'KeyF');
  assert.equal(formatKeyCodeLabel(DEFAULT_KEY_BINDINGS.spellHeal), '1');
  assert.equal(formatKeyCodeLabel(DEFAULT_KEY_BINDINGS.spellFlash), 'F');

  const swapped = rebindKeyAction(DEFAULT_KEY_BINDINGS, 'spellHeal', 'KeyF');
  assert.equal(swapped.spellHeal, 'KeyF');
  assert.equal(swapped.spellFlash, 'Digit1');

  const sanitized = sanitizeKeyBindings({ spellHeal: 'KeyQ', spellFlash: 'KeyQ' });
  assert.notEqual(sanitized.spellHeal, sanitized.spellFlash);

  const sfx = new SoundFX();
  assert.doesNotThrow(() => {
    sfx.playSummonerHeal();
    sfx.playSummonerFlash();
  });
});

test('Naruto costs, cooldowns, passive energy steal, clone stacks, and Q shot scaling match spec', () => {
  assert.equal(getRpgSkillCost('naruto', 'q'), 25);
  assert.equal(getRpgSkillCost('naruto', 'e'), 50);
  assert.equal(getRpgSkillCost('naruto', 'r'), 25);

  assert.equal(getHeroBasicAttackCooldown('naruto', false), 0.7);
  assert.equal(getHeroBasicAttackCooldown('naruto', true), 0.567);

  assert.equal(computeNarutoEnhancedShotDamage(100, 0, false, false), 75);
  assert.equal(computeNarutoEnhancedShotDamage(100, 480, false, false), 175);
  assert.equal(computeNarutoEnhancedShotDamage(100, 900, false, false), 175);
  assert.equal(computeNarutoEnhancedShotDamage(100, 480, true, false), 263);
  assert.equal(computeNarutoEnhancedShotDamage(100, 480, false, true), 263);
  assert.equal(computeNarutoEnhancedShotDamage(100, 480, true, true), 394);

  const naruto = createInitialPlayer('naruto');
  naruto.mana = 50;
  naruto.qCd = 4.0;
  naruto.eCd = 20.0;
  naruto.rCd = 6.0;
  const target = { mana: 12 };
  const stolen = applyNarutoBasicHitPassive(naruto, target);
  assert.equal(stolen, 5);
  assert.equal(target.mana, 7);
  assert.equal(naruto.mana, 55);
  assert.equal(naruto.qCd, 3.75);
  assert.equal(naruto.eCd, 18.75);
  assert.equal(naruto.rCd, 5.6);

  const slime = spawnEnemy(7, 'slime', 900, 600, 1);
  slime.maxHp = 200;
  assert.equal(applyNarutoCloneStack(slime).triggered, false);
  assert.equal(applyNarutoCloneStack(slime).triggered, false);
  assert.equal(applyNarutoCloneStack(slime).triggered, false);
  const proc = applyNarutoCloneStack(slime);
  assert.equal(proc.triggered, true);
  assert.equal(proc.stacks, 0);
  assert.equal(proc.trueDamage, 20);
  assert.ok(slime.slowTimer >= 1.5);
  assert.ok(slime.slowPct >= 0.5);
});

test('Naruto PvP Bot is melee on basic attacks, uses Q/E/R + 3-hit melee combo cleanly, and staged Naruto assets exist on disk', () => {
  assert.equal(isMeleeDuelistHero('naruto'), true);
  assert.equal(NARUTO_BASIC_COMBO_SPECS.length, 3);
  const animNames = NARUTO_BASIC_COMBO_SPECS.map((s) => s.animation);
  assert.equal(new Set(animNames).size, 3);
  assert.ok(getNarutoBasicComboSpec(3).damageMultiplier > getNarutoBasicComboSpec(2).damageMultiplier);
  assert.ok(getNarutoBasicComboSpec(2).damageMultiplier > getNarutoBasicComboSpec(1).damageMultiplier);

  const world = buildWorldData();
  const opponent = createInitialPlayer('zoro', '593', 'pvp');
  const narutoBot = createPvpBot('naruto');
  narutoBot.x = opponent.x + 320;
  narutoBot.y = opponent.y;

  const brain = { strafeSign: 1, strafeSwitchTimer: 1.0, skillThinkTimer: 0 };
  const rDec = stepPvpBotDecision(narutoBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(rDec.wantsBasic, false);
  assert.equal(rDec.wantsR, true);

  // When Q enhanced shots are active, bot can fire from ranged distance
  narutoBot.narutoShots = 4;
  narutoBot.narutoQBuffTimer = 6.0;
  const qShotDec = stepPvpBotDecision(narutoBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(qShotDec.wantsBasic, true);
  narutoBot.narutoShots = 0;
  narutoBot.narutoQBuffTimer = 0;

  // In close melee range without Q, basic melee combo triggers
  narutoBot.x = opponent.x + 90;
  const meleeDec = stepPvpBotDecision(narutoBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(meleeDec.wantsBasic, true);
  narutoBot.x = opponent.x + 320;

  narutoBot.rCd = 5;
  brain.skillThinkTimer = 0;
  const eDec = stepPvpBotDecision(narutoBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(eDec.wantsE, true);

  narutoBot.eCd = 15;
  brain.skillThinkTimer = 0;
  const qDec = stepPvpBotDecision(narutoBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(qDec.wantsQ, true);

  const entry = TANK_CATALOG['10000044'];
  for (const combo of NARUTO_BASIC_COMBO_SPECS) {
    assert.ok(
      entry.animations[combo.animation]?.frames.length > 0,
      `Missing Naruto melee combo animation: ${combo.animation}`
    );
  }
  assert.ok(entry.sounds.basic?.endsWith('/xuanwo1.mp3'));
  assert.ok(entry.sounds.q?.endsWith('/minrenliandan.mp3'));
  assert.ok(entry.sounds.e?.endsWith('/shoulijian.mp3'));
  assert.ok(entry.sounds.r?.endsWith('/xuanwo1.mp3'));
  const spec = HERO_REGISTRY.naruto;
  for (const animKey of [
    'normal_bullet_blow',
    'si_xuanwo_k01',
    'buff_xuanwo_b01',
    'skill_xuanwo_k01',
    'skill_xuanwo_r01',
    'xuanwo_buff',
    'yingfenshenjiansu',
    'buff_xuanwo_r01',
    'buff_speed',
    'slow01',
  ] as const) {
    const anim = entry.animations[animKey];
    assert.ok(anim && anim.frames.length > 0, `Missing Naruto animation: ${animKey}`);
  }
  const urlsToCheck = new Set<string>([
    entry.avatarUrl,
    entry.basicBullet.url,
    ...Object.values(entry.skillBullets).filter((b): b is NonNullable<typeof b> => Boolean(b)).map((b) => b.url),
    ...Object.values(entry.sounds).filter((s): s is string => Boolean(s)),
    ...Object.values(entry.animations).flatMap((a) => [a.atlasUrl, ...a.frames.map((f) => f.atlasUrl)]),
    spec.skills.q.iconUrl!,
    spec.skills.e.iconUrl!,
    spec.skills.r.iconUrl!,
  ]);
  assert.ok(urlsToCheck.size >= 14);
  for (const url of urlsToCheck) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged Naruto asset: ${filePath}`);
  }
});

test('Naruto Phong Kiem vortex sprite (si_xuanwo_k01) loops past single-cycle duration and expires cleanly at 4.0s', () => {
  const anim = TANK_CATALOG['10000044'].animations.si_xuanwo_k01;
  const singleCycleDuration = anim.frames.length / anim.fps; // ~0.667s
  const fx = {
    anim: 'si_xuanwo_k01',
    elapsed: 0,
    playbackRate: 1,
    loop: true,
    maxDuration: 4.0,
  };

  // Step 3.9s in 0.1s increments (well past single-cycle 0.667s)
  for (let i = 0; i < 39; i++) {
    assert.equal(
      advanceSpriteEffectLifetime(fx, 0.1, singleCycleDuration),
      true,
      `Expected si_xuanwo_k01 to remain alive at step ${i + 1}`
    );
  }
  assert.ok(fx.elapsed > singleCycleDuration && fx.elapsed < 4.0);

  // At 4.0s it must expire rather than persisting forever
  assert.equal(advanceSpriteEffectLifetime(fx, 0.1, singleCycleDuration), false);
});

test('Kakashi kit: 3-hit melee combo, mastery stacks, PvP bot AI, Kamui expiry, and staged assets', () => {
  const world = buildWorldData();
  const kakashi = createInitialPlayer('kakashi');

  assert.equal(getRpgSkillCost('kakashi', 'q'), 10);
  assert.equal(getRpgSkillCost('kakashi', 'e'), 75);
  assert.equal(getRpgSkillCost('kakashi', 'r'), 25);
  assert.equal(kakashi.qMaxCd, 7);
  assert.equal(kakashi.eMaxCd, 30);
  assert.equal(isMeleeDuelistHero('kakashi'), true);
  assert.equal(getHeroAccentTint(kakashi), '#38bdf8');

  assert.equal(getKakashiSkillMultiplier(0), 1);
  for (let i = 0; i < 7; i++) {
    grantKakashiMasteryStack(kakashi);
  }
  assert.equal(kakashi.kakashiPassiveStacks, 5);
  assert.equal(kakashi.kakashiPassiveTimer, 5.0);
  assert.ok(Math.abs(getKakashiSkillMultiplier(kakashi.kakashiPassiveStacks) - 1.25) < 1e-6);
  assert.ok(getKakashiEffectivePower(kakashi) > kakashi.baseDamage);
  assert.equal(computeKakashiSkillPassiveTrueDamage(40), 20);

  kakashi.kakashiBorrowedHeroId = 'naruto';
  assert.equal(getRpgEffectiveSkillCost(kakashi, 'q'), 0);
  kakashi.kakashiBorrowedHeroId = null;

  assert.equal(KAKASHI_COPY_RANGE, 420);
  const copyEnemy = spawnEnemy(71, 'skeleton', kakashi.x + 200, kakashi.y, 1);
  const copyTarget = findKakashiCopyTarget(kakashi, 'pve', copyEnemy.x, copyEnemy.y, null, [copyEnemy]);
  assert.equal(copyTarget?.heroId, 'zoro');

  assert.equal(KAKASHI_BASIC_COMBO_SPECS.length, 3);
  assert.equal(getKakashiBasicComboSpec(1).animation, 'buff_leiqie');
  assert.equal(getKakashiBasicComboSpec(2).animation, 'normal_bullet_blow02');
  assert.equal(getKakashiBasicComboSpec(3).animation, 'leiqie');
  assert.ok(getKakashiBasicComboSpec(3).damageMultiplier > getKakashiBasicComboSpec(1).damageMultiplier);

  const kakashiBot = createPvpBot('kakashi');
  const opponent = createInitialPlayer('zoro', '593', 'pvp');
  kakashiBot.x = opponent.x + 320;
  kakashiBot.y = opponent.y;
  const brain = { strafeSign: 1, strafeSwitchTimer: 1.0, skillThinkTimer: 0 };

  // R dash cast from gap distance
  const rDec = stepPvpBotDecision(kakashiBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(rDec.wantsR, true);
  assert.equal(rDec.wantsBasic, false);

  // Melee distance uses 3-hit melee combo
  kakashiBot.x = opponent.x + 90;
  const meleeDec = stepPvpBotDecision(kakashiBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(meleeDec.wantsBasic, true);
  kakashiBot.x = opponent.x + 150;

  kakashiBot.rCd = 5;
  brain.skillThinkTimer = 0;
  const eDec = stepPvpBotDecision(kakashiBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(eDec.wantsE, true);

  kakashiBot.eCd = 10;
  brain.skillThinkTimer = 0;
  const qDec = stepPvpBotDecision(kakashiBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(qDec.wantsQ, true);

  // Kamui loop sprite expires cleanly at 3.0s
  const entry = TANK_CATALOG['10000055'];
  const kamuiAnim = entry.animations.si_fuzhirenzhe_k02;
  const kamuiCycle = kamuiAnim.frames.length / kamuiAnim.fps;
  const kamuiFx = {
    anim: 'si_fuzhirenzhe_k02',
    elapsed: 0,
    playbackRate: 1,
    loop: true,
    maxDuration: 3.0,
  };
  for (let i = 0; i < 29; i++) {
    assert.equal(advanceSpriteEffectLifetime(kamuiFx, 0.1, kamuiCycle), true);
  }
  assert.equal(advanceSpriteEffectLifetime(kamuiFx, 0.1, kamuiCycle), false);

  const spec = HERO_REGISTRY.kakashi;
  for (const combo of KAKASHI_BASIC_COMBO_SPECS) {
    assert.ok(entry.animations[combo.animation]?.frames.length > 0, `Missing Kakashi combo anim: ${combo.animation}`);
  }
  for (const animKey of [
    'buff_leiqie',
    'buff_tishenshu',
    'buff_xielunyan',
    'protect_time',
    'si_fuzhirenzhe_k01',
    'si_fuzhirenzhe_k02',
    'si_fuzhirenzhe_k03',
    'si_fuzhirenzhe_r01',
    'si_fuzhirenzhe_r02',
    'fxstart_tishenshu',
    'fxstart_xielunyan',
    'leiqie',
    'normal_bullet_blow02',
    'slow01',
  ] as const) {
    const anim = entry.animations[animKey];
    assert.ok(anim && anim.frames.length > 0, `Missing Kakashi animation: ${animKey}`);
  }
  const urlsToCheck = new Set<string>([
    entry.avatarUrl,
    entry.basicBullet.url,
    ...Object.values(entry.skillBullets).filter((b): b is NonNullable<typeof b> => Boolean(b)).map((b) => b.url),
    ...Object.values(entry.sounds).filter((s): s is string => Boolean(s)),
    ...Object.values(entry.animations).flatMap((a) => [a.atlasUrl, ...a.frames.map((f) => f.atlasUrl)]),
    spec.skills.q.iconUrl!,
    spec.skills.e.iconUrl!,
    spec.skills.r.iconUrl!,
  ]);
  assert.ok(urlsToCheck.size >= 16);
  for (const url of urlsToCheck) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged Kakashi asset: ${filePath}`);
  }
});

test('Doraemon kit: stats, costs, Paired Reaction marks, Take-copter passive, PvP bot AI, and staged assets', () => {
  const world = buildWorldData();
  const dora = createInitialPlayer('doraemon');

  assert.equal(dora.tankId, '10000080');
  assert.equal(dora.maxHp, 110);
  assert.equal(dora.maxMana, 150);
  assert.equal(dora.baseDamage, 22);
  assert.equal(dora.qMaxCd, 8);
  assert.equal(dora.eMaxCd, 25);
  assert.equal(dora.rMaxCd, 8);
  assert.equal(PLAYABLE_HERO_ORDER[7], 'doraemon');
  assert.equal(getRpgSkillCost('doraemon', 'q'), 25);
  assert.equal(getRpgSkillCost('doraemon', 'e'), 60);
  assert.equal(getRpgSkillCost('doraemon', 'r'), 35);
  assert.equal(isMeleeDuelistHero('doraemon'), false);
  assert.equal(getHeroBasicAttackCooldown('doraemon'), 0.75);
  assert.equal(getHeroAccentTint(dora), '#38bdf8');
  // Q barrier lies horizontally/perpendicular across the aim vector rather than lengthwise
  for (const aim of [-Math.PI / 2, 0, Math.PI / 4, -Math.PI * 0.75]) {
    const barrierAngle = getDoraemonTrapLineAngle(aim);
    const dot = Math.cos(aim) * Math.cos(barrierAngle) + Math.sin(aim) * Math.sin(barrierAngle);
    assert.ok(Math.abs(dot) < 1e-9, `Expected perpendicular barrier for aim=${aim}`);
  }

  // Paired reaction triggers 10% max HP true damage + 2s root when both E and Space marks meet
  const slime = spawnEnemy(88, 'slime', 900, 650, 1);
  slime.maxHp = 200;
  const mark1 = applyDoraemonMark(slime, 'e');
  assert.equal(mark1.pairedTriggered, false);
  assert.equal(slime.doraemonEMarkTimer, 3.0);
  const mark2 = applyDoraemonMark(slime, 'space');
  assert.equal(mark2.pairedTriggered, true);
  assert.equal(mark2.trueDamage, 20);
  assert.equal(mark2.rootDuration, 2.0);
  assert.equal(slime.doraemonEMarkTimer, 0);
  assert.equal(slime.doraemonSpaceMarkTimer, 0);

  // Enemy AI respects root (zero speed) and silence (acolyte cannot windup)
  const acolyte = spawnEnemy(89, 'acolyte', dora.x + 200, dora.y, 2);
  acolyte.aiState = 'chase';
  acolyte.rootTimer = 1.5;
  acolyte.silenceTimer = 1.5;
  stepEnemyAI(acolyte, dora, 0.016, true);
  assert.notEqual(acolyte.aiState, 'windup');
  assert.equal(Math.hypot(acolyte.vx, acolyte.vy) < 1, true);

  // Damage haste grants +25% move speed for 2s
  assert.equal(triggerDoraemonDamageSpeedBoost(dora), true);
  assert.equal(dora.speedBoostTimer, 2.0);
  assert.equal(dora.speedBoostPct, 0.25);

  // Take-copter passive triggers below 30% HP, grants 4s flight + +50% speed + 4s iframe, clears all CC
  dora.hp = Math.round(dora.maxHp * 0.25);
  dora.stunTimer = 1.2;
  dora.rootTimer = 1.1;
  dora.silenceTimer = 0.9;
  dora.slowTimer = 1.0;
  assert.equal(triggerDoraemonFlightPassive(dora), true);
  assert.equal(dora.doraemonFlightTimer, 4.0);
  assert.equal(dora.doraemonPassiveCd, 30.0);
  assert.equal(dora.iframeTimer, 4.0);
  assert.equal(dora.speedBoostTimer, 4.0);
  assert.equal(dora.speedBoostPct, 0.5);
  assert.equal(dora.stunTimer, 0);
  assert.equal(dora.rootTimer, 0);
  assert.equal(dora.silenceTimer, 0);
  assert.equal(dora.slowTimer, 0);
  assert.equal(triggerDoraemonFlightPassive(dora), false);
  assert.equal(endDoraemonFlight(dora), true);
  assert.equal(dora.doraemonFlightTimer, 0);

  // PvP Bot AI: ranged basic + R/E/Q priority + silence/root gating
  const doraBot = createPvpBot('doraemon');
  const opponent = createInitialPlayer('zoro', '593', 'pvp');
  doraBot.x = opponent.x + 280;
  doraBot.y = opponent.y;
  const brain = { strafeSign: 1, strafeSwitchTimer: 1.0, skillThinkTimer: 0 };

  opponent.doraemonEMarkTimer = 2.0;
  const eDec = stepPvpBotDecision(doraBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(eDec.wantsBasic, true);
  assert.equal(eDec.wantsE, true);

  doraBot.silenceTimer = 1.0;
  brain.skillThinkTimer = 0;
  const silencedDec = stepPvpBotDecision(doraBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(silencedDec.wantsBasic, true);
  assert.equal(silencedDec.wantsQ, false);
  assert.equal(silencedDec.wantsE, false);
  assert.equal(silencedDec.wantsR, false);
  doraBot.silenceTimer = 0;

  doraBot.eCd = 7;
  opponent.doraemonEMarkTimer = 0;
  brain.skillThinkTimer = 0;
  const qDec = stepPvpBotDecision(doraBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(qDec.wantsQ, true);

  doraBot.qCd = 7;
  doraBot.hp = Math.round(doraBot.maxHp * 0.45);
  brain.skillThinkTimer = 0;
  const rDec = stepPvpBotDecision(doraBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(rDec.wantsR, true);

  // Sound methods run safely
  const sfx = new SoundFX();
  assert.doesNotThrow(() => {
    sfx.playDoraemonBasic();
    sfx.playDoraemonTrap();
    sfx.playDoraemonSpace();
    sfx.playDoraemonPortal();
    sfx.playDoraemonReaction();
    sfx.playDoraemonFlight();
  });

  // Verify every Doraemon asset on disk
  const entry = TANK_CATALOG['10000080'];
  const spec = HERO_REGISTRY.doraemon;
  for (const animKey of [
    'si_lanpangzi01',
    'si_lanpangzi02',
    'si_lanpangzi021',
    'si_lanpangzi021_beam',
    'si_lanpangzi022',
    'si_lanpangzi022_beam',
    'buff_lanpangzi01',
    'buff_lanpangzi_b',
    'buff_chenmo',
    'lanpangzi_bullet_blow',
    'normal_bullet_blow02',
    'slow01',
  ] as const) {
    const anim = entry.animations[animKey];
    assert.ok(anim && anim.frames.length > 0, `Missing Doraemon animation: ${animKey}`);
  }
  const urlsToCheck = new Set<string>([
    entry.avatarUrl,
    entry.basicBullet.url,
    ...Object.values(entry.skillBullets).filter((b): b is NonNullable<typeof b> => Boolean(b)).map((b) => b.url),
    ...Object.values(entry.sounds).filter((s): s is string => Boolean(s)),
    ...Object.values(entry.animations).flatMap((a) => [a.atlasUrl, ...a.frames.map((f) => f.atlasUrl)]),
    '/tanks/10000080_Doraemon/assets/source/zh_CN/tank/body/lanpangzi03_body.png',
    '/tanks/10000080_Doraemon/assets/source/zh_CN/tank/cannon/lanpangzi03_cannon.png',
    spec.skills.q.iconUrl!,
    spec.skills.e.iconUrl!,
    spec.skills.r.iconUrl!,
  ]);
  for (const url of urlsToCheck) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged Doraemon asset: ${filePath}`);
  }
});

test('Luffy kit: stats, costs, rubber passive mitigation, last-stand save, push damage, PvP bot AI, and staged assets', () => {
  const world = buildWorldData();
  const luffy = createInitialPlayer('luffy');

  assert.equal(luffy.tankId, '10000046');
  assert.equal(luffy.maxHp, 135);
  assert.equal(luffy.maxMana, 120);
  assert.equal(luffy.baseDamage, 24);
  assert.equal(luffy.qMaxCd, 8);
  assert.equal(luffy.eMaxCd, 25);
  assert.equal(luffy.rMaxCd, 10);
  assert.equal(PLAYABLE_HERO_ORDER[8], 'luffy');
  assert.equal(getRpgSkillCost('luffy', 'q'), 25);
  assert.equal(getRpgSkillCost('luffy', 'e'), 55);
  assert.equal(getRpgSkillCost('luffy', 'r'), 40);
  assert.equal(isMeleeDuelistHero('luffy'), false);
  assert.equal(getHeroBasicAttackCooldown('luffy'), 0.75);
  assert.equal(getHeroAccentTint(luffy), '#ef4444');

  // Rubber body reduces non-skill physical damage by 18%, leaves skill damage untouched
  assert.equal(applyLuffyPhysicalMitigation(100, false), 82);
  assert.equal(applyLuffyPhysicalMitigation(100, true), 100);
  assert.equal(computeLuffyPushCollisionDamage(200), 10);

  // Last-stand passive saves Luffy below 40% HP once every 30s, cleanses CC, grants 1.5s iframe + speed boost
  luffy.hp = 60;
  luffy.stunTimer = 1.1;
  luffy.rootTimer = 0.9;
  luffy.silenceTimer = 0.8;
  assert.equal(tryTriggerLuffyLastStandPassive(luffy, 30), true);
  assert.equal(luffy.luffyPassiveCd, 30);
  assert.equal(luffy.hp, Math.ceil(luffy.maxHp * 0.4));
  assert.equal(luffy.iframeTimer, 1.5);
  assert.equal(luffy.stunTimer, 0);
  assert.equal(luffy.rootTimer, 0);
  assert.equal(luffy.silenceTimer, 0);
  assert.equal(luffy.speedBoostTimer, 1.5);
  assert.equal(luffy.speedBoostPct, 0.35);
  assert.equal(tryTriggerLuffyLastStandPassive(luffy, 30), false);

  // PvP bot AI prioritizes R/Q/E cleanly
  const luffyBot = createPvpBot('luffy');
  const opponent = createInitialPlayer('zoro', '593', 'pvp');
  luffyBot.x = opponent.x + 260;
  luffyBot.y = opponent.y;
  const brain = { strafeSign: 1, strafeSwitchTimer: 1.0, skillThinkTimer: 0 };
  const rDec = stepPvpBotDecision(luffyBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(rDec.wantsBasic, true);
  assert.equal(rDec.wantsR, true);

  luffyBot.rCd = 6;
  brain.skillThinkTimer = 0;
  const qDec = stepPvpBotDecision(luffyBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(qDec.wantsQ, true);

  luffyBot.qCd = 6;
  brain.skillThinkTimer = 0;
  const eDec = stepPvpBotDecision(luffyBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(eDec.wantsE, true);

  const sfx = new SoundFX();
  assert.doesNotThrow(() => {
    sfx.playLuffyPunch();
    sfx.playLuffyGatling();
    sfx.playLuffyGiant();
  });

  const entry = TANK_CATALOG['10000046'];
  const spec = HERO_REGISTRY.luffy;
  for (const animKey of ['fxstart_xiangpijiguanqiang', 'fxstart_xiangpijuquan', 'protect_time', 'normal_bullet_blow', 'slow01'] as const) {
    assert.ok(entry.animations[animKey]?.frames.length > 0, `Missing Luffy animation: ${animKey}`);
  }
  const urlsToCheck = new Set<string>([
    entry.avatarUrl,
    entry.basicBullet.url,
    ...Object.values(entry.sounds).filter((s): s is string => Boolean(s)),
    ...Object.values(entry.animations).flatMap((a) => [a.atlasUrl, ...a.frames.map((f) => f.atlasUrl)]),
    spec.skills.q.iconUrl!,
    spec.skills.e.iconUrl!,
    spec.skills.r.iconUrl!,
  ]);
  for (const url of urlsToCheck) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged Luffy asset: ${filePath}`);
  }
});

test('Sasuke kit: stats, 0/100/0 MP, Amaterasu ignite, Counter -> Stealth -> 3 Wards, PvP bot AI, and staged assets', () => {
  const world = buildWorldData();
  const sasuke = createInitialPlayer('sasuke');

  assert.equal(sasuke.tankId, '10000093');
  assert.equal(sasuke.maxHp, 110);
  assert.equal(sasuke.maxMana, 100);
  assert.equal(sasuke.baseDamage, 24);
  assert.equal(sasuke.qMaxCd, 6);
  assert.equal(sasuke.eMaxCd, 20);
  assert.equal(sasuke.rMaxCd, 8);
  assert.equal(PLAYABLE_HERO_ORDER[9], 'sasuke');
  assert.equal(getRpgSkillCost('sasuke', 'q'), 0);
  assert.equal(getRpgSkillCost('sasuke', 'e'), 100);
  assert.equal(getRpgSkillCost('sasuke', 'r'), 0);
  assert.equal(getRpgEffectiveSkillCost(sasuke, 'e'), 100);
  assert.equal(getRpgEffectiveSkillCost(sasuke, 'r'), 0);
  sasuke.sasukeIndraReadyTimer = 2.0;
  sasuke.sasukeCounterMarkTimer = 2.0;
  assert.equal(getRpgEffectiveSkillCost(sasuke, 'e'), 0);
  assert.equal(getRpgEffectiveSkillCost(sasuke, 'r'), 0);
  assert.equal(isMeleeDuelistHero('sasuke'), true);
  assert.equal(SASUKE_BASIC_COMBO_SPECS.length, 3);
  assert.equal(getSasukeBasicComboSpec(1).animation, 'normal_bullet_blow02');
  assert.equal(getSasukeBasicComboSpec(2).animation, 'buff_zuozhu03');
  assert.equal(getSasukeBasicComboSpec(3).animation, 'skill_zuozhu01');
  assert.ok(getSasukeBasicComboSpec(3).damageMultiplier > getSasukeBasicComboSpec(1).damageMultiplier);
  assert.equal(getHeroBasicAttackCooldown('sasuke'), 0.75);
  assert.equal(getHeroAccentTint(sasuke), '#a855f7');

  // Amaterasu burn calculation
  const target = createInitialPlayer('zoro', '593', 'pvp');
  const tickDmg = applyAmaterasuIgnite(target, 40, true, 12.0);
  assert.equal(tickDmg, 30);
  assert.equal(target.amaterasuTimer, 4.0);
  assert.equal(target.amaterasuForm, true);

  // Counter stance -> 3s Stealth + Marked attacker -> Break stealth -> 3s / 3-hit Wards -> Block non-periodic hit
  sasuke.sasukeIndraReadyTimer = 0;
  sasuke.sasukeCounterMarkTimer = 0;
  sasuke.qCd = 4;
  sasuke.rCd = 6;
  sasuke.sasukeCounterStanceTimer = 4.0;
  assert.equal(activateSasukeCounter(sasuke, target.id), true);
  assert.equal(sasuke.sasukeStealthTimer, 3.0);
  assert.equal(sasuke.sasukeCounterMarkTimer, 3.0);
  assert.equal(sasuke.qCd, 1);
  assert.equal(sasuke.rCd, 0);

  // Enemies chasing a stealthed Sasuke drop back to patrol
  const chaser = spawnEnemy(999, 'slime', sasuke.x + 120, sasuke.y, 1);
  chaser.aiState = 'chase';
  stepEnemyAI(chaser, sasuke, 0.016, true);
  assert.equal(chaser.aiState, 'patrol');

  assert.equal(breakSasukeStealthToWards(sasuke), true);
  assert.equal(sasuke.sasukeWardCount, 3);
  assert.equal(sasuke.sasukeWardTimer, 3.0);
  assert.equal(consumeSasukeWard(sasuke, true), false);
  assert.equal(consumeSasukeWard(sasuke, false), true);
  assert.equal(sasuke.sasukeWardCount, 2);
  assert.equal(consumeSasukeWard(sasuke, false), true);
  assert.equal(consumeSasukeWard(sasuke, false), true);
  assert.equal(sasuke.sasukeWardCount, 0);
  assert.equal(sasuke.sasukeWardTimer, 0);

  grantSasukeWards(sasuke, 3, 3.0);
  assert.equal(sasuke.sasukeWardCount, 3);
  assert.equal(sasuke.sasukeWardTimer, 3.0);

  // PvP bot AI prioritizes E Indra recast & R Counter blink recast (720px range)
  const sasukeBot = createPvpBot('sasuke');
  const opponent = createInitialPlayer('luffy', '593', 'pvp');
  sasukeBot.x = opponent.x + 250;
  sasukeBot.y = opponent.y;
  const brain = { strafeSign: 1, strafeSwitchTimer: 1.0, skillThinkTimer: 0 };

  sasukeBot.sasukeIndraReadyTimer = 2.0;
  const indraDec = stepPvpBotDecision(sasukeBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(indraDec.wantsE, true);
  sasukeBot.sasukeIndraReadyTimer = 0;

  sasukeBot.sasukeCounterMarkTimer = 2.0;
  brain.skillThinkTimer = 0;
  const blinkDec = stepPvpBotDecision(sasukeBot, opponent, world.obstacles, [], brain, 0.016);
  assert.equal(blinkDec.wantsR, true);
  sasukeBot.sasukeCounterMarkTimer = 0;

  const sfx = new SoundFX();
  assert.doesNotThrow(() => {
    sfx.playSasukeChidori();
    sfx.playSasukeSusanoo();
    sfx.playSasukeIndra();
    sfx.playSasukeCounter();
  });

  const entry = TANK_CATALOG['10000093'];
  const spec = HERO_REGISTRY.sasuke;
  assert.equal(entry.animations['protect_time'], undefined);
  assert.ok(entry.animations['buff_zuozhu01']!.frames.length >= 97, 'Expected full multi-phase Sharingan frames in buff_zuozhu01');
  for (const animKey of [
    'skill_zuozhu01',
    'skill_zuozhu02',
    'skill_zuozhu05',
    'skill_zuozhu06',
    'si_zuozhu01',
    'buff_zuozhu',
    'buff_zuozhu5',
    'buff_zuozhu6',
    'buff_zuozhu01',
    'buff_zuozhu02',
    'buff_zuozhu03',
    'buff_zuozhu04',
    'buff_zuozhu05',
    'buff_zuozhu06',
    'normal_bullet_blow02',
    'buff_speed',
    'slow01',
  ] as const) {
    assert.ok(entry.animations[animKey]?.frames.length > 0, `Missing Sasuke animation: ${animKey}`);
  }
  const urlsToCheck = new Set<string>([
    entry.avatarUrl,
    entry.basicBullet.url,
    ...Object.values(entry.skillBullets).filter((b): b is NonNullable<typeof b> => Boolean(b)).map((b) => b.url),
    ...Object.values(entry.animations).flatMap((a) => [a.atlasUrl, ...a.frames.map((f) => f.atlasUrl)]),
    spec.skills.q.iconUrl!,
    spec.skills.e.iconUrl!,
    spec.skills.r.iconUrl!,
  ]);
  for (const url of urlsToCheck) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged Sasuke asset: ${filePath}`);
  }
});

test('Kakashi and Naruto character sprite animations resolve 8 directions, 3 states, and staged PNG files', () => {
  const cases = [
    {
      heroId: 'kakashi',
      idlePrefix: '/character_animate/kakashi_/Idle/animations/Idle/',
      runPrefix: '/character_animate/kakashi_/Idle/animations/Running/',
      attackPrefix: '/character_animate/kakashi_/Idle/animations/Create_a_spectacular_2D_pixel_art_Chidori_skill_ef/',
    },
    {
      heroId: 'naruto',
      idlePrefix: '/character_animate/naruto_/Idle/animations/Idle/',
      runPrefix: '/character_animate/naruto_/Idle/animations/Running/',
      attackPrefix: '/character_animate/naruto_/Idle/animations/2D_anime-style_Rasengan_VFX_a_glowing_spherical_bl/',
    },
  ] as const;

  for (const c of cases) {
    assert.equal(getTankSpriteAttackDuration(c.heroId), 9 / 24);
    const idle = getTankSpriteFrameSpec(
      { heroId: c.heroId, facingAngle: Math.PI / 2, isMoving: false, moveAnimTime: 0, spriteAttackTimer: 0 },
      0.5
    )!;
    assert.equal(idle.state, 'idle');
    assert.equal(idle.direction, 'south');
    assert.equal(idle.url, `${c.idlePrefix}south/frame_004.png`);

    const run = getTankSpriteFrameSpec(
      { heroId: c.heroId, facingAngle: 0, isMoving: true, moveAnimTime: 0.25, spriteAttackTimer: 0 },
      1.0
    )!;
    assert.equal(run.state, 'running');
    assert.equal(run.direction, 'east');
    assert.equal(run.url, `${c.runPrefix}east/frame_003.png`);

    const atkEnd = getTankSpriteFrameSpec(
      { heroId: c.heroId, facingAngle: Math.PI, isMoving: false, moveAnimTime: 0, spriteAttackTimer: 0.01 },
      2.0
    )!;
    assert.equal(atkEnd.state, 'attack');
    assert.equal(atkEnd.direction, 'west');
    assert.equal(atkEnd.frameIndex, 8);
    assert.equal(atkEnd.url, `${c.attackPrefix}west/frame_008.png`);
  }

  const allUrls = getAllTankSpriteUrls();
  const kakashiUrls = allUrls.filter((u) => u.startsWith('/character_animate/kakashi_/'));
  const narutoUrls = allUrls.filter((u) => u.startsWith('/character_animate/naruto_/'));
  assert.equal(kakashiUrls.length, (8 + 8 + 9) * 8);
  assert.equal(narutoUrls.length, (8 + 8 + 9) * 8);
  for (const url of [...kakashiUrls, ...narutoUrls]) {
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged character animation frame: ${filePath}`);
  }
});

test('Updated TANK_ASSET_MAP skill sound mappings exist on disk and are wired in engine', () => {
  const expectedSounds: Array<{ heroId: 'thor' | 'naruto' | 'luffy' | 'kakashi' | 'doraemon' | 'sasuke'; slot: 'basic' | 'basicImpact' | 'q' | 'e' | 'r' | 'rProjectile'; suffix: string }> = [
    { heroId: 'thor', slot: 'e', suffix: '/thor_E.mp3' },
    { heroId: 'thor', slot: 'r', suffix: '/thor_R.mp3' },
    { heroId: 'doraemon', slot: 'q', suffix: '/Doraemon_Q.mp3' },
    { heroId: 'doraemon', slot: 'e', suffix: '/Doraemon_E.mp3' },
    { heroId: 'doraemon', slot: 'r', suffix: '/Doraemon_R.mp3' },
    { heroId: 'sasuke', slot: 'q', suffix: '/sasuke_Q.mp3' },
    { heroId: 'sasuke', slot: 'e', suffix: '/sasuke_E.mp3' },
    { heroId: 'sasuke', slot: 'r', suffix: '/sasuke_R1.mp3' },
    { heroId: 'sasuke', slot: 'rProjectile', suffix: '/sasuke_R2.mp3' },
    { heroId: 'luffy', slot: 'basic', suffix: '/jurenzhiqiang.mp3' },
    { heroId: 'luffy', slot: 'q', suffix: '/jurenzhiqiang.mp3' },
    { heroId: 'luffy', slot: 'e', suffix: '/jurenzhiqiang.mp3' },
    { heroId: 'luffy', slot: 'r', suffix: '/jurenzhiqiang.mp3' },
    { heroId: 'naruto', slot: 'e', suffix: '/shoulijian.mp3' },
    { heroId: 'kakashi', slot: 'r', suffix: '/kakaxi2.mp3' },
    { heroId: 'kakashi', slot: 'rProjectile', suffix: '/kakaxi4.mp3' },
  ];

  for (const item of expectedSounds) {
    const cat = getTankCatalog(item.heroId);
    assert.ok(cat, `Missing catalog entry for ${item.heroId}`);
    const url = cat.sounds[item.slot];
    assert.ok(url && url.endsWith(item.suffix), `Expected ${item.heroId}.sounds.${item.slot} to end with ${item.suffix}, got ${url}`);
    const filePath = path.join(process.cwd(), 'public', url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing staged sound file: ${filePath}`);
  }

  const engineSource = fs.readFileSync(path.join(process.cwd(), 'src', 'game', 'engine.ts'), 'utf8');
  assert.ok(engineSource.includes("getTankCatalog('sasuke')?.sounds.q"));
  assert.ok(engineSource.includes("getTankCatalog('sasuke')?.sounds.e"));
  assert.ok(engineSource.includes("getTankCatalog('sasuke')?.sounds.r"));
  assert.ok(engineSource.includes("getTankCatalog('sasuke')?.sounds.rProjectile"));
  assert.ok(engineSource.includes("getTankCatalog('doraemon')?.sounds.q"));
  assert.ok(engineSource.includes("getTankCatalog('thor')?.sounds.r"));
  assert.ok(engineSource.includes("getTankCatalog('luffy')?.sounds.q"));
});




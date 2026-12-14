import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getTankCatalog, resolveTankAnim } from '../catalog/tanks/catalog';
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
  applyChestReward,
  applyPlayerDamageWithShield,
  applyThorMarkToEnemy,
  buildWorldData,
  computeApocMissileDamage,
  computeBlinkDestination,
  computeMeleeDamage,
  computeObstacleSafeDestination,
  createInitialChests,
  createInitialPlayer,
  createPvpBot,
  createWaveEnemies,
  DEFAULT_ATTACK_SPEED_MULT,
  getComboStepStats,
  getHeroBasicAttackCooldown,
  isPointInCone,
  isPointInsideObstacle,
  isPointInStrip,
  isTargetInMeleeArc,
  PVP_HP_MULTIPLIER,
  resolveCircleObstacles,
  resolveMovementFacingAngle,
  spawnEnemy,
  stepEnemyAI,
  stepPvpBotDecision,
  triggerZoroOniMarkHit,
} from './rules';

test('player starts on open temple ground clear of obstacles for all heroes', () => {
  const world = buildWorldData();
  for (const heroId of ['zoro', 'apocalypse', 'chopper', 'panda', 'thor', 'kaelen'] as const) {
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
  const player = createInitialPlayer('kaelen');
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

test('Thor E/R remain silent and multi-atlas si_leishenk preserves both atlas pages', () => {
  const thorCat = getTankCatalog('thor')!;
  assert.equal(thorCat.sounds.e, null);
  assert.equal(thorCat.sounds.r, null);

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

  for (const heroId of ['zoro', 'chopper', 'thor', 'panda', 'apocalypse', 'kaelen'] as const) {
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
  assert.equal(allVoiceUrls.length, 23);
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

  assert.equal(DEFAULT_KEY_BINDINGS.spellHeal, 'KeyD');
  assert.equal(DEFAULT_KEY_BINDINGS.spellFlash, 'KeyF');
  assert.equal(formatKeyCodeLabel(DEFAULT_KEY_BINDINGS.spellHeal), 'D');
  assert.equal(formatKeyCodeLabel(DEFAULT_KEY_BINDINGS.spellFlash), 'F');

  const swapped = rebindKeyAction(DEFAULT_KEY_BINDINGS, 'spellHeal', 'KeyF');
  assert.equal(swapped.spellHeal, 'KeyF');
  assert.equal(swapped.spellFlash, 'KeyD');

  const sanitized = sanitizeKeyBindings({ spellHeal: 'KeyQ', spellFlash: 'KeyQ' });
  assert.notEqual(sanitized.spellHeal, sanitized.spellFlash);

  const sfx = new SoundFX();
  assert.doesNotThrow(() => {
    sfx.playSummonerHeal();
    sfx.playSummonerFlash();
  });
});

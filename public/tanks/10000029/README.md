# Chopper · tank 10000029

## Source of truth

- Action module: [`code/chopper_actions.py`](code/chopper_actions.py)
- Native slots: basic `304100`, Q `304201`, E `304301`, R `304401`
- Appearance and source/runtime file mapping: [`tank_manifest.json`](tank_manifest.json)
- Runtime SWF clips generated from the source SWFs: [`animation_catalog.json`](animation_catalog.json)

## Skill pipeline

| Slot | Source behavior | Animation and sound |
| --- | --- | --- |
| Passive | Spawn with a shield equal to 25% maximum HP. When it breaks, the action applies a 15 second return cooldown and grants the shield again when that expires. | `buff_xiaolimao01.swf`; state IDs `304111`, `304121`. |
| Q · `304201` | Target a friendly unit within 480. Heal 260% of energy attack and grant 50% movement speed for 3 seconds. In this one-on-one arena, Chopper targets itself. Cooldown: 6 seconds. | Exhibit `29201`: `fxstart_huifu.swf`, `xiaolimao_xiuli.mp3`; speed buff `buff_speed.swf`. |
| E · `304301` | Mobile 6 second aura. Every 500 ms it heals nearby allies for 70% energy attack. Chopper also gets 50% damage reduction, 50% movement speed, and its space skill is sealed during the aura. Cooldown starts after the aura ends and lasts 25 seconds. | Exhibit `29301`: `skill_xiaolimao02.swf`, `xiaolimao4.mp3`; buff `buff_xiaolimao02.swf`, buff sound `anqila_k_02.mp3`. |
| R · `304401` | Two energy waves, each dealing 226% energy attack, slowing by 40% for 2 seconds and pushing 240 units at 480 units/second. Four second spacing between casts; charges recover one every 8 seconds. | Exhibit `29401`: six-frame `bullet_xiaolimao02.png`, `slow01.swf`, `xiaolimao_r.mp3`. |

The local duel has one actor per side, so Q and E apply the friendly heal to Chopper itself. The arena has no wall geometry; R keeps the source wave's one-hit-per-target and push behavior but cannot stop on map walls.

## Where the demo behavior lives

`config/tanks.json` marks this profile as `chopper_demo`. `game/match.py` owns its shield refresh timer, healing, aura ticks, speed/damage buffs, R projectile and push. `game/bot.py` lets the bot heal itself, use the aura at low HP and fire R when in range. `web/game.js` draws the aura/shield and plays source clips/audio.

When editing a skill, follow its native ID from this file to `chopper_actions.py`, then the skill/buff/exhibit row in `www/html5/m6_asset_catalog.json`. Keep the source SWF in `assets/source`; `tools/import_91_tanks.py` resolves its derived atlas and stores the clip key in `animation_catalog.json` and `config/tanks.json`.

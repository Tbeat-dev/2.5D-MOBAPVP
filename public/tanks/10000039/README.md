# Thor · tank 10000039

## Source of truth

- Action module: [`code/thor_actions.py`](code/thor_actions.py)
- Native slots: basic `313100`, Q `313201`, E `313301`, R `313401`
- Appearance and dependencies: [`tank_manifest.json`](tank_manifest.json)
- Runtime SWF clips: [`animation_catalog.json`](animation_catalog.json)

## Skill pipeline

| Slot | Source behavior | Animation and sound |
| --- | --- | --- |
| Basic · `313100` | Energy projectile. It does not call the special skill-hit routine, so it does not add true damage or a passive mark. | Exhibit `88001`: six-frame `bullet_leishen01.png`, `normal_bullet_blow02.swf`, `leishen1.mp3`. |
| Q · `313201` | Energy projectile deals 193% energy attack. It chains to up to 5 enemies; each bounce deals 75% of the preceding hit. Two charges with 3 second spacing, one charge restored every 6 seconds. A successful skill hit can apply the Thor passive. | Exhibit `88002`: four-frame `bullet_leishene.png`, `normal_bullet_blow02.swf`, `leishen2.mp3`; passive marks `buff_leishenb1.swf` and `buff_leishenb2.swf`. |
| E · `313301` | After 150 ms, throw the hammer. On the first collision or end of its 720 range, deal 170% energy attack in radius 192 and create a 4 second field. It ticks every 900 ms for 85% energy attack and applies 50% slow for 2 seconds. Cooldown: 25 seconds. | Exhibit `88003`: five-frame `bullet_leishenk.png`; field `si_leishenk.swf`; slow `slow01.swf`. Exhibit `88003` has no fire sound in the supplied catalog, so the demo does not substitute another tank's sound. |
| R · `313401` | Mark the target area for 600 ms, then deal 229% energy attack in radius 120 and stun for 1 second. Cooldown: 8 seconds. | Scene item `313401` removes at 500 ms and plays `si_leishenr.swf`; scene item `313402` marks the 600 ms impact. The source catalog lists no sound for these scene items. |
| Passive | Every Q/E/R hit that removes HP also deals 3% target maximum HP as true damage. Skill hits add a mark lasting 4 seconds. The third mark stuns for 1.5 seconds and grants 3 seconds of mark immunity. | Buffs `313131`, `313132`, `313133`, `313121`; SWFs `buff_leishenb1.swf`, `buff_leishenb2.swf`, `slow.swf`. |

The local duel has one opponent, so Q can only make one chain hit. The E field and R area still use the source radii and timing. Base stats are demo values; the action module's skill multipliers, charge cadence, hit pipeline and effects are the source of truth here.

## Where the demo behavior lives

`config/tanks.json` marks this profile as `thor_demo`. `game/match.py` separates basic projectiles from skill-hit marks, handles Q charges, E's delayed hammer and field ticks, and R's 500 ms cue / 600 ms strike. `game/bot.py` chooses abilities by range and charge state. `web/game.js` draws the mark counter, field, lightning, source clips and audio.

When adjusting Thor, follow the native ID into `code/thor_actions.py`, then the skill/bullet exhibit or scene-item row in `www/html5/m6_asset_catalog.json`. Keep source SWFs in `assets/source`; `tools/import_91_tanks.py` resolves the derived atlas and writes its frames/timing into `animation_catalog.json`.

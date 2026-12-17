# Tank asset map

Generated from `src/catalog/tanks/catalogData.ts`, `src/catalog/tanks/registry.ts`, each tank `animation_catalog.json`, and the original bundled tank sources. Public URLs below resolve under `public`.

## Where the game gets assets

- Avatar, body/cannon sheets, bullet, sound URLs, and the animation clips the game currently uses: `src/catalog/tanks/catalogData.ts`.
- Q/E/R skill icon URLs and skill names/IDs: `src/catalog/tanks/registry.ts`.
- Original SWF-to-atlas/frame mappings: each tank folder's `animation_catalog.json`. Atlas PNGs live under `assets/runtime/html5/assets_m4`, `assets_m5`, or `assets_m6`.
- Original images, SWFs, and sound files: each tank folder's `assets/source` and `assets/runtime`.

## Panda (10000003)

- **Tank folder:** `public/tanks/10000003/`
- **Avatar:** `/tanks/10000003/assets/source/zh_CN/avatar/micro/gongfuxiongmao_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000003/assets/source/zh_CN/icon/buff/buff_xiongmao02.jpg``
  - E: ``/tanks/10000003/assets/source/zh_CN/icon/buff/buff_xiongmao03.jpg``
  - R: ``/tanks/10000003/assets/source/zh_CN/icon/buff/buff_xiongmao04.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: ``/tanks/10000003/assets/source/zh_CN/sound/bullet/xiongmao_mantou.mp3``
  - basicImpact: not configured
  - death: ``/tanks/10000003/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000003/assets/source/zh_CN/sound/bullet/xiongmao_hudun.mp3``
  - e: ``/tanks/10000003/assets/source/zh_CN/sound/bullet/xiongmao_shengnongdaxia.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000003/assets/source/zh_CN/sound/bullet/xiongmao_r.mp3``
  - rProjectile: not configured
- **Game animation clips and atlases:**
  - ``normal_bullet_blow`` → ``/tanks/10000003/assets/runtime/html5/assets_m4/aecd6b61e8592c32c6cf_root_0.png``
  - ``skill_xiongmao01`` → ``/tanks/10000003/assets/runtime/html5/assets_m5/6aca8da432e50e2183a3_root_0.png``
  - ``blow_xiongmao_k`` → ``/tanks/10000003/assets/runtime/html5/assets_m5/a8b274f7f039e84b3800_root_0.png``
  - ``buff_xiongmao01`` → ``/tanks/10000003/assets/runtime/html5/assets_m5/1902791980f212c23c25_root_0.png``
  - ``slow`` → ``/tanks/10000003/assets/runtime/html5/assets_m4/863cf34641756e051898_root_0.png``
  - ``slow01`` → ``/tanks/10000003/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``buff_xiongmao02`` → ``/tanks/10000003/assets/runtime/html5/assets_m5/1481923603a52ccce87d_root_0.png``
  - ``buff_xiongmao03`` → ``/tanks/10000003/assets/runtime/html5/assets_m5/3d9fab1e3be3cb5e4b3f_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``normal_bullet_blow`` → ``assets/runtime/html5/assets_m4/aecd6b61e8592c32c6cf_root_0.png``
  - ``skill_xiongmao01`` → ``assets/runtime/html5/assets_m5/6aca8da432e50e2183a3_root_0.png``
  - ``blow_xiongmao_k`` → ``assets/runtime/html5/assets_m5/a8b274f7f039e84b3800_root_0.png``
  - ``buff_xiongmao01`` → ``assets/runtime/html5/assets_m5/1902791980f212c23c25_root_0.png``
  - ``slow`` → ``assets/runtime/html5/assets_m4/863cf34641756e051898_root_0.png``
  - ``slow01`` → ``assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``buff_xiongmao02`` → ``assets/runtime/html5/assets_m5/1481923603a52ccce87d_root_0.png``
  - ``buff_xiongmao03`` → ``assets/runtime/html5/assets_m5/3d9fab1e3be3cb5e4b3f_root_0.png``

## Chopper (10000029)

- **Tank folder:** `public/tanks/10000029/`
- **Avatar:** `/tanks/10000029/assets/source/zh_CN/avatar/micro/qiaoba_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000029/assets/source/zh_CN/icon/buff/buff_xiaolimao03.jpg``
  - E: ``/tanks/10000029/assets/source/zh_CN/icon/buff/buff_xiaolimao02.jpg``
  - R: ``/tanks/10000029/assets/source/zh_CN/icon/buff/buff_xiaolimao01.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: ``/tanks/10000029/assets/source/zh_CN/sound/bullet/xiaolimao_mianhuatang.mp3``
  - basicImpact: not configured
  - death: ``/tanks/10000029/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000029/assets/source/zh_CN/sound/bullet/xiaolimao_xiuli.mp3``
  - e: ``/tanks/10000029/assets/source/zh_CN/sound/bullet/xiaolimao4.mp3``
  - eBuff: ``/tanks/10000029/assets/source/zh_CN/sound/bullet/anqila_k_02.mp3``
  - r: ``/tanks/10000029/assets/source/zh_CN/sound/bullet/xiaolimao_r.mp3``
  - rProjectile: not configured
- **Game animation clips and atlases:**
  - ``normal_bullet_blow02`` → ``/tanks/10000029/assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``fxstart_huifu`` → ``/tanks/10000029/assets/runtime/html5/assets_m6/75ce117dd1f44708b3ba_root_0.png``
  - ``skill_xiaolimao02`` → ``/tanks/10000029/assets/runtime/html5/assets_m6/6baa5a41379519db961b_root_0.png``
  - ``slow01`` → ``/tanks/10000029/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``buff_xiaolimao01`` → ``/tanks/10000029/assets/runtime/html5/assets_m6/42bda62d81756a6e8f5b_root_0.png``
  - ``buff_speed`` → ``/tanks/10000029/assets/runtime/html5/assets_m4/a504687bc6778b3118d3_root_0.png``
  - ``buff_xiaolimao02`` → ``/tanks/10000029/assets/runtime/html5/assets_m6/c27bcb0cf165a4bd6d3b_root_0.png``
  - ``skill_xiaolimao01`` → ``/tanks/10000029/assets/runtime/html5/assets_m6/d4f985fd608e6e7dcbdc_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``normal_bullet_blow02`` → ``assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``fxstart_huifu`` → ``assets/runtime/html5/assets_m6/75ce117dd1f44708b3ba_root_0.png``
  - ``skill_xiaolimao02`` → ``assets/runtime/html5/assets_m6/6baa5a41379519db961b_root_0.png``
  - ``slow01`` → ``assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``buff_xiaolimao01`` → ``assets/runtime/html5/assets_m6/42bda62d81756a6e8f5b_root_0.png``
  - ``buff_speed`` → ``assets/runtime/html5/assets_m4/a504687bc6778b3118d3_root_0.png``
  - ``buff_xiaolimao02`` → ``assets/runtime/html5/assets_m6/c27bcb0cf165a4bd6d3b_root_0.png``
  - ``skill_xiaolimao01`` → ``assets/runtime/html5/assets_m6/d4f985fd608e6e7dcbdc_root_0.png``

## Thor (10000039)

- **Tank folder:** `public/tanks/10000039/`
- **Avatar:** `/tanks/10000039/assets/source/zh_CN/avatar/micro/leishen_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000039/assets/source/zh_CN/icon/buff/buff_leishenb1.jpg``
  - E: ``/tanks/10000039/assets/source/zh_CN/icon/buff/buff_leishenk.jpg``
  - R: ``/tanks/10000039/assets/source/zh_CN/icon/buff/buff_leishenr.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: ``/tanks/10000039/assets/source/zh_CN/sound/bullet/leishen1.mp3``
  - basicImpact: not configured
  - death: ``/tanks/10000039/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000039/assets/source/zh_CN/sound/bullet/leishen2.mp3``
  - e: ``/tanks/10000039/assets/source/zh_CN/sound/bullet/thor_E.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000039/assets/source/zh_CN/sound/bullet/thor_R.mp3``
  - rProjectile: not configured
- **Game animation clips and atlases:**
  - ``normal_bullet_blow02`` → ``/tanks/10000039/assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``buff_leishenb1`` → ``/tanks/10000039/assets/runtime/html5/assets_m6/68bfe46816dff8ded44b_root_0.png``
  - ``buff_leishenb2`` → ``/tanks/10000039/assets/runtime/html5/assets_m6/3dcd844b56ef8636b57a_root_0.png``
  - ``slow`` → ``/tanks/10000039/assets/runtime/html5/assets_m4/863cf34641756e051898_root_0.png``
  - ``slow01`` → ``/tanks/10000039/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``si_leishenr`` → ``/tanks/10000039/assets/runtime/html5/assets_m6/62345cd4e83a1768e54a_root_0.png``
  - ``si_leishenk`` → ``/tanks/10000039/assets/runtime/html5/assets_m6/c46893dd65004a9a93ff_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``normal_bullet_blow02`` → ``assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``buff_leishenb1`` → ``assets/runtime/html5/assets_m6/68bfe46816dff8ded44b_root_0.png``
  - ``buff_leishenb2`` → ``assets/runtime/html5/assets_m6/3dcd844b56ef8636b57a_root_0.png``
  - ``slow`` → ``assets/runtime/html5/assets_m4/863cf34641756e051898_root_0.png``
  - ``slow01`` → ``assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``si_leishenr`` → ``assets/runtime/html5/assets_m6/62345cd4e83a1768e54a_root_0.png``
  - ``si_leishenk`` → ``assets/runtime/html5/assets_m6/c46893dd65004a9a93ff_root_0.png``
- **Unresolved source manifest references:** effect:313202

## Naruto (10000044)

- **Tank folder:** `public/tanks/10000044_Naruto/`
- **Avatar:** `/tanks/10000044_Naruto/assets/source/zh_CN/avatar/micro/xuanwo_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000044_Naruto/assets/source/zh_CN/icon/buff/buff_xuanwo_e.jpg``
  - E: ``/tanks/10000044_Naruto/assets/source/zh_CN/icon/buff/buff_xuanwo_k.jpg``
  - R: ``/tanks/10000044_Naruto/assets/source/zh_CN/icon/buff/buff_xuanwo_r.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: ``/tanks/10000044_Naruto/assets/source/zh_CN/sound/bullet/xuanwo1.mp3``
  - basicImpact: not configured
  - death: ``/tanks/10000044_Naruto/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000044_Naruto/assets/source/zh_CN/sound/bullet/minrenliandan.mp3``
  - e: ``/tanks/10000044_Naruto/assets/source/zh_CN/sound/bullet/shoulijian.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000044_Naruto/assets/source/zh_CN/sound/bullet/xuanwo1.mp3``
  - rProjectile: not configured
- **Game animation clips and atlases:**
  - ``normal_bullet_blow`` → ``/tanks/10000044_Naruto/assets/source/zh_CN/swf/skills/normal_bullet_blow.png``
  - ``si_xuanwo_k01`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m6/401e661a935a0ce5f97a_root_0.png``
  - ``buff_xuanwo_b01`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m6/c60acd56f2c9089efa5a_root_0.png``
  - ``skill_xuanwo_k01`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m6/cef1ddb418f4108f5a63_root_0.png``
  - ``skill_xuanwo_r01`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m6/5c12a2e56f61cdf50018_root_0.png``
  - ``xuanwo_buff`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m6/7cef74c6d8b4de999135_root_0.png``
  - ``yingfenshenjiansu`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m6/3250f64167f43cf695ca_root_0.png``
  - ``buff_xuanwo_r01`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m6/6615ddc7ceed85acc836_root_0.png``
  - ``buff_speed`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m4/a504687bc6778b3118d3_root_0.png``
  - ``slow01`` → ``/tanks/10000044_Naruto/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``xuanwo_buff`` → ``assets/runtime/html5/assets_m6/7cef74c6d8b4de999135_root_0.png``
  - ``skill_xuanwo_k01`` → ``assets/runtime/html5/assets_m6/cef1ddb418f4108f5a63_root_0.png``

## Luffy (10000046)

- **Tank folder:** `public/tanks/10000046_Luffy/`
- **Avatar:** `/tanks/10000046_Luffy/assets/source/zh_CN/avatar/micro/lufei_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000046_Luffy/assets/source/zh_CN/icon/buff/buff_jurenzhiqiang.jpg``
  - E: ``/tanks/10000046_Luffy/assets/source/zh_CN/icon/buff/buff_xiangpijiguanqiang.jpg``
  - R: ``/tanks/10000046_Luffy/assets/source/zh_CN/icon/buff/buff_jurenzhiqiang.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: ``/tanks/10000046_Luffy/assets/source/zh_CN/sound/bullet/jurenzhiqiang.mp3``
  - basicImpact: not configured
  - death: ``/tanks/10000046_Luffy/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000046_Luffy/assets/source/zh_CN/sound/bullet/jurenzhiqiang.mp3``
  - e: ``/tanks/10000046_Luffy/assets/source/zh_CN/sound/bullet/jurenzhiqiang.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000046_Luffy/assets/source/zh_CN/sound/bullet/jurenzhiqiang.mp3``
  - rProjectile: not configured
- **Game animation clips and atlases:**
  - ``fxstart_xiangpijiguanqiang`` → ``/tanks/10000046_Luffy/assets/runtime/html5/assets_m5/14238d86ee593097b087_root_0.png``
  - ``fxstart_xiangpijuquan`` → ``/tanks/10000046_Luffy/assets/runtime/html5/assets_m5/87aa82b44d2628931037_root_0.png``
  - ``protect_time`` → ``/tanks/10000046_Luffy/assets/runtime/html5/assets_m5/6702210bc6c0262e8941_root_0.png``
  - ``normal_bullet_blow`` → ``/tanks/10000046_Luffy/assets/runtime/html5/assets_m4/aecd6b61e8592c32c6cf_root_0.png``
  - ``slow01`` → ``/tanks/10000046_Luffy/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``normal_bullet_blow`` → ``assets/runtime/html5/assets_m4/aecd6b61e8592c32c6cf_root_0.png``
  - ``fxstart_xiangpijuquan`` → ``assets/runtime/html5/assets_m5/87aa82b44d2628931037_root_0.png``
  - ``fxstart_xiangpijiguanqiang`` → ``assets/runtime/html5/assets_m5/14238d86ee593097b087_root_0.png``

## Kakashi (10000055)

- **Tank folder:** `public/tanks/10000055_Kakashi/`
- **Avatar:** `/tanks/10000055_Kakashi/assets/source/zh_CN/avatar/micro/kakaxi_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000055_Kakashi/assets/source/zh_CN/icon/buff/buff_wanhuatong011.jpg``
  - E: ``/tanks/10000055_Kakashi/assets/source/zh_CN/icon/buff/buff_fuzhirenzhe_k.jpg``
  - R: ``/tanks/10000055_Kakashi/assets/source/zh_CN/icon/buff/buff_leiqie.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: ``/tanks/10000055_Kakashi/assets/source/zh_CN/sound/bullet/xuanwo1.mp3``
  - basicImpact: ``/tanks/10000055_Kakashi/assets/source/zh_CN/sound/bullet/routibaozha2.mp3``
  - death: ``/tanks/10000055_Kakashi/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000055_Kakashi/assets/source/zh_CN/sound/bullet/xuanwo1.mp3``
  - e: ``/tanks/10000055_Kakashi/assets/source/zh_CN/sound/bullet/zhuge_e_03.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000055_Kakashi/assets/source/zh_CN/sound/bullet/kakaxi2.mp3``
  - rProjectile: ``/tanks/10000055_Kakashi/assets/source/zh_CN/sound/bullet/kakaxi4.mp3``
- **Game animation clips and atlases:**
  - ``buff_leiqie`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/27d8b914dfc0b2e07ff9_root_0.png``
  - ``buff_tishenshu`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/cff2733835c5176dfb83_root_0.png``
  - ``buff_xielunyan`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/601eddaab124c69e0a68_root_0.png``
  - ``protect_time`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/6702210bc6c0262e8941_root_0.png``
  - ``si_fuzhirenzhe_k01`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/38909234b4d5789df309_root_0.png``
  - ``si_fuzhirenzhe_k02`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/832f66afa24dbbc419cc_root_0.png``
  - ``si_fuzhirenzhe_k03`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/ab5c5e7ceb87081037d2_root_0.png``
  - ``si_fuzhirenzhe_r01`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/e2ed333cb6fc6aa595df_root_0.png``
  - ``si_fuzhirenzhe_r02`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/0efafdcaaff3826e7509_root_0.png``
  - ``fxstart_tishenshu`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/cecd060a608d3ee21efc_root_0.png``
  - ``fxstart_xielunyan`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/eace551f4fb15cee86ae_root_0.png``
  - ``leiqie`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m5/33b7356783ec8e32a9ce_root_0.png``
  - ``normal_bullet_blow02`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``slow01`` → ``/tanks/10000055_Kakashi/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``normal_bullet_blow02`` → ``assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``fxstart_xielunyan`` → ``assets/runtime/html5/assets_m5/eace551f4fb15cee86ae_root_0.png``
- **Unresolved source manifest references:** effect:470402, zh_CN/sound/tank/hitbody.mp3

## Apocalypse (10000072)

- **Tank folder:** `public/tanks/10000072/`
- **Avatar:** `/tanks/10000072/assets/source/zh_CN/avatar/micro/tianqi_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000072/assets/source/zh_CN/icon/buff/buff_tianqi01.jpg``
  - E: ``/tanks/10000072/assets/source/zh_CN/icon/buff/buff_tianqi02.jpg``
  - R: ``/tanks/10000072/assets/source/zh_CN/tank/bullet/bullet_tianqi03.png``
- **Game sound mapping (`catalogData.ts`):**
  - basic: ``/tanks/10000072/assets/source/zh_CN/sound/bullet/tianqi_p.mp3``
  - basicImpact: not configured
  - death: ``/tanks/10000072/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000072/assets/source/zh_CN/sound/bullet/tianqi_e.mp3``
  - e: ``/tanks/10000072/assets/source/zh_CN/sound/bullet/tianqi_k_01.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000072/assets/source/zh_CN/sound/bullet/tianqi_p.mp3``
  - rProjectile: not configured
- **Game animation clips and atlases:**
  - ``tianqi03_blow`` → ``/tanks/10000072/assets/runtime/html5/assets_m5/01a2d0cacdffcad0d3e2_root_0.png``
  - ``skill_tianqi01`` → ``/tanks/10000072/assets/runtime/html5/assets_m5/7a4469da7c48d489aba0_root_0.png``
  - ``tianqi02_blow`` → ``/tanks/10000072/assets/runtime/html5/assets_m5/7237a0d2271fadb42421_root_0.png``
  - ``skill_tianqi02`` → ``/tanks/10000072/assets/runtime/html5/assets_m5/c76615ff3dad17f0ccf9_root_0.png``
  - ``skill_tianqi03`` → ``/tanks/10000072/assets/runtime/html5/assets_m5/4c2a08dc85e50a07d671_root_0.png``
  - ``buff_tianqi01`` → ``/tanks/10000072/assets/runtime/html5/assets_m5/d3faa508981b62425f7e_root_0.png``
  - ``buff_tianqi03`` → ``/tanks/10000072/assets/runtime/html5/assets_m5/ff370ed465f5fae1cad5_root_0.png``
  - ``slow`` → ``/tanks/10000072/assets/runtime/html5/assets_m4/863cf34641756e051898_root_0.png``
  - ``slow01`` → ``/tanks/10000072/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``si_tianqi01_blow`` → ``/tanks/10000072/assets/runtime/html5/assets_m5/3a5ad8df9360ae1643f6_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``tianqi03_blow`` → ``assets/runtime/html5/assets_m5/01a2d0cacdffcad0d3e2_root_0.png``
  - ``skill_tianqi01`` → ``assets/runtime/html5/assets_m5/7a4469da7c48d489aba0_root_0.png``
  - ``tianqi02_blow`` → ``assets/runtime/html5/assets_m5/7237a0d2271fadb42421_root_0.png``
  - ``skill_tianqi02`` → ``assets/runtime/html5/assets_m5/c76615ff3dad17f0ccf9_root_0.png``
  - ``skill_tianqi03`` → ``assets/runtime/html5/assets_m5/4c2a08dc85e50a07d671_root_0.png``
  - ``buff_tianqi01`` → ``assets/runtime/html5/assets_m5/d3faa508981b62425f7e_root_0.png``
  - ``buff_tianqi03`` → ``assets/runtime/html5/assets_m5/ff370ed465f5fae1cad5_root_0.png``
  - ``slow`` → ``assets/runtime/html5/assets_m4/863cf34641756e051898_root_0.png``
  - ``slow01`` → ``assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``si_tianqi01_blow`` → ``assets/runtime/html5/assets_m5/3a5ad8df9360ae1643f6_root_0.png``
- **Unresolved source manifest references:** effect:346205, effect:346510, effect:617205, effect:617510

## Zoro (10000077)

- **Tank folder:** `public/tanks/10000077/`
- **Avatar:** `/tanks/10000077/assets/source/zh_CN/avatar/micro/suolong_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000077/assets/source/zh_CN/icon/buff/buff_suolong01.jpg``
  - E: ``/tanks/10000077/assets/source/zh_CN/icon/buff/buff_suolong03.jpg``
  - R: ``/tanks/10000077/assets/source/zh_CN/icon/buff/buff_suolong01_pf02.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: ``/tanks/10000077/assets/source/zh_CN/sound/bullet/suolong_p_01.mp3``
  - basicImpact: ``/tanks/10000077/assets/source/zh_CN/sound/bullet/blow/suolong_p_02.mp3``
  - death: ``/tanks/10000077/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000077/assets/source/zh_CN/sound/bullet/suolong_e.mp3``
  - e: ``/tanks/10000077/assets/source/zh_CN/sound/bullet/suolong_k.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000077/assets/source/zh_CN/sound/bullet/suolong_r_01.mp3``
  - rProjectile: ``/tanks/10000077/assets/source/zh_CN/sound/bullet/suolong_r_02.mp3``
- **Game animation clips and atlases:**
  - ``skill_suolong01`` → ``/tanks/10000077/assets/runtime/html5/assets_m5/9a9c300bf8b0b0442093_root_0.png``
  - ``skill_suolong02`` → ``/tanks/10000077/assets/runtime/html5/assets_m5/150a47279da177ea25d9_root_0.png``
  - ``skill_suolong03`` → ``/tanks/10000077/assets/runtime/html5/assets_m5/46130edbee3aed984ab8_root_0.png``
  - ``skill_suolong04`` → ``/tanks/10000077/assets/runtime/html5/assets_m5/51ae92ecc6ebad6ea09d_root_0.png``
  - ``skill_suolong05`` → ``/tanks/10000077/assets/runtime/html5/assets_m5/09e14dd2e777efa4c3fe_root_0.png``
  - ``buff_suolong01`` → ``/tanks/10000077/assets/runtime/html5/assets_m5/e533c2cf38338ad56623_root_0.png``
  - ``normal_bullet_blow`` → ``/tanks/10000077/assets/runtime/html5/assets_m4/aecd6b61e8592c32c6cf_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``skill_suolong01`` → ``assets/runtime/html5/assets_m5/9a9c300bf8b0b0442093_root_0.png``
  - ``skill_suolong02`` → ``assets/runtime/html5/assets_m5/150a47279da177ea25d9_root_0.png``
  - ``skill_suolong03`` → ``assets/runtime/html5/assets_m5/46130edbee3aed984ab8_root_0.png``
  - ``skill_suolong04`` → ``assets/runtime/html5/assets_m5/51ae92ecc6ebad6ea09d_root_0.png``
  - ``skill_suolong05`` → ``assets/runtime/html5/assets_m5/09e14dd2e777efa4c3fe_root_0.png``
  - ``buff_suolong01`` → ``assets/runtime/html5/assets_m5/e533c2cf38338ad56623_root_0.png``
  - ``normal_bullet_blow`` → ``assets/runtime/html5/assets_m4/aecd6b61e8592c32c6cf_root_0.png``
- **Unresolved source manifest references:** skill:351601, skill:468601, skill:467601

## Doraemon (10000080)

- **Tank folder:** `public/tanks/10000080_Doraemon/`
- **Avatar:** `/tanks/10000080_Doraemon/assets/source/zh_CN/avatar/micro/lanpangzi_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000080_Doraemon/assets/source/zh_CN/icon/buff/buff_lanpangzi02.jpg``
  - E: ``/tanks/10000080_Doraemon/assets/source/zh_CN/icon/buff/buff_lanpangzi03.jpg``
  - R: ``/tanks/10000080_Doraemon/assets/source/zh_CN/icon/buff/buff_lanpangzi01.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: not configured
  - basicImpact: not configured
  - death: ``/tanks/10000080_Doraemon/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000080_Doraemon/assets/source/zh_CN/sound/bullet/Doraemon_Q.mp3``
  - e: ``/tanks/10000080_Doraemon/assets/source/zh_CN/sound/bullet/Doraemon_E.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000080_Doraemon/assets/source/zh_CN/sound/bullet/Doraemon_R.mp3``
  - rProjectile: not configured
- **Game animation clips and atlases:**
  - ``si_lanpangzi01`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m5/ac49c4f718afa15e55a4_root_0.png``
  - ``si_lanpangzi02`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m5/ea8a52b917025a983565_root_0.png``
  - ``si_lanpangzi021`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m5/6bbff204dbd1f7148990_root_0.png``
  - ``buff_lanpangzi01`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m5/9187ea1aada697f3b270_root_0.png``
  - ``buff_lanpangzi_b`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m5/1286bd3049c2e8d3f773_root_0.png``
  - ``lanpangzi_bullet_blow`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m5/add54531841740860cc4_root_0.png``
  - ``normal_bullet_blow02`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``slow01`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``buff_chenmo`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m4/f16bdb3e1cc07df7da0e_root_0.png``
  - ``si_lanpangzi022`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m5/bedcfb7102cc424d6511_root_0.png``
  - ``si_lanpangzi022_beam`` → ``/tanks/10000080_Doraemon/assets/runtime/html5/assets_m5/bedcfb7102cc424d6511_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``normal_bullet_blow02`` → ``assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``lanpangzi_bullet_blow`` → ``assets/runtime/html5/assets_m5/add54531841740860cc4_root_0.png``
- **Unresolved source manifest references:** prop:354302, prop:481302, prop:482302

## Sasuke (10000093)

- **Tank folder:** `public/tanks/10000093_Sasuke/`
- **Avatar:** `/tanks/10000093_Sasuke/assets/source/zh_CN/avatar/micro/zuozhu_small.png`
- **Skill icons:**
  - Q: ``/tanks/10000093_Sasuke/assets/source/zh_CN/icon/buff/buff_zuozhu03.jpg``
  - E: ``/tanks/10000093_Sasuke/assets/source/zh_CN/icon/buff/buff_zuozhu04.jpg``
  - R: ``/tanks/10000093_Sasuke/assets/source/zh_CN/icon/buff/buff_zuozhu05.jpg``
- **Game sound mapping (`catalogData.ts`):**
  - basic: not configured
  - basicImpact: not configured
  - death: ``/tanks/10000093_Sasuke/assets/source/zh_CN/sound/death/deadtank2.mp3``
  - q: ``/tanks/10000093_Sasuke/assets/source/zh_CN/sound/bullet/sasuke_Q.mp3``
  - e: ``/tanks/10000093_Sasuke/assets/source/zh_CN/sound/bullet/sasuke_E.mp3``
  - eBuff: not configured
  - r: ``/tanks/10000093_Sasuke/assets/source/zh_CN/sound/bullet/sasuke_R1.mp3``
  - rProjectile: ``/tanks/10000093_Sasuke/assets/source/zh_CN/sound/bullet/sasuke_R2.mp3``
- **Game animation clips and atlases:**
  - ``skill_zuozhu02`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m4/f2b8c7d9b1d1f01f58ef_root_0.png``
  - ``skill_zuozhu05`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m4/3f5bd001be61a8f3a038_root_0.png``
  - ``skill_zuozhu06`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m4/a696788668b0ad9e75f8_root_0.png``
  - ``si_zuozhu01`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/3858f4b9d816ac9799a2_root_0.png``
  - ``buff_zuozhu`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/6fa5d1b380d6c2fd626a_root_0.png``
  - ``buff_zuozhu01`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/6d3138c10bb43d6c8fe3_root_0.png``
  - ``buff_zuozhu02`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/011627303c749f14d010_root_0.png``
  - ``normal_bullet_blow02`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``buff_speed`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m4/a504687bc6778b3118d3_root_0.png``
  - ``slow01`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m4/ec7614714366642c71d7_root_0.png``
  - ``buff_zuozhu5`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/e749ec6232646c63a9ce_root_0.png``
  - ``buff_zuozhu05`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/7b91c8a26324f319fa73_root_0.png``
  - ``buff_zuozhu6`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m4/837bc1a359b8054964bf_root_0.png``
  - ``buff_zuozhu04`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/78f26a34d0d0c7a1d30e_root_0.png``
  - ``buff_zuozhu06`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/c0eaed47b7146dde59ac_root_0.png``
  - ``buff_zuozhu03`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m5/ef5d7f4f1d6427ecabd9_root_0.png``
  - ``skill_zuozhu01`` → ``/tanks/10000093_Sasuke/assets/runtime/html5/assets_m4/bcaff5840e271367dad7_root_0.png``
- **Full extracted source animation catalog:** `animation_catalog.json`
  - ``normal_bullet_blow02`` → ``assets/runtime/html5/assets_m4/616537436f486c458a3a_root_0.png``
  - ``skill_zuozhu01`` → ``assets/runtime/html5/assets_m4/bcaff5840e271367dad7_root_0.png``
  - ``skill_zuozhu06`` → ``assets/runtime/html5/assets_m4/a696788668b0ad9e75f8_root_0.png``
  - ``buff_zuozhu01`` → ``assets/runtime/html5/assets_m5/6d3138c10bb43d6c8fe3_root_0.png``
- **Unresolved source manifest references:** buff:368331, buff:368333, skill:368420

## Sound gaps recorded in source

- Empty sound entries above mean the current game catalog does not map a standalone sound file for that action; no substitute sound has been assigned.
- Kakashi's native manifest references `zh_CN/sound/tank/hitbody.mp3`, which is absent from the source tree. The only matching filename found in the original resource tree is `www/rez/zh_CN/sound/death/hitbody.mp3`; it has a different logical path and is left unlinked.

## Animation sprite for character:
- Thêm animate của 2 nhân vật kakashi và naruto vào game, source tại ..\public\character_animate

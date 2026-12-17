import type { HeroId, TankId } from './catalog';
import { HERO_TO_TANK_ID, TANK_CATALOG } from './catalog';

export type AttackSchool = 'physical' | 'energy';

export interface HeroSkillUiSpec {
  key: 'Q' | 'E' | 'R';
  nativeId?: number;
  name: string;
  shortName: string;
  cooldownLabel: string;
  cost: number;
  costLabel: string;
  color: string;
  iconUrl?: string;
  description: string;
  maxCharges?: number;
}

export interface HeroSpec {
  id: HeroId;
  tankId?: TankId;
  name: string;
  title: string;
  subtitle: string;
  role: 'marksman' | 'fighter' | 'mage';
  roleLabel: string;
  nativeModule: string;
  attackSchool: AttackSchool;
  color: string;
  accent: string;
  avatarUrl?: string;
  baseHp: number;
  baseMana: number;
  baseAd: number;
  baseAp: number;
  speed: number;
  radius: number;
  attackRange: number;
  attackCooldown: number;
  passiveName: string;
  passiveSummary: string;
  introBark: string;
  killBark: string;
  skills: {
    q: HeroSkillUiSpec;
    e: HeroSkillUiSpec;
    r: HeroSkillUiSpec;
  };
}

export const HERO_REGISTRY: Record<HeroId, HeroSpec> = {
  zoro: {
    id: 'zoro',
    tankId: '10000077',
    name: 'Zoro',
    title: 'Đệ Nhất Kiếm Hào · Tam Đao Lưu',
    subtitle: 'Tank ID 10000077 · zoro_actions',
    role: 'fighter',
    roleLabel: 'Đấu Sĩ · Vật Lý',
    nativeModule: 'zoro_actions',
    attackSchool: 'physical',
    color: '#2f754d',
    accent: '#4ade80',
    avatarUrl: TANK_CATALOG['10000077'].avatarUrl,
    baseHp: 740,
    baseMana: 420,
    baseAd: 64,
    baseAp: 25,
    speed: 230,
    radius: 22,
    attackRange: 336,
    attackCooldown: 0.8,
    passiveName: 'Dấu Ấn Ác Quỷ (351112)',
    passiveSummary:
      'Kỹ năng gắn Dấu Quỷ 3s: đòn chém cận chiến trúng hồi 25% AD và giảm 0.5s hồi chiêu; hạ mục tiêu có dấu hồi ngay Q.',
    introBark: 'Tam Đao Lưu đã xuất kiếm! Không kẻ nào cản bước Đệ Nhất Kiếm Hào.',
    killBark: 'Nhát kiếm này vẫn chưa phải giới hạn của Tam Đao Lưu!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 351201,
        name: 'Nhất Thiểm (351201)',
        shortName: 'Nhất Thiểm',
        cooldownLabel: '10s',
        cost: 45,
        costLabel: '45 MP',
        color: '#4ade80',
        iconUrl: '/tanks/10000077/assets/source/zh_CN/icon/buff/buff_suolong01.jpg',
        description:
          'Trễ 50ms rồi dịch chuyển tối đa 456, chém dải dài 432 gây 207% AD, làm chậm & cường hóa 3 đòn chém diện rộng.',
      },
      e: {
        key: 'E',
        nativeId: 351301,
        name: 'Tam Thiên Thế Giới (351301)',
        shortName: 'Phiền Não',
        cooldownLabel: '1.5s · 3 lần',
        cost: 35,
        costLabel: '35 MP',
        color: '#22d3ee',
        iconUrl: '/tanks/10000077/assets/source/zh_CN/icon/buff/buff_suolong03.jpg',
        maxCharges: 3,
        description:
          '3 tích trữ (hồi 10s/lần). Bắn kiếm khí xuyên tường tầm 480: 322% AD + 5% HP mất sát thương chuẩn, chậm 50%.',
      },
      r: {
        key: 'R',
        nativeId: 351401,
        iconUrl: '/tanks/10000077/assets/source/zh_CN/icon/buff/buff_suolong01_pf02.jpg',
        name: 'Cửu Thuật Kiếm (351401)',
        shortName: 'Phản Kiếm',
        cooldownLabel: '10s',
        cost: 60,
        costLabel: '60 MP',
        color: '#fbbf24',
        description:
          'Vào thế đỡ đạn 2s: chặn đạn địch để tích lượt phản kích (150% AD xuyên tường, ấn R hoặc Chuột Phải để bắn).',
      },
    },
  },
  apocalypse: {
    id: 'apocalypse',
    tankId: '10000072',
    name: 'Apocalypse',
    title: 'Pháo Đài Khải Huyền · Liên Xạ',
    subtitle: 'Tank ID 10000072 · apocalypse_actions',
    role: 'marksman',
    roleLabel: 'Xạ Thủ · Vật Lý',
    nativeModule: 'apocalypse_actions',
    attackSchool: 'physical',
    color: '#376f77',
    accent: '#e58253',
    avatarUrl: TANK_CATALOG['10000072'].avatarUrl,
    baseHp: 680,
    baseMana: 420,
    baseAd: 58,
    baseAp: 20,
    speed: 225,
    radius: 22,
    attackRange: 580,
    attackCooldown: 0.75,
    passiveName: 'Kiên Nghị & Bắn Nhanh',
    passiveSummary:
      'Đánh thường 150% AD; mỗi 3s hoặc sau Q/E/R bắn loạt 3 viên. Dưới 50% HP (30s CD): giải khống chế, hồi 10% + 4%/s (5s).',
    introBark: 'Hệ thống nạp đạn Khải Huyền sẵn sàng — quét sạch chiến trường!',
    killBark: 'Mục tiêu đã bị oanh kích tan tác!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 346201,
        iconUrl: '/tanks/10000072/assets/source/zh_CN/icon/buff/buff_tianqi01.jpg',
        name: 'Chấn Động Oanh Kích (346201)',
        shortName: 'Oanh Kích',
        cooldownLabel: '6s',
        cost: 40,
        costLabel: '40 MP',
        color: '#f97316',
        description:
          'Trễ 0.1s oanh kích đường thẳng 480x72 gây 150% AD, tăng 50% tốc chạy trong 2s & nạp 2 lần Liên Xạ.',
      },
      e: {
        key: 'E',
        nativeId: 346301,
        iconUrl: '/tanks/10000072/assets/source/zh_CN/icon/buff/buff_tianqi02.jpg',
        name: 'Phi Đạn Bạo Phá (346301)',
        shortName: 'Phi Đạn',
        cooldownLabel: '25s',
        cost: 65,
        costLabel: '65 MP',
        color: '#ef4444',
        description:
          'Bắn tên lửa xuyên tường tầm 840: nổ bán kính 120 tại địch đầu tiên gây 203%–518% AD theo quãng bay + choáng 0.5s.',
      },
      r: {
        key: 'R',
        nativeId: 346401,
        iconUrl: '/tanks/10000072/assets/source/zh_CN/tank/bullet/bullet_tianqi03.png',
        name: 'Bách Phát Bách Trúng (346401)',
        shortName: 'Tản Xạ',
        cooldownLabel: '8s',
        cost: 75,
        costLabel: '75 MP',
        color: '#fbbf24',
        description:
          'Đẩy lùi địch trong quạt 30° tầm 168 ra 240 và bắn 5 đạn (160% AD/viên, tối đa 250% lên 1 mục tiêu), làm chậm 50% 2s.',
      },
    },
  },
  chopper: {
    id: 'chopper',
    tankId: '10000029',
    name: 'Chopper',
    title: 'Bác Sĩ Tuần Lộc · Hộ Vệ Năng Lượng',
    subtitle: 'Tank ID 10000029 · chopper_actions',
    role: 'mage',
    roleLabel: 'Hỗ Trợ · Năng Lượng',
    nativeModule: 'chopper_actions',
    attackSchool: 'energy',
    color: '#8a6337',
    accent: '#8bcf76',
    avatarUrl: TANK_CATALOG['10000029'].avatarUrl,
    baseHp: 700,
    baseMana: 460,
    baseAd: 34,
    baseAp: 58,
    speed: 222,
    radius: 22,
    attackRange: 480,
    attackCooldown: 0.8,
    passiveName: 'Khiên Kẹo Bông (304111)',
    passiveSummary:
      'Vào trận có khiên bằng 25% HP tối đa; khi vỡ, tự phục hồi khiên sau 15 giây.',
    introBark: 'Đừng lo! Ta sẽ chữa trị đồng đội và thổi bay kẻ địch!',
    killBark: 'Lộc Lộc Ba phát huy uy lực tối đa!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 304201,
        iconUrl: '/tanks/10000029/assets/source/zh_CN/icon/buff/buff_xiaolimao03.jpg',
        name: 'Hồi Phục Đồng Đội (304201)',
        shortName: 'Trị Liệu',
        cooldownLabel: '6s',
        cost: 45,
        costLabel: '45 MP',
        color: '#4ade80',
        description:
          'Hồi cho đồng đội gần con trỏ (hoặc bản thân) trong tầm 480 lượng máu 260% AP và tăng 50% tốc chạy 3s.',
      },
      e: {
        key: 'E',
        nativeId: 304301,
        iconUrl: '/tanks/10000029/assets/source/zh_CN/icon/buff/buff_xiaolimao02.jpg',
        name: 'Hào Quang Bảo Hộ (304301)',
        shortName: 'Hào Quang',
        cooldownLabel: '25s (sau 6s)',
        cost: 70,
        costLabel: '70 MP',
        color: '#8bcf76',
        description:
          'Bật hào quang 6s (tầm 300): mỗi 0.5s hồi 70% AP cho đồng minh; bản thân giảm 50% sát thương & tăng 50% tốc chạy.',
      },
      r: {
        key: 'R',
        nativeId: 304401,
        iconUrl: '/tanks/10000029/assets/source/zh_CN/icon/buff/buff_xiaolimao01.jpg',
        name: 'Lộc Lộc Ba (304401)',
        shortName: 'Sóng Đẩy',
        cooldownLabel: '4s · 2 lần',
        cost: 55,
        costLabel: '55 MP',
        color: '#34d399',
        maxCharges: 2,
        description:
          '2 tích trữ (hồi 8s/lần). Sóng năng lượng tầm 600 xuyên mục tiêu gây 226% AP, chậm 40% 2s & đẩy lùi 240.',
      },
    },
  },
  panda: {
    id: 'panda',
    tankId: '10000003',
    name: 'Panda',
    title: 'Kung Fu Gấu Trúc · Đại Hiệp Mê Tung',
    subtitle: 'Tank ID 10000003 · panda_actions',
    role: 'fighter',
    roleLabel: 'Đấu Sĩ · Hút Máu',
    nativeModule: 'panda_actions',
    attackSchool: 'physical',
    color: '#315c86',
    accent: '#e3a85d',
    avatarUrl: TANK_CATALOG['10000003'].avatarUrl,
    baseHp: 780,
    baseMana: 420,
    baseAd: 62,
    baseAp: 20,
    speed: 228,
    radius: 22,
    attackRange: 336,
    attackCooldown: 0.8,
    passiveName: 'Bánh Bao Hồi Phục (301100)',
    passiveSummary: 'Mỗi đòn cận chiến đánh thường trúng đích hồi 1.5% HP tối đa.',
    introBark: 'Màn thầu nóng hổi và Kung Fu Mê Tung đã sẵn sàng nhập cuộc!',
    killBark: 'Tâm tĩnh như nước, chiêu thức dứt khoát!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 301201,
        iconUrl: '/tanks/10000003/assets/source/zh_CN/icon/buff/buff_xiongmao02.jpg',
        name: 'Tĩnh Tâm Như Nước (301201)',
        shortName: 'Tĩnh Tâm',
        cooldownLabel: '8s',
        cost: 45,
        costLabel: '45 MP',
        color: '#38bdf8',
        description:
          'Dùng được khi bị choáng! Giải khống chế, nhận khiên 15% HP (4s), kéo địch trong 192 về 72, choáng 0.5s & gây 157% AD.',
      },
      e: {
        key: 'E',
        nativeId: 301301,
        iconUrl: '/tanks/10000003/assets/source/zh_CN/icon/buff/buff_xiongmao03.jpg',
        name: 'Mê Tung Đại Hiệp (301301)',
        shortName: 'Mê Tung',
        cooldownLabel: '20s (sau 5s)',
        cost: 60,
        costLabel: '60 MP',
        color: '#f59e0b',
        description:
          'Áp sát địch trong 336 gây 233% AD (100% hút máu), bật hào quang 5s: mỗi 0.25s gây 25% AD + hút máu + chậm 50%; phản 50% AP khi trúng đòn năng lượng.',
      },
      r: {
        key: 'R',
        nativeId: 301401,
        iconUrl: '/tanks/10000003/assets/source/zh_CN/icon/buff/buff_xiongmao04.jpg',
        name: 'Dã Tính Lăn Lộn (301401)',
        shortName: 'Lăn Tròn',
        cooldownLabel: '6s',
        cost: 70,
        costLabel: '70 MP',
        color: '#fb923c',
        description:
          'Lăn 336 với tốc độ 720 qua địch: gây 171% AD, choáng 1s và làm chậm 50% trong 2s.',
      },
    },
  },
  thor: {
    id: 'thor',
    tankId: '10000039',
    name: 'Thor',
    title: 'Lôi Thần Asgard · Sấm Sét Hủy Diệt',
    subtitle: 'Tank ID 10000039 · thor_actions',
    role: 'mage',
    roleLabel: 'Pháp Sư · Năng Lượng',
    nativeModule: 'thor_actions',
    attackSchool: 'energy',
    color: '#315c86',
    accent: '#60a5fa',
    avatarUrl: TANK_CATALOG['10000039'].avatarUrl,
    baseHp: 650,
    baseMana: 480,
    baseAd: 34,
    baseAp: 60,
    speed: 224,
    radius: 22,
    attackRange: 480,
    attackCooldown: 0.8,
    passiveName: 'Dấu Ấn Lôi Thần (313101)',
    passiveSummary:
      'Kỹ năng Q/E/R trúng máu gây thêm 3% HP tối đa sát thương chuẩn & tích dấu (4s); đủ 3 dấu làm choáng 1.5s và miễn dấu 3s.',
    introBark: 'Sức mạnh Mjolnir hội tụ — cơn thịnh nộ của Lôi Thần giáng xuống!',
    killBark: 'Không kẻ nào chịu nổi ba tầng Lôi Ấn!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 313201,
        iconUrl: '/tanks/10000039/assets/source/zh_CN/icon/buff/buff_leishenb1.jpg',
        name: 'Xích Lôi (313201)',
        shortName: 'Xích Lôi',
        cooldownLabel: '3s · 2 lần',
        cost: 35,
        costLabel: '35 MP',
        color: '#38bdf8',
        maxCharges: 2,
        description:
          '2 tích trữ (hồi 6s/lần). Tia sét bám mục tiêu tầm 600 gây 193% AP, nảy tối đa 5 địch trong 336 (giảm 25%/lần nảy).',
      },
      e: {
        key: 'E',
        nativeId: 313301,
        iconUrl: '/tanks/10000039/assets/source/zh_CN/icon/buff/buff_leishenk.jpg',
        name: 'Búa Sét (313301)',
        shortName: 'Búa Sét',
        cooldownLabel: '25s',
        cost: 70,
        costLabel: '70 MP',
        color: '#818cf8',
        description:
          'Trễ 0.15s ném búa tầm 720: nổ 170% AP bán kính 192 & để lại trường sét 4s (tồn tại cả khi chết), giật 4 lần x 85% AP + chậm 50%.',
      },
      r: {
        key: 'R',
        nativeId: 313401,
        iconUrl: '/tanks/10000039/assets/source/zh_CN/icon/buff/buff_leishenr.jpg',
        name: 'Thiên Lôi (313401)',
        shortName: 'Thiên Lôi',
        cooldownLabel: '8s',
        cost: 80,
        costLabel: '80 MP',
        color: '#fbbf24',
        description:
          'Đánh dấu vị trí trong tầm 600, sau 0.6s sét đánh bán kính 120 gây 229% AP năng lượng + choáng 1s.',
      },
    },
  },
  naruto: {
    id: 'naruto',
    tankId: '10000044',
    name: 'Naruto',
    title: 'Cửu Vĩ Nhẫn Giả · Tiên Nhân Thuật',
    subtitle: 'Tank ID 10000044 · naruto_actions',
    role: 'fighter',
    roleLabel: 'Sát Thủ · Cận Chiến',
    nativeModule: 'naruto_actions',
    attackSchool: 'physical',
    color: '#c2410c',
    accent: '#f97316',
    avatarUrl: TANK_CATALOG['10000044'].avatarUrl,
    baseHp: 625,
    baseMana: 100,
    baseAd: 68,
    baseAp: 20,
    speed: 225,
    radius: 18,
    attackRange: 114,
    attackCooldown: 0.7,
    passiveName: 'Chakra & Cửu Vĩ Cuồng Nộ',
    passiveSummary:
      'Mỗi 3s hồi +10 MP. Đòn thường hút 5 MP, giảm 5% hồi chiêu còn lại và đánh dấu Phân Thân (4 cộng dồn nổ 10% Máu tối đa chuẩn + chậm 50%). Hạ gục hồi +50 MP & kích hoạt Cửu Vĩ 6s (150% sát thương & 50% hút máu).',
    introBark: 'Đừng bao giờ bỏ cuộc! Đó chính là nhẫn đạo của ta — Dattebayo!',
    killBark: 'Rasengan! Sức mạnh của Cửu Vĩ chưa dừng lại đâu!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 318201,
        iconUrl: '/tanks/10000044_Naruto/assets/source/zh_CN/icon/buff/buff_xuanwo_e.jpg',
        name: 'Phân Thân Tứ Liên Đạn (318201)',
        shortName: 'Liên Đạn',
        cooldownLabel: '5s',
        cost: 25,
        costLabel: '25 MP',
        color: '#f59e0b',
        description:
          'Cường hóa 4 đòn thường kế tiếp bắn liên đạn xuyên mục tiêu & địa hình, sát thương tăng theo cự ly (75%→175% công).',
      },
      e: {
        key: 'E',
        nativeId: 318301,
        iconUrl: '/tanks/10000044_Naruto/assets/source/zh_CN/icon/buff/buff_xuanwo_k.jpg',
        name: 'Loa Toàn Phong Kiếm (318301)',
        shortName: 'Phong Kiếm',
        cooldownLabel: '25s',
        cost: 50,
        costLabel: '50 MP',
        color: '#fb923c',
        description:
          'Vận 0.5s ném Rasenshuriken xuyên tường (choáng ngắt chiêu hoàn 5s): nổ 350% công & xoáy 4s (8×50% + Ấn 1.5x).',
      },
      r: {
        key: 'R',
        nativeId: 318401,
        iconUrl: '/tanks/10000044_Naruto/assets/source/zh_CN/icon/buff/buff_xuanwo_r.jpg',
        name: 'Loa Toàn Hoàn (318401)',
        shortName: 'Rasengan',
        cooldownLabel: '8s',
        cost: 25,
        costLabel: '25 MP',
        color: '#facc15',
        description:
          'Lao tới 480, chạm địch nổ Rasengan 196% công bán kính 144, kéo vào tâm, choáng 0.6s, hồi 25 MP, +35% tốc 2s & lộn về 240.',
      },
    },
  },
  kakashi: {
    id: 'kakashi',
    tankId: '10000055',
    name: 'Kakashi',
    title: 'Copy Ninja · Mangekyou Sharingan',
    subtitle: 'Tank ID 10000055 · kakashi_actions',
    role: 'fighter',
    roleLabel: 'Sát Thủ · Cận Chiến',
    nativeModule: 'kakashi_actions',
    attackSchool: 'energy',
    color: '#1e3a8a',
    accent: '#38bdf8',
    avatarUrl: TANK_CATALOG['10000055'].avatarUrl,
    baseHp: 440,
    baseMana: 150,
    baseAd: 24,
    baseAp: 44,
    speed: 228,
    radius: 18,
    attackRange: 114,
    attackCooldown: 0.7,
    passiveName: 'Ấn Ký Thần Uy · Lôi Độn · Thế Thân',
    passiveSummary:
      'Dùng Chakra tối đa 150, hồi +5/giây. Skill trúng đích gây thêm (50%×Công) ST Thực, hồi +10 Chakra & cộng 1 tầng Ấn Ký Thần Uy (+5% Công/tầng trong 5s, tối đa 5 tầng). Sau mỗi skill, đòn thường hóa Lôi Độn Thuật: dịch chuyển đến điểm chỉ định, giáng sét gây (100%×Công) ST Thực & tê liệt 0.25s. Nhận đòn chí tử (hồi 30s): Thế Thân giữ 1 HP, để cọc gỗ, ẩn thân 2.5s (0.5s đầu vô địch) & +50% tốc chạy.',
    introBark: 'Ta là Copy Ninja Hatake Kakashi — ngàn nhẫn thuật đều nằm trong con mắt này!',
    killBark: 'Raikiri! Đừng bao giờ xem thường sức mạnh của Sharingan.',
    skills: {
      q: {
        key: 'Q',
        nativeId: 330201,
        iconUrl: '/tanks/10000055_Kakashi/assets/source/zh_CN/icon/buff/buff_wanhuatong011.jpg',
        name: 'Bí Nhẫn Đồng Thuật (330201)',
        shortName: 'Đồng Thuật',
        cooldownLabel: '7s',
        cost: 10,
        costLabel: '10 MP',
        color: '#ef4444',
        description:
          'Dùng mắt sao chép skill E của mục tiêu ở gần (tầm 420) làm skill của mình; khi Bí Nhẫn Đồng Thuật đang CD vẫn có thể tung skill đã sao chép (0 MP). Phải có mục tiêu trong tầm mới sao chép được; nếu chưa dùng, skill sao chép tồn tại đến khi thi triển mới quay về Bí Nhẫn Đồng Thuật.',
      },
      e: {
        key: 'E',
        nativeId: 330301,
        iconUrl: '/tanks/10000055_Kakashi/assets/source/zh_CN/icon/buff/buff_fuzhirenzhe_k.jpg',
        name: 'Không Gian Thần Uy (330301)',
        shortName: 'Kamui',
        cooldownLabel: '30s',
        cost: 75,
        costLabel: '75 MP',
        color: '#818cf8',
        description:
          'Sau trễ ngắn tạo không gian Kamui quanh bản thân bán kính 192 trong 3s: mọi mục tiêu bên trong (cả phe ta) bị ngưng đọng, gần như miễn dịch ST Vật Lý & Năng Lượng; Kakashi hồi (75%×Công) HP/giây. Hết 3s nổ gây (339%×Công) ST Năng Lượng, hoặc bấm E lần nữa để hủy sớm (không nổ ST).',
      },
      r: {
        key: 'R',
        nativeId: 330401,
        iconUrl: '/tanks/10000055_Kakashi/assets/source/zh_CN/icon/buff/buff_leiqie.jpg',
        name: 'Lôi Thiết Đao (330401)',
        shortName: 'Lôi Thiết Đao',
        cooldownLabel: '8s',
        cost: 25,
        costLabel: '25 MP',
        color: '#38bdf8',
        description:
          'Lao tới điểm chỉ định (480), chạm địch đầu tiên nổ gây (175%×Công) ST Năng Lượng lên mục tiêu & địch quanh đó (bán kính 144), đẩy lùi và giảm 50% tốc chạy trong 2s.',
      },
    },
  },
  doraemon: {
    id: 'doraemon',
    tankId: '10000080',
    name: 'Doraemon',
    title: 'Mèo Máy Tương Lai · Bảo Bối Thần Kỳ',
    subtitle: 'Tank ID 10000080 · doraemon_actions',
    role: 'mage',
    roleLabel: 'Pháp Sư · Kiểm Soát',
    nativeModule: 'doraemon_actions',
    attackSchool: 'energy',
    color: '#0284c7',
    accent: '#38bdf8',
    avatarUrl: TANK_CATALOG['10000080'].avatarUrl,
    baseHp: 640,
    baseMana: 150,
    baseAd: 22,
    baseAp: 44,
    speed: 226,
    radius: 20,
    attackRange: 480,
    attackCooldown: 0.75,
    passiveName: 'Chong Chóng Tre & Phản Ứng Cặp Đôi',
    passiveSummary:
      'Nhận sát thương tăng 25% tốc chạy trong 2s. HP dưới 30% (hồi 30s): kích hoạt Chong Chóng Tre 4s miễn khống chế & chọn mục tiêu, +50% tốc chạy (khi bay không vào cửa được; dùng Q/E/R sẽ hủy bay). Trúng đồng thời Bẫy Điện (Q) & Máy Tạo Lốc (E) nổ 10% HP tối đa ST Thực & định thân 2s.',
    introBark: 'Túi thần kỳ sẵn sàng! Cùng xem bảo bối thế kỷ 22 lợi hại thế nào nhé!',
    killBark: 'Haha! Không gì thoát nổi sức mạnh của Bảo Bối Thần Kỳ!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 354201,
        iconUrl: '/tanks/10000080_Doraemon/assets/source/zh_CN/icon/buff/buff_lanpangzi02.jpg',
        name: 'Bẫy Quái Đản Tự Động (354201)',
        shortName: 'Bẫy Quái Đản',
        cooldownLabel: '8s',
        cost: 25,
        costLabel: '25 MP',
        color: '#38bdf8',
        description:
          '0.5s đặt bẫy 3s: đồng minh xóa xấu, hồi 209% Công + 30 MP; địch câm lặng & -30% tốc (+1.5s khi rời), 50% ST/0.5s.',
      },
      e: {
        key: 'E',
        nativeId: 354301,
        iconUrl: '/tanks/10000080_Doraemon/assets/source/zh_CN/icon/buff/buff_lanpangzi03.jpg',
        name: 'Máy Tạo Lốc (354301)',
        shortName: 'Máy Tạo Lốc',
        cooldownLabel: '25s',
        cost: 60,
        costLabel: '60 MP',
        color: '#818cf8',
        description:
          'Ném lốc xuyên tường: nổ 335% ST Năng Lượng, hút địch vào tâm & suy yếu 3s (kèm Q nổ 10% HP ST Thực & định thân 2s).',
      },
      r: {
        key: 'R',
        nativeId: 354401,
        iconUrl: '/tanks/10000080_Doraemon/assets/source/zh_CN/icon/buff/buff_lanpangzi01.jpg',
        name: 'Cánh Cửa Thần Kỳ (354401)',
        shortName: 'Cánh Cửa',
        cooldownLabel: '8s',
        cost: 35,
        costLabel: '35 MP',
        color: '#f472b6',
        description:
          'Đặt cửa 4s: đồng minh vào ẩn 1s, chuyển tới Doraemon, hồi 213% Công HP; bất tử khi vào, trong cửa & 0.5s sau ra.',
      },
    },
  },
  luffy: {
    id: 'luffy',
    tankId: '10000046',
    name: 'Luffy',
    title: 'Mũ Rơm Vua Hải Tặc · Gear Chiến Đấu',
    subtitle: 'Tank ID 10000046 · luffy_actions',
    role: 'fighter',
    roleLabel: 'Đấu Sĩ · Đẩy Lùi',
    nativeModule: 'luffy_actions',
    attackSchool: 'physical',
    color: '#dc2626',
    accent: '#facc15',
    avatarUrl: TANK_CATALOG['10000046'].avatarUrl,
    baseHp: 640,
    baseMana: 120,
    baseAd: 46,
    baseAp: 25,
    speed: 230,
    radius: 22,
    attackRange: 440,
    attackCooldown: 0.75,
    passiveName: 'Mình Đồng Da Sắt & Bất Khuất',
    passiveSummary:
      'Giảm 18% sát thương đòn đánh thường. Bất Khuất (30s hồi): khi trúng đòn làm máu dưới 40%, bất tử 1.5s, xóa mọi khống chế và tăng 35% tốc chạy.',
    introBark: 'Ta sẽ trở thành Vua Hải Tặc! Đấm bay tất cả nào!',
    killBark: 'Gomu Gomu no... Quá yếu so với nắm đấm của ta!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 320101,
        iconUrl: '/tanks/10000046_Luffy/assets/source/zh_CN/icon/buff/buff_jurenzhiqiang.jpg',
        name: 'Cao Su Thương (320101)',
        shortName: 'Cao Su Thương',
        cooldownLabel: '8s',
        cost: 25,
        costLabel: '25 MP',
        color: '#f97316',
        description:
          'Vung tay đấm dài 360px (124% Công) đẩy lùi địch 240px. Đẩy trúng tường hoặc kẻ địch khác gây choáng 1s và +5% Máu tối đa sát thương.',
      },
      e: {
        key: 'E',
        nativeId: 320201,
        iconUrl: '/tanks/10000046_Luffy/assets/source/zh_CN/icon/buff/buff_xiangpijiguanqiang.jpg',
        name: 'Cao Su Súng Máy (320201)',
        shortName: 'Súng Máy',
        cooldownLabel: '25s',
        cost: 55,
        costLabel: '55 MP',
        color: '#ef4444',
        description:
          'Tụ lực 1s tung 5 loạt đấm hình nón 360px (mỗi loạt 91% Công) và làm chậm kẻ địch 25% trong 1s.',
      },
      r: {
        key: 'R',
        nativeId: 320301,
        iconUrl: '/tanks/10000046_Luffy/assets/source/zh_CN/icon/buff/buff_jurenzhiqiang.jpg',
        name: 'Cự Nhân Chi Thương (320301)',
        shortName: 'Cự Nhân',
        cooldownLabel: '10s',
        cost: 40,
        costLabel: '40 MP',
        color: '#facc15',
        description:
          'Lao tới 300px giáng nắm đấm khổng lồ 160px gây 235% Công, làm choáng 1s và tạo khiên 15% Máu tối đa trong 3s.',
      },
    },
  },
  sasuke: {
    id: 'sasuke',
    tankId: '10000093',
    name: 'Sasuke',
    title: 'Uchiha · Tả Luân Nhãn & Susanoo',
    subtitle: 'Tank ID 10000093 · sasuke_actions',
    role: 'fighter',
    roleLabel: 'Sát Thủ · Dồn Sát Thương',
    nativeModule: 'sasuke_actions',
    attackSchool: 'energy',
    color: '#4f46e5',
    accent: '#a855f7',
    avatarUrl: TANK_CATALOG['10000093'].avatarUrl,
    baseHp: 620,
    baseMana: 100,
    baseAd: 52,
    baseAp: 52,
    speed: 238,
    radius: 21,
    attackRange: 104,
    attackCooldown: 0.72,
    passiveName: 'Thuấn Thân Thuật · Thiên Chiếu',
    passiveSummary:
      'Đánh cận chiến 3 đòn combo kiếm Kusanagi; mọi kỹ năng & đòn Susanoo thiêu đốt Amaterasu 4s (75% Công/giây) và lây lan 144px tối đa 12s; hồi 2 MP mỗi giây.',
    introBark: 'Đôi mắt Tả Luân Nhãn này đã nhìn thấu mọi sơ hở của ngươi.',
    killBark: 'Trước ngọn lửa đen Thiên Chiếu, mọi phòng ngự đều vô nghĩa.',
    skills: {
      q: {
        key: 'Q',
        nativeId: 368201,
        iconUrl: '/tanks/10000093_Sasuke/assets/source/zh_CN/icon/buff/buff_zuozhu03.jpg',
        name: 'Lôi Độn · Chidori (368201)',
        shortName: 'Chidori',
        cooldownLabel: '6s',
        cost: 0,
        costLabel: '0 MP',
        color: '#38bdf8',
        description:
          'Sau nhịp tụ lực ngắn, lao về phía trước 432px gây 206% Công + Amaterasu, hồi 100% Công HP và 20 chakra. Nếu mục tiêu đang mang dấu [Susanoo] sẽ bị tê liệt 1s.',
      },
      e: {
        key: 'E',
        nativeId: 368301,
        iconUrl: '/tanks/10000093_Sasuke/assets/source/zh_CN/icon/buff/buff_zuozhu04.jpg',
        name: 'Susanoo & Mũi Tên Indra (368301)',
        shortName: 'Susanoo',
        cooldownLabel: '20s',
        cost: 100,
        costLabel: '100 MP',
        color: '#a855f7',
        description:
          'Tiêu hao 100 MP vào trạng thái Susanoo 8s: giảm 25% sát thương phải chịu và đòn đánh thường kèm Amaterasu; khi kích hoạt gây 246% Công (192px), giảm 50% tốc độ & đánh dấu 3s. Tái kích hoạt (0 MP): bắn Mũi Tên Indra oanh tạc 387% Công (192px).',
      },
      r: {
        key: 'R',
        nativeId: 368401,
        iconUrl: '/tanks/10000093_Sasuke/assets/source/zh_CN/icon/buff/buff_zuozhu05.jpg',
        name: 'Thuấn Thân Thuật (368401)',
        shortName: 'Thuấn Thân',
        cooldownLabel: '8s',
        cost: 0,
        costLabel: '0 MP',
        color: '#c084fc',
        description:
          'Trong 4s miễn nhiễm đòn đánh thường kế tiếp; khi chịu đòn để lại phân thân 3s, tàng hình 3s, giảm 75% hồi [Chidori] & đánh dấu kẻ tấn công. Tái kích hoạt (0 MP): dịch chuyển ra sau lưng mục tiêu gây 200% Công + choáng 1s, nhận khiên chặn 3 đòn (3s), +50% tốc chạy (3s) & hồi 30 chakra.',
      },
    },
  },
};

export const PLAYABLE_HERO_ORDER: HeroId[] = [
  'zoro',
  'apocalypse',
  'chopper',
  'panda',
  'thor',
  'naruto',
  'kakashi',
  'doraemon',
  'luffy',
  'sasuke',
];

export const FIVE_TANK_IDS: HeroId[] = ['zoro', 'apocalypse', 'chopper', 'panda', 'thor'];

export function getHeroSpec(heroId?: HeroId): HeroSpec {
  return (heroId && HERO_REGISTRY[heroId]) || HERO_REGISTRY.zoro;
}

export function getTankIdForHero(heroId?: HeroId): TankId | undefined {
  return heroId ? HERO_TO_TANK_ID[heroId] : undefined;
}

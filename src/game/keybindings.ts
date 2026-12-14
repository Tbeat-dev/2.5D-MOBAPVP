export type KeyAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'basicAttack'
  | 'skillQ'
  | 'skillE'
  | 'skillR'
  | 'spellHeal'
  | 'spellFlash'
  | 'openChest';

export type KeyBindings = Record<KeyAction, string>;

export const KEYBIND_STORAGE_KEY = 'sylvan-sanctum-keybinds-v2';
const LEGACY_KEYBIND_STORAGE_KEY = 'sylvan-sanctum-keybinds-v1';

export const HEAL_SPELL_COOLDOWN = 60;
export const FLASH_SPELL_COOLDOWN = 120;
export const FLASH_SPELL_RANGE = 320;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  basicAttack: 'KeyJ',
  skillQ: 'KeyQ',
  skillE: 'KeyR',
  skillR: 'KeyE',
  spellHeal: 'Digit1',
  spellFlash: 'KeyF',
  openChest: 'Space',
};

const LEGACY_DEFAULT_KEY_BINDINGS: KeyBindings = {
  moveUp: 'ArrowUp',
  moveDown: 'ArrowDown',
  moveLeft: 'ArrowLeft',
  moveRight: 'ArrowRight',
  basicAttack: 'KeyJ',
  skillQ: 'KeyQ',
  skillE: 'KeyE',
  skillR: 'KeyR',
  spellHeal: 'KeyD',
  spellFlash: 'KeyF',
  openChest: 'Space',
};

export interface KeyActionMeta {
  action: KeyAction;
  label: string;
  hint: string;
  group: 'move' | 'combat' | 'summoner';
}

export const KEYBIND_ACTION_LIST: KeyActionMeta[] = [
  { action: 'spellHeal', label: 'Phép Bổ Trợ: Hồi Phục', hint: 'Hồi 30% máu & tăng 30% tốc chạy (CD 60s)', group: 'summoner' },
  { action: 'spellFlash', label: 'Phép Bổ Trợ: Tốc Biến', hint: 'Dịch chuyển tức thì theo hướng trỏ chuột (CD 120s)', group: 'summoner' },
  { action: 'skillQ', label: 'Chiêu Q', hint: 'Kỹ năng Q của tướng', group: 'combat' },
  { action: 'skillE', label: 'Chiêu E', hint: 'Kỹ năng E của tướng (hỗ trợ Chuột phải)', group: 'combat' },
  { action: 'skillR', label: 'Chiêu R (Tuyệt Chiêu)', hint: 'Tuyệt chiêu R của tướng', group: 'combat' },
  { action: 'basicAttack', label: 'Đánh Thường (Phím Phụ)', hint: 'Dùng thêm ngoài Chuột trái', group: 'combat' },
  { action: 'openChest', label: 'Mở Rương', hint: 'Mở rương báu khi đứng gần', group: 'combat' },
  { action: 'moveUp', label: 'Di Chuyển Lên', hint: 'Đi về phía Bắc', group: 'move' },
  { action: 'moveDown', label: 'Di Chuyển Xuống', hint: 'Đi về phía Nam', group: 'move' },
  { action: 'moveLeft', label: 'Di Chuyển Trái', hint: 'Đi về phía Tây', group: 'move' },
  { action: 'moveRight', label: 'Di Chuyển Phải', hint: 'Đi về phía Đông', group: 'move' },
];

export const KEYBIND_ORDER: KeyAction[] = KEYBIND_ACTION_LIST.map((item) => item.action);

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '?';
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM${code.slice(6)}`;
  switch (code) {
    case 'Space':
      return 'SPACE';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'SHIFT';
    case 'ControlLeft':
    case 'ControlRight':
      return 'CTRL';
    case 'AltLeft':
    case 'AltRight':
      return 'ALT';
    case 'Tab':
      return 'TAB';
    case 'Enter':
      return 'ENTER';
    case 'Backspace':
      return 'BKSP';
    case 'Backquote':
      return '`';
    case 'Minus':
      return '-';
    case 'Equal':
      return '=';
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    case 'Semicolon':
      return ';';
    case 'Quote':
      return "'";
    case 'Comma':
      return ',';
    case 'Period':
      return '.';
    case 'Slash':
      return '/';
    default:
      return code.toUpperCase();
  }
}

export function rebindKeyAction(
  current: KeyBindings,
  action: KeyAction,
  newCode: string
): KeyBindings {
  const prevCode = current[action];
  if (!newCode || prevCode === newCode) {
    return current;
  }
  const next: KeyBindings = { ...current, [action]: newCode };
  for (const key of KEYBIND_ORDER) {
    if (key !== action && current[key] === newCode) {
      next[key] = prevCode;
    }
  }
  return next;
}

export function sanitizeKeyBindings(raw: Partial<Record<KeyAction, unknown>> | null | undefined): KeyBindings {
  const result: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  if (!raw) return result;
  const used = new Set<string>();
  for (const action of KEYBIND_ORDER) {
    const cand = raw[action];
    if (typeof cand === 'string' && cand.length > 0 && !used.has(cand)) {
      result[action] = cand;
      used.add(cand);
    } else {
      used.add(result[action]);
    }
  }
  // Ensure uniqueness if a fallback collided with an earlier custom key
  const finalUsed = new Set<string>();
  const allFallbackPool = [
    ...Object.values(DEFAULT_KEY_BINDINGS),
    'KeyW',
    'KeyA',
    'KeyS',
    'Digit1',
    'Digit2',
    'Digit3',
    'KeyG',
    'KeyC',
  ];
  for (const action of KEYBIND_ORDER) {
    let code = result[action];
    if (finalUsed.has(code)) {
      code = allFallbackPool.find((c) => !finalUsed.has(c)) ?? code;
      result[action] = code;
    }
    finalUsed.add(code);
  }
  return result;
}

export function loadSavedKeyBindings(): KeyBindings {
  try {
    const raw = localStorage.getItem(KEYBIND_STORAGE_KEY);
    if (raw) {
      return sanitizeKeyBindings(JSON.parse(raw) as Partial<Record<KeyAction, unknown>>);
    }

    const legacyRaw = localStorage.getItem(LEGACY_KEYBIND_STORAGE_KEY);
    if (!legacyRaw) return { ...DEFAULT_KEY_BINDINGS };

    const legacy = JSON.parse(legacyRaw) as Partial<Record<KeyAction, unknown>>;
    const migrated: Partial<Record<KeyAction, unknown>> = { ...legacy };
    for (const action of KEYBIND_ORDER) {
      if (legacy[action] === LEGACY_DEFAULT_KEY_BINDINGS[action]) {
        migrated[action] = DEFAULT_KEY_BINDINGS[action];
      }
    }
    return sanitizeKeyBindings(migrated);
  } catch {
    return { ...DEFAULT_KEY_BINDINGS };
  }
}

export function saveKeyBindings(bindings: KeyBindings): void {
  try {
    localStorage.setItem(KEYBIND_STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // Ignore storage quota errors
  }
}

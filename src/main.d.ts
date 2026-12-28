export interface OperatorClass {
  id: string;
  name: string;
  weaponName: string;
  specialName: string;
  description: string;
  accent: string;
  stats: Record<string, number | boolean | string>;
  ratings: { fire: number; armor: number; speed: number };
}

export interface LevelSummary {
  id: string;
  name: string;
  subtitle: string;
  difficulty: string;
  hostages: Array<{ id: string; x: number; y: number; room: string }>;
  enemies: Array<{ id: string; type: string; x: number; y: number; room: string }>;
}

export type InputMode = 'keyboard' | 'gamepad' | 'touch';
export type TouchAction = 'jump' | 'crouch' | 'interact' | 'special' | 'reload' | 'pause';

export interface GameSession {
  startMission(classId?: string, levelId?: string): void;
  setSelection(classId?: string, levelId?: string): void;
  togglePause(): void;
  returnToTitle(): void;
  toggleMute(): boolean;
  isMuted(): boolean;
  playUi(type?: string): void;
  setTouchMove(x: number, y: number): void;
  setTouchAimFire(active: boolean, x?: number, y?: number, firing?: boolean): void;
  setTouchAction(action: TouchAction, pressed: boolean): void;
  resetTouch(): void;
  getSpritePreviewDataUrl(classId: string): string | null;
  dispose(): void;
}

export const INTERNAL_W: number;
export const INTERNAL_H: number;
export const CLASSES: OperatorClass[];
export const LEVELS: LevelSummary[];

export function createGameSession(options: {
  canvas: HTMLCanvasElement;
  onHudUpdate?: (snapshot: any) => void;
  onControllerStatus?: (status: { connected: boolean; name: string; mode: InputMode }) => void;
  onMenuInput?: (menuState: any, mode: string) => void;
  onReady?: (info: { usingFallback: boolean; loadedCount: number; sprites: any }) => void;
}): GameSession;

export function toggleFullscreen(element?: Element): Promise<void> | undefined;
export function getSavedTvSafeArea(): boolean;
export function saveTvSafeArea(enabled: boolean): void;
export function detectTouchDevice(): boolean;

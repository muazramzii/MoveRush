import type { Game } from '../game/game';
import { Command } from '../sim/rules';
import { moveFocus } from './dom';

const KEYS: Partial<Record<string, Command>> = {
  ArrowLeft: Command.Left,
  KeyA: Command.Left,
  ArrowRight: Command.Right,
  KeyD: Command.Right,
  ArrowUp: Command.Jump,
  KeyW: Command.Jump,
  Space: Command.Jump,
  ArrowDown: Command.Duck,
  KeyS: Command.Duck
};

/** Steers the runner during a run and moves between the buttons at any other time. Some keys work everywhere. */
export function listenToKeys(game: Game, screen: HTMLElement, everywhere: Partial<Record<string, () => void>>): void {
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const { code } = event;
    const field = event.target instanceof HTMLInputElement ? event.target.type : null;
    // Letters belong to somebody who types, and the arrows to the side to every field.
    if (field && code !== 'ArrowUp' && code !== 'ArrowDown' && (field !== 'range' || code.startsWith('Arrow'))) return;
    if (!event.repeat) everywhere[code]?.();
    if (code === 'Escape' || code === 'KeyP') {
      if (game.phase === 'paused') game.resume(performance.now() / 1000);
      else game.pause();
      return;
    }
    if (game.phase !== 'playing' && game.phase !== 'countdown') {
      if (code.startsWith('Arrow') && moveFocus(screen, code)) event.preventDefault();
      return;
    }
    const command = KEYS[code];
    if (command === undefined) return;
    event.preventDefault();
    if (event.repeat) return;
    if (command === Command.Duck) game.duck(true);
    else game.key(command);
  });
  window.addEventListener('keyup', event => {
    if (KEYS[event.code] === Command.Duck) game.duck(false);
  });
  window.addEventListener('blur', () => game.duck(false));
}

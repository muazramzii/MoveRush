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

/** Steers the runner during a run and moves between the buttons at any other time. */
export function listenToKeys(game: Game, screen: HTMLElement, toggleHitboxes: () => void): void {
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const { code } = event;
    // Letters and the arrows to the side belong to somebody who types.
    if (event.target instanceof HTMLInputElement && code !== 'ArrowUp' && code !== 'ArrowDown') return;
    if (code === 'KeyH') toggleHitboxes();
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

import { describe, expect, it } from 'vitest';
import { pulse, sum, swipe } from './drawn-player';
import { deadly, Table } from './table';

describe('both hands held up', () => {
  const raised = (start: number, hold: number) => {
    const up = pulse(start, hold, 0.8, 0.25);
    return (time: number) => [up(time), up(time)] as const;
  };

  it('press the main button after a run', () => {
    const table = new Table().withCamera().phase('result');
    table.player.arms = raised(table.now + 0.5, 1.5);
    table.until(table.now + 3);
    expect(table.events.filter(event => event.type === 'confirm')).toHaveLength(1);
  });

  it('press nothing when they were already up, for a moment only, or alone', () => {
    const table = new Table().withCamera();
    table.player.arms = raised(table.now, 60);
    table.phase('result').until(table.now + 4);
    const start = table.now + 1;
    const up = sum(pulse(start, 0.5, 0.8, 0.25), pulse(start + 2, 0.5, 0.8, 0.25));
    table.player.arms = time => [up(time), up(time)];
    table.until(start + 4);
    table.player.arms = () => [0.8, 0];
    table.until(start + 8);
    expect(table.events.filter(event => event.type === 'confirm')).toHaveLength(0);
  });
});

describe('one hand that swipes', () => {
  const swipesOf = (table: Table) => table.events.flatMap(event => (event.type === 'swipe' ? [event.side] : []));
  const swipeAt = (table: Table, side: 1 | -1) => {
    const hand = swipe(table.now + 0.3, side, 0.35);
    table.player.hands = time => [null, hand(time)];
    table.until(table.now + 2.5);
  };

  it('moves the choice after a run and in a pause, and nothing during a run', () => {
    const table = new Table().withCamera();
    swipeAt(table, 1);
    expect(table.game.phase).toBe('playing');
    expect(swipesOf(table)).toEqual([]);
    table.game.pause();
    swipeAt(table, -1);
    expect(swipesOf(table)).toEqual([-1]);
    table.game.resume(table.now);
    table.phase('playing').phase('result');
    swipeAt(table, 1);
    expect(swipesOf(table)).toEqual([-1, 1]);
    expect(table.events.filter(event => event.type === 'confirm')).toHaveLength(0);
  });

  it('moves the choice of the next world only for somebody who came there by hand', () => {
    const table = new Table().withCamera().phase('result');
    table.game.quit();
    swipeAt(table, 1);
    expect(swipesOf(table)).toEqual([]);
    table.game.browse(table.now);
    swipeAt(table, 1);
    expect(swipesOf(table)).toEqual([1]);
    expect(table.game.unseenFor(table.now)).toBeLessThan(0.1);
    // The next run needs no measuring.
    table.game.play(deadly, 'camera', table.now);
    expect(table.game.isBrowsing).toBe(false);
    table.phase('countdown').phase('playing');
  });

  it('tells how long nobody was there', () => {
    const table = new Table().withCamera().phase('result');
    table.game.quit();
    table.game.browse(table.now);
    table.player.isHidden = () => true;
    table.until(table.now + 10);
    expect(table.game.unseenFor(table.now)).toBeGreaterThan(9.5);
  });
});

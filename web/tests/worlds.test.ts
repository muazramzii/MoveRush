import { existsSync } from 'node:fs';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HURDLE_HEIGHT } from '../src/view/obstacles';
import { CLOCK } from '../src/view/material';
import { AHEAD, BEHIND } from '../src/view/scale';
import { footOf, Ground, TRACK } from '../src/view/worlds/ground';
import { PLANS, WORLD_IDS } from '../src/view/worlds';
import { spotsOf } from '../src/view/worlds/placer';
import { APART } from '../src/view/worlds/route';

/** The camera is 3.5 metres high. Nothing above the track may come down to it. */
const HEADROOM = 4.2;
/** What keeps a runner from falling off a bridge. */
const RAILS = ['railing', 'ropes'];

describe.each(WORLD_IDS)('the world %s', id => {
  const plan = PLANS[id];
  const shapes = new Map(Object.entries(plan.props).map(([name, prop]) => [name, prop.shape()]));
  const spots = plan.segments.map((segment, i) => ({ segment, spots: spotsOf(segment, 100 + i), ground: new Ground(segment, plan.seam, 40 + i) }));

  it('has enough places and things, and uses all of them', () => {
    expect(plan.segments.length).toBeGreaterThanOrEqual(6);
    expect(shapes.size).toBeGreaterThanOrEqual(12);
    const used = new Set(spots.flatMap(each => each.spots.map(({ prop }) => prop)));
    expect([...used].sort()).toEqual([...shapes.keys()].sort());
  });

  it('lets things float only where there is water', () => {
    const floating = Object.entries(plan.props).filter(([, { floats }]) => floats !== undefined);
    if (!plan.water) expect(floating.map(([name]) => name)).toEqual([]);
  });

  it('has traffic that is not torn when the clock begins again', () => {
    for (const [name, { traffic, lights }] of Object.entries(plan.props)) {
      if (!traffic) continue;
      expect(lights, `${name} has nothing that could move`).toBeDefined();
      expect(((Math.abs(traffic[0]) * CLOCK) / traffic[1]) % 1, name).toBeCloseTo(0, 6);
    }
  });

  it('has a picture for its card', () => {
    expect(existsSync(new URL(`../public/worlds/${id}.jpg`, import.meta.url))).toBe(true);
  });

  it('covers the whole view with segments that are not repeated', () => {
    const lengths = plan.segments.map(({ length }) => length).sort((a, b) => a - b);
    const shortest = lengths.slice(0, APART).reduce((sum, length) => sum + length, 0);
    // From the end of one segment to its next start there are at least so many metres.
    expect(shortest).toBeGreaterThan(AHEAD + BEHIND + 22);
  });

  it('has the same number of ground points everywhere, from the track outwards', () => {
    for (const profile of [plan.seam, ...plan.segments].flatMap(({ left, right }) => [left, right])) {
      expect(profile.length).toBe(plan.seam.left.length);
      profile.forEach(([out], i) => expect(out).toBeGreaterThan(profile[i - 1]?.[0] ?? TRACK / 2));
    }
  });

  it('keeps the lanes free, so that whatever stands on them is an obstacle', () => {
    for (const { segment, spots: places, ground } of spots) {
      for (const { prop, x, along, turn, size } of places) {
        const height = footOf(plan.props[prop]!, ground, plan.water, x, along);
        const place = shapes.get(prop)!.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < place.count; i++) {
          const across = x + size * (place.getX(i) * Math.cos(turn) + place.getZ(i) * Math.sin(turn));
          const high = height + size * place.getY(i);
          const isOnTrack = Math.abs(across) < TRACK / 2 && high > 0.02 && high < HEADROOM;
          if (isOnTrack) expect.fail(`${segment.name}: ${prop} at ${x}, ${along} reaches ${across.toFixed(2)} at a height of ${high.toFixed(2)}`);
        }
      }
    }
  });

  it('has a fence or a rail wherever the ground beside the track is deep', () => {
    for (const { segment, spots: places, ground } of spots) {
      for (const side of [-1, 1]) {
        const rails = places.filter(({ prop, x }) => RAILS.includes(prop) && Math.sign(x) === side);
        for (let along = 0; along <= segment.length; along += 1) {
          const isDeep = ground.heightAt(side * 3.9, along) < -HURDLE_HEIGHT;
          if (isDeep) expect(rails.some(rail => Math.abs(rail.along - along) <= 1.6), `${segment.name} at ${along}`).toBe(true);
        }
      }
    }
  });
});

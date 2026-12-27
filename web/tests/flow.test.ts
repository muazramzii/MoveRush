import { describe, expect, it } from 'vitest';
import type { PlaceIssue } from '../src/motion/calibrator';
import { motionSettings, type Sensitivity } from '../src/motion/settings';
import { DrawnPlayer, hop, pulse, sum } from './drawn-player';
import { FlowSession } from './flow-session';

describe('sensitivity', () => {
  /** A lean between the thresholds for small and for normal movements, after a change in the ready stance. */
  const leansAfter = (change: Sensitivity) => {
    const player = new DrawnPlayer();
    const session = new FlowSession(player);
    session.flow.setCamera(true);
    session.until(() => session.flow.stage === 'practice');
    session.flow.endPractice();
    session.flow.adjust(motionSettings(change));
    session.until(() => session.flow.canStart);
    session.flow.startRun(session.now);
    session.until(() => session.flow.stage === 'running');
    player.lean = pulse(session.now + 0.3, 0.5, -0.34);
    session.until(session.now + 1.5);
    return session.gestures.map(({ gesture }) => gesture);
  };

  it('changes for a player who is measured already', () => {
    expect(leansAfter('normal')).toEqual([]);
    expect(leansAfter('gentle')).toEqual(['left', 'right']);
  });

  it('does not ask for another measuring', () => {
    const session = new FlowSession(new DrawnPlayer());
    session.flow.setCamera(true);
    session.until(() => session.flow.stage === 'practice');
    session.flow.adjust(motionSettings('firm'));
    session.until(session.now + 1);
    expect(session.stages).toEqual(['searching', 'calibrating', 'practice']);
  });
});

describe('calibration', () => {
  it.each<[PlaceIssue, (player: DrawnPlayer) => void]>([
    ['no-body', player => (player.isHidden = () => true)],
    ['no-legs', player => (player.areLegsHidden = () => true)],
    ['too-close', player => (player.scale = 1.25)],
    ['too-far', player => (player.scale = 0.45)],
    ['off-centre', player => (player.walk = () => 1.4)],
    ['sides-swapped', player => (player.facing = -1)],
    ['turned-away', player => (player.facing = 0.3)]
  ])('says what is wrong: %s', (issue, change) => {
    const player = new DrawnPlayer();
    change(player);
    const session = new FlowSession(player);
    session.flow.setCamera(true);
    session.until(3);
    expect(session.flow.issue).toBe(issue);
    expect(session.flow.progress).toBe(0);
  });

  it('takes less than two seconds for somebody who stands still', () => {
    const session = new FlowSession(new DrawnPlayer());
    session.flow.setCamera(true);
    session.until(() => session.flow.stage === 'practice');
    expect(session.now).toBeLessThan(2);
  });

  it('counts a movement that follows the measuring at once', () => {
    for (const lanes of ['lean', 'position'] as const) {
      const player = new DrawnPlayer();
      const session = new FlowSession(player);
      session.flow.lanes = lanes;
      session.flow.setCamera(true);
      session.until(() => session.flow.stage === 'practice');
      const move = pulse(session.now + 0.05, 0.4, -0.55);
      if (lanes === 'lean') player.lean = move;
      else player.walk = pulse(session.now + 0.05, 0.4, -1.2);
      session.until(session.now + 1);
      expect([...session.flow.practised], lanes).toEqual(['left']);
    }
  });

  it('ends the practice by itself once every movement was seen', () => {
    const player = new DrawnPlayer();
    player.lean = sum(pulse(3, 0.2, 0.6), pulse(4.5, 0.2, -0.6));
    player.hops.push(hop(6.5, 0.4));
    player.squat = pulse(8, 0.4, 0.6);
    player.march(9.5, 100, 120);
    const session = new FlowSession(player);
    session.flow.setCamera(true);
    session.until(12);
    expect([...session.flow.practised].sort()).toEqual(['crouch', 'jump', 'left', 'march', 'right']);
    expect(session.flow.stage).toBe('ready');
  });
});

describe('the practice', () => {
  const measured = (wantsPractice: boolean) => {
    const player = new DrawnPlayer();
    const session = new FlowSession(player);
    session.flow.wantsPractice = wantsPractice;
    session.flow.setCamera(true);
    session.until(() => session.flow.stage === (wantsPractice ? 'practice' : 'ready'));
    return { player, session, flow: session.flow };
  };

  it('is left out for somebody who has done it before', () => {
    const { session } = measured(false);
    expect(session.stages).toEqual(['searching', 'calibrating', 'ready']);
  });

  it('can be repeated from the first movement, without another measuring', () => {
    const { player, session, flow } = measured(true);
    player.lean = pulse(session.now + 0.2, 0.3, -0.55);
    session.until(session.now + 1.5);
    expect([...flow.practised]).toEqual(['left']);
    flow.endPractice();
    session.until(session.now + 0.5);
    flow.beginPractice();
    expect([flow.stage, flow.practised.size, flow.isMeasured]).toEqual(['practice', 0, true]);
    player.lean = pulse(session.now + 0.3, 0.3, 0.55);
    session.until(session.now + 1.5);
    expect([...flow.practised]).toEqual(['right']);
  });

  it('tells of every movement, also of one that was seen before', () => {
    const { player, session, flow } = measured(true);
    player.lean = sum(pulse(session.now + 0.3, 0.3, -0.8), pulse(session.now + 1.8, 0.3, -0.8));
    session.until(session.now + 3.2);
    // There and back, twice.
    expect([flow.seen, flow.seenCount, flow.practised.size]).toEqual(['right', 4, 1]);
  });

  it('tells only once of somebody who stays beside a line', () => {
    const { player, session, flow } = measured(true);
    player.stepTo(session.now + 0.3, -0.9);
    session.until(session.now + 3);
    expect([flow.seen, flow.seenCount]).toEqual(['left', 1]);
  });

  it('never begins in the middle of a run', () => {
    const session = new FlowSession(new DrawnPlayer()).start();
    session.flow.beginPractice();
    session.until(session.now + 0.5);
    expect(session.flow.stage).toBe('running');
  });
});

describe('a player who leaves the picture', () => {
  it('gets a countdown when they are back', () => {
    const player = new DrawnPlayer().march(5, 100, 130);
    const session = new FlowSession(player).start();
    const gone = session.now + 2;
    player.isHidden = time => time > gone && time < gone + 2;
    session.until(gone + 0.3);
    expect(session.flow.stage).toBe('running');
    session.until(gone + 1);
    expect(session.flow.stage).toBe('lost');
    session.until(() => session.flow.stage === 'running');
    expect(session.now - gone - 2).toBeGreaterThan(3);
    expect(session.now - gone - 2).toBeLessThan(5);
    expect(session.stages.slice(-4)).toEqual(['lost', 'returning', 'countdown', 'running']);
  });

  it('is not taken for lost after single bad pictures', () => {
    const player = new DrawnPlayer().march(5, 100, 130);
    player.isHidden = time => Math.floor(time * 30) % 4 === 0;
    const session = new FlowSession(player).start().until(60);
    expect(session.stages).not.toContain('lost');
  });

  it('is not taken for lost while only the legs are hidden', () => {
    const player = new DrawnPlayer();
    const session = new FlowSession(player).start();
    const { now } = session;
    player.areLegsHidden = time => time > now;
    player.lean = pulse(now + 5, 0.2, 0.8);
    session.until(now + 10);
    expect(session.flow.stage).toBe('running');
    expect(session.gestures.map(item => item.gesture)).toEqual(['right', 'left']);
  });

  it('is noticed when the camera delivers nothing any more', () => {
    const session = new FlowSession(new DrawnPlayer()).start();
    session.isFrozen = true;
    session.until(session.now + 1);
    expect(session.flow.stage).toBe('lost');
  });
});

describe('somebody who walks past in front of the player', () => {
  it.each([1.4, 1.8, 2.4])('stops the run and moves nothing (%s times as large)', size => {
    const player = new DrawnPlayer().march(5, 100, 130);
    const stranger = new DrawnPlayer(9);
    stranger.scale = size;
    const session = new FlowSession(player).start();
    const start = session.now + 2;
    const own = player.pose.bind(player);
    stranger.walk = time => ((time - start) * 3 - 2.4) / size;
    // The points jump to the stranger while they cover the player.
    player.pose = time => (time > start + 0.5 && time < start + 1.1 ? stranger.pose(time) : own(time));
    session.until(start + 0.9);
    expect(session.flow.isCovered).toBe(true);
    session.until(() => session.flow.stage === 'running');
    expect(session.gestures).toEqual([]);
  });
});

describe('after a run', () => {
  it('nothing of the last run is left', () => {
    const player = new DrawnPlayer().march(5, 200, 130);
    const session = new FlowSession(player).start();
    player.squat = pulse(session.now + 1, 30, 0.6);
    session.until(session.now + 2);
    expect(session.flow.isCrouching).toBe(true);
    session.flow.endRun();
    expect([session.flow.isCrouching, session.flow.isMarching, session.flow.pace, session.flow.side]).toEqual([
      false,
      false,
      0,
      0
    ]);
    player.squat = () => 0;
    session.until(() => session.flow.canStart);
    expect(session.flow.startRun(session.now)).toBe(true);
    session.until(() => session.flow.stage === 'running');
    expect(session.gestures.filter(item => item.gesture !== 'crouch')).toEqual([]);
  });

  it('a pause waits for the player to stand ready', () => {
    const player = new DrawnPlayer().march(5, 200, 130);
    const session = new FlowSession(player).start();
    session.flow.pause();
    session.until(session.now + 3);
    expect(session.flow.stage).toBe('paused');
    session.flow.resume();
    const resumed = session.now;
    session.until(() => session.flow.stage === 'running');
    expect(session.stages.slice(-2)).toEqual(['countdown', 'running']);
    expect(session.now - resumed).toBeGreaterThan(2.9);
  });
});

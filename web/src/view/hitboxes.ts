import * as THREE from 'three';
import { Hazard, RULES } from '../sim/rules';
import type { Run } from '../sim/run';
import { GATE_CLEARANCE, HURDLE_HEIGHT } from './obstacles';
import { AHEAD, BEHIND, LANE_WIDTH, laneX, METRES, ROWS_BEHIND } from './scale';

const HEIGHTS: Record<Exclude<Hazard, 0>, readonly [low: number, high: number]> = {
  [Hazard.Block]: [0, 2.2],
  [Hazard.Low]: [0, HURDLE_HEIGHT],
  [Hazard.High]: [GATE_CLEARANCE, 2.4]
};

/** The boxes that the rules use, to compare them with the picture. Only for looking for errors. */
export class Hitboxes {
  readonly root = new THREE.Group();
  private readonly boxes: THREE.LineSegments[] = [];
  private readonly shape = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  private readonly danger = new THREE.LineBasicMaterial({ color: '#ff2d55', depthTest: false });
  private readonly own = new THREE.LineBasicMaterial({ color: '#c4f35c', depthTest: false });

  constructor() {
    this.root.visible = false;
    this.root.renderOrder = 10;
  }

  /** Shows them or hides them. Nobody sees them who has not asked for the measurements. */
  toggle(isAllowed: boolean): void {
    this.root.visible = isAllowed && !this.root.visible;
  }

  update(run: Run, mm: number): void {
    if (!this.root.visible) return;
    let used = 0;
    const put = (x: number, low: number, high: number, z: number, depth: number, material: THREE.Material) => {
      const box = (this.boxes[used] ??= this.add());
      used++;
      box.visible = true;
      box.material = material;
      box.position.set(x, (low + high) / 2, z);
      box.scale.set(LANE_WIDTH * 0.92, high - low, depth);
    };
    // The runner is a line in the rules: the lane that counts, and standing, low or in the air.
    const [low, high] = run.isAirborne ? [HURDLE_HEIGHT + 0.05, 2.3] : [0, run.isLow ? 1.1 : 1.75];
    put(laneX(run.lane), low, high, 0, 0.12, this.own);
    const { rows } = run.course;
    for (let index = Math.max(run.cleared - ROWS_BEHIND, 0); index < rows.length; index++) {
      const row = rows[index]!;
      const ahead = (row.mm - mm) * METRES;
      if (ahead < -BEHIND) continue;
      if (ahead > AHEAD / 2) break;
      row.hazards.forEach((hazard, lane) => {
        if (hazard === Hazard.None) return;
        const half = hazard === Hazard.Block ? RULES.blockHalfDepthMm : RULES.gateHalfDepthMm;
        put(laneX(lane), ...HEIGHTS[hazard], -ahead, 2 * half * METRES, this.danger);
      });
    }
    this.boxes.slice(used).forEach(box => (box.visible = false));
  }

  private add(): THREE.LineSegments {
    const box = new THREE.LineSegments(this.shape, this.danger);
    this.root.add(box);
    return box;
  }
}

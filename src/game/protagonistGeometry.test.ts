import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHairRibbonCrossSection,
  computeHoodieRingPoint,
  computeWhiteTeeHemY,
  computeSneakerSoleContour,
  computeSecondaryMotionPose,
} from './protagonistGeometry';

describe('protagonistGeometry', () => {
  it('produces a 6-point sculpted hair ribbon that swells near the root and tapers sharply to the tip', () => {
    const root = computeHairRibbonCrossSection(0.0, 0.04, 0.02);
    const swell = computeHairRibbonCrossSection(0.18, 0.04, 0.02);
    const tip = computeHairRibbonCrossSection(1.0, 0.04, 0.02);

    assert.equal(root.length, 6);
    assert.equal(swell.length, 6);
    assert.equal(tip.length, 6);

    const widthOf = (pts: typeof root) => Math.max(...pts.map((p) => p.side)) - Math.min(...pts.map((p) => p.side));
    const ridgeOf = (pts: typeof root) => Math.max(...pts.map((p) => p.normal));

    assert.ok(widthOf(swell) > widthOf(root), 'hair ribbon should swell slightly below root');
    assert.ok(widthOf(tip) < widthOf(swell) * 0.1, 'hair ribbon tip should taper cleanly');
    assert.ok(ridgeOf(swell) > 0.015, 'central ridge should have positive convex relief');
  });

  it('sculpts hoodie rings with a subtle front zipper groove and athletic upper-back spine channel', () => {
    const front = computeHoodieRingPoint(0, 2, 0.4, 0.22, 0.16, 0.18, -0.02, 0, 6);
    const back = computeHoodieRingPoint(Math.PI, 2, 0.5, 0.22, 0.16, 0.18, -0.02, 0, 6);
    const leftSide = computeHoodieRingPoint(Math.PI * 0.5, 2, 0.5, 0.22, 0.16, 0.18, -0.02, 0, 6);

    assert.ok(front.z < -0.02 + 0.16, 'front center should indent slightly for the zipper channel');
    assert.ok(back.z > -0.02 - 0.18, 'mid-back center should indent subtly for the spine channel');
    assert.ok(Math.abs(leftSide.x - 0.22) < 1e-6, 'left side should match exact rx radius when foldAmp is 0');
  });

  it('shapes the white undershirt hem with curved side vents and a drop-tail back scoop', () => {
    const frontY = computeWhiteTeeHemY(0, 0.85, 1.0);
    const sideY = computeWhiteTeeHemY(Math.PI * 0.5, 0.85, 1.0);
    const backY = computeWhiteTeeHemY(Math.PI, 0.85, 1.0);

    assert.ok(sideY > frontY, 'side vent should lift higher than front hem');
    assert.ok(backY < frontY, 'back hem should scoop slightly lower for streetwear drop-tail silhouette');
  });

  it('builds anatomical sneaker sole contours strictly within [zBack, zFront] with arch taper', () => {
    for (const side of [1, -1] as const) {
      const pts = computeSneakerSoleContour(side, 0.068, -0.112, 0.224);
      assert.equal(pts.length, 12);
      for (const p of pts) {
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
        assert.ok(p.y >= -0.112 - 1e-6 && p.y <= 0.224 + 1e-6);
      }
      // Medial arch (index 9) must be narrower than lateral forefoot (index 4)
      assert.ok(Math.abs(pts[9].x) < Math.abs(pts[4].x));
    }
  });

  it('keeps secondary motion sway angles smoothly bounded across idle, sprint, and dash', () => {
    const idle = computeSecondaryMotionPose(1.5, 0, false, false);
    const sprint = computeSecondaryMotionPose(1.5, 1, false, false);
    const dash = computeSecondaryMotionPose(1.5, 1, true, false);
    const attack = computeSecondaryMotionPose(1.5, 0.4, false, true);

    for (const pose of [idle, sprint, dash, attack]) {
      assert.ok(pose.thighStrapPitch >= -0.36 && pose.thighStrapPitch <= 0.42);
      assert.ok(pose.thighStrapRoll >= -0.24 && pose.thighStrapRoll <= 0.24);
      assert.ok(pose.drawstringPitch >= -0.14 && pose.drawstringPitch <= 0.18);
      assert.ok(pose.drawstringSway >= -0.12 && pose.drawstringSway <= 0.12);
      assert.ok(pose.corePulse >= 0.45 && pose.corePulse <= 1.65);
    }

    assert.ok(dash.corePulse > idle.corePulse, 'dash should lift backpack core pulse cleanly');
    assert.ok(attack.corePulse > idle.corePulse, 'attack should lift backpack core pulse cleanly');
  });
});

import { expect, it } from 'vitest';
import { unpack } from './player';
import { scene, timeline } from './scene';

it('keeps bedrock texture switches out of view, including at 30 fps', () => {
  const { poses } = unpack(scene.clip);
  // Signed basis columns for north, east, south, west, up and down.
  const axes = [-3, 1, 3, -1, 2, -2];
  const camera = [Math.sqrt(3 / 8), 0.5, -Math.sqrt(3 / 8)];

  expect(scene.changes).toHaveLength(7);

  for (const [cube, faces] of scene.changes.entries()) {
    expect(faces).toHaveLength(axes.length);

    for (const [face, switches] of faces.entries()) {
      const axis = axes[face];
      const column = (Math.abs(axis) - 1) * 3;

      expect(switches[0]).toBeLessThan(timeline.logo);
      expect(switches[1]).toBeGreaterThan(timeline.logo);

      for (const change of switches) {
        for (let frame = change - 3; frame < change + 3; frame++) {
          const basis = poses[frame].cubes[cube];
          const joined = scene.joined[frame];
          // A joined block can hide inward faces even when they point at the camera.
          const direction = joined
            ? basis.slice(9).map((v, i) => v - joined.pose[9 + i])
            : camera;
          const dot = direction.reduce((sum, v, i) => sum + v * basis[column + i], 0);

          expect(Math.sign(axis) * dot, `cube ${cube}, face ${face}, frame ${frame}`).toBeLessThan(0);
        }
      }
    }
  }
});

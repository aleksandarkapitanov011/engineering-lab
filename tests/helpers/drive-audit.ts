/** Check every pair on a drive rig. Tooth symmetry repeats the mesh after one driver pitch. */
import { Box3 } from 'three';
import type { Mechanism } from '../../src/core/types';
import { checkMechanism } from '../../src/core/quality';
import { MechanismScene } from '../../src/three/mechanismScene';
import { surfaceGap } from './clearance';

export function checkDrive(model: Mechanism) {
  const { errors } = checkMechanism(model, { inlineEnglish: true });
  if (errors.length) throw new Error(errors.join('\n'));
  const scene = new MechanismScene(model);
  const link = model.kinematics.links[0];
  const period = 2 * Math.PI / (link?.kind === 'external-gear' ? link.zFrom : 1);
  let minGap = Infinity;
  try {
    for (let i = 0; i <= 12; i++) {
      scene.inputAngle = period * i / 12;
      scene.update(0);
      const entries = Array.from(scene.parts, ([id, { content }]) => {
        content.updateWorldMatrix(true, true);
        return { id, content, bounds: new Box3().setFromObject(content) };
      });
      for (const [j, a] of entries.entries()) for (const b of entries.slice(j + 1)) {
        const left = scene.parts.get(a.id)!.def, right = scene.parts.get(b.id)!.def;
        const fitted = left.body && left.body === right.body;
        if (!a.bounds.intersectsBox(b.bounds)) {
          if (fitted || (left.fixed && b.id === right.body)) throw new Error('Detached part: ' + b.id);
          continue;
        }
        // Exact fits are also checked for volume interference in STEP. Both spin as one body.
        if (fitted && i > 0) continue;
        const gap = surfaceGap(a.content, b.content);
        if (fitted ? gap > 0.001 : gap < 0.001) {
          throw new Error('Unexpected clearance ' + a.id + '/' + b.id + ' at sample ' + i + ': ' + gap + ' mm');
        }
        if (!fitted) minGap = Math.min(minGap, gap);
      }
    }
    // Play the real installation animation in the listed order. Only concentric fits may touch.
    scene.inputAngle = 0;
    for (const p of model.parts) if (!p.fixed) scene.setInstalled(p.id, false);
    let insertionSamples = 0;
    for (const { partId } of model.assembly.steps) {
      scene.setInstalled(partId, true, true);
      const moving = scene.parts.get(partId)!;
      // Round the 24 Hz step up to a microsecond to avoid a residual fraction at the endpoint.
      const dt = Math.ceil(1e6 / 24) / 1e6;
      for (let frame = 0; ; frame++) {
        if (frame > 240) throw new Error('Insertion did not finish: ' + partId);
        scene.update(frame ? dt : 0);
        insertionSamples++;
        moving.content.updateWorldMatrix(true, true);
        const box = new Box3().setFromObject(moving.content);
        for (const [otherId, other] of scene.parts) {
          if (!other.wrapper.visible || otherId === partId || other.def.body === moving.def.body) continue;
          other.content.updateWorldMatrix(true, true);
          if (box.intersectsBox(new Box3().setFromObject(other.content)) &&
              surfaceGap(moving.content, other.content) < 0.001) {
            throw new Error('Insertion collision: ' + partId + '/' + otherId + ' at frame ' + frame);
          }
        }
        if (moving.away === 0) break;
      }
    }
    return { samples: 13, insertionSamples, radians: period, minimumMeasuredGapMm: minGap };
  } finally {
    scene.dispose();
  }
}

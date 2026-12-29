import * as THREE from "three";
import { POP, POP_GLSL, TOKENS as T, color, geometry, ink, inked, mix, vinyl } from "./kit";
import type { Layout } from "./layout";
import { thing, type Thing } from "./motion";
import { BACK } from "./sea";
import type { Forms } from "./shapes";

/** the camera looks at this height, so it is the one that never moves */
const EYE = 2.2;

interface Cloud extends Thing {
  group: THREE.Group;
  z: number;
  size: number;
}

/** Sky, sun and clouds. The far things are rescaled as the lens opens so that
 *  they stay still on screen while the sea rushes out from under them; any new
 *  one needs the same. */
export function makeSky(scene: THREE.Scene, forms: Forms) {
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { ...POP, c: { value: color(T.sun) } },
      vertexShader: "void main() { gl_Position = vec4(position.xy, 1., 1.); }",
      fragmentShader: `${POP_GLSL} uniform vec3 c; void main() { gl_FragColor = vec4(popMix(c, board()), 1.); }`,
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;

  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(1, 96),
    new THREE.ShaderMaterial({
      uniforms: { ...POP, c: { value: color(T.sunPale) } },
      vertexShader: "varying vec2 u; void main() { u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `${POP_GLSL} uniform vec3 c; varying vec2 u; void main() { float r = length(u), e = fwidth(r); gl_FragColor = vec4(popMix(c, mix(PAPER, INK, smoothstep(1. - e * 3., 1. - e * 2., r))), 1.); }`,
    }),
  );
  sun.position.z = BACK + 1;
  scene.add(sky, sun);

  const shape = geometry(forms.cloud[0]);
  const fill = vinyl(T.paper, mix(T.sunPale, T.paper, 0.25), { bounce: T.sunPale });
  const line = ink(3);
  const clouds: Cloud[] = [0, 1].map(() => {
    const group = inked(shape, fill, line);
    scene.add(group);
    return { ...thing(), group, z: 0, size: 0 };
  });

  return {
    clouds,
    layout(l: Layout) {
      clouds.forEach((c, i) => {
        const at = l.clouds[i];
        c.group.visible = !!at;
        if (at) [c.x, c.y, c.z, c.size] = at;
      });
    },
    /** back is how far the camera is from the letters */
    step(t: number, l: Layout, back: number) {
      const hold = (z: number) => l.rest / (l.rest - z) / (back / (back - z));
      for (const c of clouds) {
        const m = hold(c.z);
        c.group.scale.set(c.size * m, c.size * m, c.size * m * c.full);
        c.group.position.set((c.x + Math.sin(t * 0.12 + c.x) * 0.35) * m, (c.y - EYE) * m + EYE, c.z);
      }
      const m = hold(sun.position.z);
      sun.scale.setScalar(l.sun.radius * m);
      sun.position.y = (l.sun.y - EYE) * m + EYE;
    },
  };
}

import * as THREE from "three";
import { TOKENS as T, color } from "./kit";

const MANY = 120;

/** bits of paper, shared by every burst */
export function makeScraps(scene: THREE.Scene) {
  const mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.085, 5),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: "varying vec3 c; void main() { c = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec3 c; void main() { gl_FragColor = vec4(c, 1.); }",
    }),
    MANY,
  );
  const bits = Array.from({ length: MANY }, () => ({ at: new THREE.Vector3(0, -99, 0), speed: new THREE.Vector3(), spin: 0, size: 0, live: false }));
  const ghost = new THREE.Object3D();
  let next = 0;
  for (let i = 0; i < MANY; i++) mesh.setColorAt(i, color(T.paper));
  mesh.frustumCulled = false;
  scene.add(mesh);

  return {
    burst(x: number, y: number, z: number, count: number, colors: string[], out: number, lift: number) {
      for (let i = 0; i < count; i++) {
        const b = bits[next];
        const a = Math.random() * Math.PI * 2;
        b.at.set(x + Math.cos(a) * 0.3, y, z + 0.3);
        b.speed.set(Math.cos(a) * out * (0.4 + Math.random()), lift * (0.5 + Math.random() * 0.8) + Math.sin(a) * out * 0.5, Math.random() * 1.5);
        b.spin = Math.random() * 6;
        b.size = 0.6 + Math.random() * 1.2;
        b.live = true;
        mesh.setColorAt(next, color(colors[i % colors.length]));
        next = (next + 1) % MANY;
      }
      mesh.instanceColor!.needsUpdate = true;
    },
    step(dt: number) {
      mesh.visible = bits.some((b) => b.live);
      if (!mesh.visible) return;
      bits.forEach((b, i) => {
        if (b.live) {
          b.speed.y -= 9.5 * dt;
          b.at.addScaledVector(b.speed, dt);
          b.spin += dt * 6;
          if (b.at.y < -0.4 && b.speed.y < 0) b.live = false;
        }
        ghost.position.copy(b.at);
        ghost.rotation.set(b.spin, b.spin * 0.7, b.spin * 0.3);
        ghost.scale.setScalar(b.live ? b.size : 0);
        ghost.updateMatrix();
        mesh.setMatrixAt(i, ghost.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

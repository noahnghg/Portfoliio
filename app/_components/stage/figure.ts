import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Pose } from "./poses";

/**
 * The figure: a stylised Noah with two outfits on one skeleton, and his laptop.
 * Every bone rests unrotated in the file, so a bone's turn is simply "from its rest direction to where it points now".
 */

const V = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const RAD = Math.PI / 180;
const turn = (a: readonly number[]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a[0] * RAD, a[1] * RAD, a[2] * RAD, "YXZ"));

const looks: Record<string, THREE.MeshStandardMaterialParameters> = {
  skin: { color: "#ecbe9e", roughness: 0.55 }, hair: { color: "#1b181e", roughness: 0.6 },
  silver: { color: "#cfd4da", metalness: 1, roughness: 0.25 }, ink: { color: "#15151b", roughness: 0.35 },
  lens: { color: "#dff1ff", transparent: true, opacity: 0.1, roughness: 0.05 },
  tank: { color: "#f4f6fa", roughness: 0.85 }, shorts: { color: "#1c46a8", roughness: 0.55 }, white: { color: "#f4f6fa", roughness: 0.6 },
  sky: { color: "#6dcfff", roughness: 0.6 }, red: { color: "#c22222", roughness: 0.6 }, leather: { color: "#c41f1f", roughness: 0.3 },
  hoodie: { color: "#474852", roughness: 0.92 }, rib: { color: "#3a3b44", roughness: 0.95 }, pants: { color: "#26335c", roughness: 0.85 }, sole: { color: "#e9ecf2", roughness: 0.8 },
};

/** Two bones that reach for a point; `pole` is the side the joint between them bends to. */
function reach(from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3, a: number, b: number) {
  const line = to.clone().sub(from), far = Math.min(Math.max(line.length(), Math.abs(a - b) + 0.01), a + b - 0.002);
  line.normalize();
  const along = (a * a - b * b + far * far) / (2 * far), out = Math.sqrt(Math.max(0, a * a - along * along));
  const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
  const joint = from.clone().addScaledVector(line, along).addScaledVector(side, out);
  return { first: joint.clone().sub(from).normalize(), second: from.clone().addScaledVector(line, far).sub(joint).normalize() };
}
/** The turn that takes one pair of directions to another. */
function align(dir: THREE.Vector3, up: THREE.Vector3, toDir: THREE.Vector3, toUp: THREE.Vector3) {
  const frame = (x: THREE.Vector3, y: THREE.Vector3) => { const z = x.clone().cross(y).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x).normalize(), z); };
  return new THREE.Quaternion().setFromRotationMatrix(frame(toDir, toUp).multiply(frame(dir, up).transpose()));
}

export type Laptop = { group: THREE.Group; lid: THREE.Group; screen: THREE.MeshBasicMaterial; glow: THREE.PointLight };

function buildLaptop(mark: Path2D): Laptop {
  const metal = new THREE.MeshStandardMaterial({ color: "#d3d8e0", metalness: 0.35, roughness: 0.4 });
  const group = new THREE.Group(), lid = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.013, 0.236, 3, 0.006), metal);
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.1), new THREE.MeshStandardMaterial({ color: "#16171d", roughness: 0.7 }));
  keys.rotation.x = -Math.PI / 2; keys.position.set(0, 0.0069, 0.036);
  const cover = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.232, 0.008, 3, 0.0038), metal);
  cover.position.set(0, 0.116, 0);
  const screen = new THREE.MeshBasicMaterial({ color: "#05060c" });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.322, 0.212), screen);
  panel.position.set(0, 0.117, -0.0044); panel.rotation.y = Math.PI;
  /* His own mark on the lid. */
  const art = document.createElement("canvas"); art.width = art.height = 128;
  const ink = art.getContext("2d");
  if (ink) { ink.scale(2, 2); ink.strokeStyle = ink.fillStyle = "#fff"; ink.lineWidth = 4.6; ink.lineCap = "round"; ink.stroke(mark); for (const [x, y] of [[14, 34], [34, 34], [24, 15]]) { ink.beginPath(); ink.arc(x, y, 4.6, 0, 7); ink.fill(); } }
  const map = new THREE.CanvasTexture(art);
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map, transparent: true }));
  badge.position.set(0, 0.118, 0.0046);
  lid.add(cover, panel, badge); lid.position.set(0, 0.0065, 0.114);
  const glow = new THREE.PointLight("#9fdcff", 0, 1.1, 1.6);
  glow.position.set(0, 0.16, -0.05);
  group.add(base, keys, lid, glow);
  group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  return { group, lid, screen, glow };
}

export async function loadFigure(mark: Path2D) {
  const pictures = new THREE.TextureLoader();
  const picture = async (url: string) => {
    const t = await pictures.loadAsync(url);
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
    return t;
  };
  const [file, open, shut] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/figure/noah.glb"), picture("/figure/face.webp"), picture("/figure/blink.webp"),
  ]);
  const root = new THREE.Group();
  root.add(file.scene);
  const face = new THREE.MeshStandardMaterial({ map: open, roughness: 0.55 });
  const shared = new Map<string, THREE.MeshStandardMaterial>([["face", face]]);
  const boxer: THREE.Object3D[] = [], coder: THREE.Object3D[] = [];
  file.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const look = (o.material as THREE.Material).name;
    if (!shared.has(look)) shared.set(look, new THREE.MeshStandardMaterial(looks[look]));
    o.material = shared.get(look);
    o.frustumCulled = false;
    o.receiveShadow = look !== "lens";
    o.castShadow = !["lens", "silver", "ink"].includes(look);
    if (o.name.startsWith("b_")) boxer.push(o);
    if (o.name.startsWith("d_") || ["silver", "brow", "lens"].includes(o.name)) coder.push(o);
  });

  const bone = (name: string) => file.scene.getObjectByName(name) as THREE.Bone;
  const names = ["hips", "spine", "chest", "neck", "head"] as const;
  const [hips, spine, chest, neck, head] = names.map(bone);
  head.scale.setScalar(1.06);
  const rest = hips.position.clone();
  const limb = (a: string, b: string, c: string, joint: string, bend: THREE.Vector3) => {
    const upper = bone(a), lower = bone(b), end = bone(c), half = bone(joint), one = lower.position.clone(), two = end.position.clone();
    const dir = one.clone().normalize(), dir2 = two.clone().normalize();
    return { upper, lower, end, half, a: one.length(), b: two.length(), dir, dir2, axis: dir.clone().cross(bend).normalize() };
  };
  const arms = (["L", "R"] as const).map((s) => limb(`arm${s}`, `fore${s}`, `hand${s}`, `elbow${s}`, new THREE.Vector3(0, 0, 1)));
  const legs = (["L", "R"] as const).map((s) => limb(`thigh${s}`, `shin${s}`, `foot${s}`, `knee${s}`, new THREE.Vector3(0, 0, -1)));
  const clav = (["L", "R"] as const).map((s) => bone(`clav${s}`));

  /** Puts the whole skeleton into a pose. */
  const apply = (p: Pose) => {
    const qHips = turn(p.hipTurn), qSpine = turn(p.spine), qChest = turn(p.chest);
    hips.position.copy(rest).add(V(p.hip)); hips.quaternion.copy(qHips);
    spine.quaternion.copy(qSpine); chest.quaternion.copy(qChest);
    const headTurn = turn(p.head);
    neck.quaternion.identity().slerp(headTurn, 0.35); head.quaternion.identity().slerp(headTurn, 0.65);
    const qLow = qHips.clone().multiply(qSpine), qTop = qLow.clone().multiply(qChest);
    const top = spine.position.clone().applyQuaternion(qHips).add(hips.position).add(chest.position.clone().applyQuaternion(qLow));

    const solve = (l: (typeof arms)[number], from: THREE.Vector3, parent: THREE.Quaternion, to: THREE.Vector3, pole: THREE.Vector3) => {
      const { first, second } = reach(from, to, pole, l.a, l.b), axis = first.clone().cross(second).normalize();
      const q1 = align(l.dir, l.axis, first, axis), q2 = align(l.dir2, l.axis, second, axis);
      l.upper.quaternion.copy(parent).invert().multiply(q1);
      l.lower.quaternion.copy(q1).invert().multiply(q2);
      /* The joint itself takes half the bend, which keeps elbows and knees round. */
      l.half.quaternion.identity().slerp(l.lower.quaternion, 0.5);
      return q2;
    };
    for (const n of [0, 1] as const) {
      const arm = arms[n], leg = legs[n];
      const shoulder = clav[n].position.clone().add(arm.upper.position).applyQuaternion(qTop).add(top);
      const fore = solve(arm, shoulder, qTop, V(n ? p.wristR : p.wristL), V(n ? p.elbowR : p.elbowL));
      const outward = new THREE.Vector3(0, 0, 1).cross(arm.dir).multiplyScalar(n ? -1 : 1);
      const held = align(arm.dir2, outward, V(n ? p.fingersR : p.fingersL).normalize(), V(n ? p.backR : p.backL).normalize());
      arm.end.quaternion.identity().slerp(fore.clone().invert().multiply(held), Math.min(1, Math.max(0, p.grip[n])));
      const hipJoint = leg.upper.position.clone().applyQuaternion(qHips).add(hips.position);
      const shin = solve(leg, hipJoint, qHips, V(n ? p.ankleR : p.ankleL), V(n ? p.kneeR : p.kneeL));
      const foot = n ? p.footR : p.footL;
      leg.end.quaternion.copy(shin).invert().multiply(turn([foot[0], foot[1], 0]));
    }
  };

  const laptop = buildLaptop(mark);
  root.add(laptop.group);
  return {
    root, laptop, apply,
    wear(outfit: "boxer" | "coder") { for (const o of boxer) o.visible = outfit === "boxer"; for (const o of coder) o.visible = outfit === "coder"; laptop.group.visible = outfit === "coder"; },
    blink(closed: boolean) { face.map = closed ? shut : open; },
  };
}
export type Figure = Awaited<ReturnType<typeof loadFigure>>;

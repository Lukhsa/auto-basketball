import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { COURTS, PLAYER } from "./data";
import type { Actor, Match } from "./match";
interface Figure {
  root: TransformNode;
  arms: TransformNode[];
  legs: TransformNode[];
  label: HTMLElement;
  ring: Mesh;
}
const colors = ["#58dfc1", "#ff8a7c"];
export class CourtView {
  private engine?: Engine;
  private scene?: Scene;
  private camera?: UniversalCamera;
  private ctx?: CanvasRenderingContext2D;
  private figures = new Map<string, Figure>();
  private ball?: Mesh;
  private key = "";
  private materials = new Map<string, StandardMaterial>();
  private observer: ResizeObserver;
  readonly mode: string;
  private canvas: HTMLCanvasElement;
  constructor(
    private host: HTMLElement,
    flat = false,
  ) {
    this.canvas = document.createElement("canvas");
    this.canvas.setAttribute("aria-label", "Live basketball court");
    host.replaceChildren(this.canvas);
    try {
      if (flat) throw Error("Tactical view");
      this.engine = new Engine(this.canvas, true, {
        preserveDrawingBuffer: false,
        stencil: true,
      });
      this.mode = "3D stand-ins";
    } catch {
      this.canvas.remove();
      this.canvas = document.createElement("canvas");
      this.canvas.setAttribute("aria-label", "Live tactical basketball court");
      host.append(this.canvas);
      this.ctx = this.canvas.getContext("2d")!;
      this.mode = flat ? "Tactical view" : "2D compatibility view";
    }
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
  }
  private resize() {
    const r = this.host.getBoundingClientRect();
    if (this.engine) {
      this.engine.resize();
      if (this.camera) {
        const aspect = r.width / Math.max(1, r.height);
        this.camera.orthoLeft = -10.6;
        this.camera.orthoRight = 10.6;
        this.camera.orthoTop = 10.6 / aspect;
        this.camera.orthoBottom = -10.6 / aspect;
      }
    } else {
      const d = Math.min(2, devicePixelRatio || 1);
      this.canvas.width = Math.max(1, r.width * d);
      this.canvas.height = Math.max(1, r.height * d);
    }
  }
  private mat(hex: string) {
    let m = this.materials.get(hex);
    if (!m) {
      m = new StandardMaterial(hex, this.scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(0.08, 0.08, 0.08);
      this.materials.set(hex, m);
    }
    return m;
  }
  private box(
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    parent?: TransformNode,
  ) {
    const mesh = MeshBuilder.CreateBox(
      name,
      { width: w, height: h, depth: d },
      this.scene,
    );
    mesh.position.set(x, y, z);
    mesh.material = this.mat(color);
    if (parent) mesh.parent = parent;
    return mesh;
  }
  private sphere(
    name: string,
    x: number,
    y: number,
    z: number,
    size: number,
    color: string,
    parent?: TransformNode,
  ) {
    const mesh = MeshBuilder.CreateSphere(
      name,
      { diameter: size, segments: 12 },
      this.scene,
    );
    mesh.position.set(x, y, z);
    mesh.material = this.mat(color);
    if (parent) mesh.parent = parent;
    return mesh;
  }
  private line(points: number[][], color = "#eee8cf") {
    const l = MeshBuilder.CreateLines(
      "court-line",
      { points: points.map((p) => new Vector3(p[0], 0.025, p[1])) },
      this.scene,
    );
    l.color = Color3.FromHexString(color);
  }
  private circle(x: number, z: number, r: number) {
    this.line(
      Array.from({ length: 65 }, (_, i) => [
        x + Math.cos((i / 64) * Math.PI * 2) * r,
        z + Math.sin((i / 64) * Math.PI * 2) * r,
      ]),
    );
  }
  private setup(m: Match) {
    this.key = m.actors.map((a) => a.uid).join(",") + m.teams[0].court;
    for (const f of this.figures.values()) f.label.remove();
    this.figures.clear();
    this.scene?.dispose();
    this.materials.clear();
    if (!this.engine) return;
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.035, 0.072, 0.087, 1);
    this.camera = new UniversalCamera(
      "broadcast",
      new Vector3(0, 20, -15),
      this.scene,
    );
    this.camera.setTarget(new Vector3(0, 0, 0));
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    this.camera.minZ = 0.1;
    this.resize();
    new HemisphericLight("sky", new Vector3(0, 1, 0), this.scene).intensity =
      0.9;
    const sun = new DirectionalLight(
      "sun",
      new Vector3(-0.4, -1, 0.3),
      this.scene,
    );
    sun.intensity = 0.7;
    const palette = COURTS[m.teams[0].court];
    this.box("island", 0, -0.5, 0, 20, 0.65, 12, palette.edge);
    this.box("court", 0, -0.12, 0, 16, 0.24, 8, palette.wood);
    for (let i = -15; i < 16; i++)
      this.line(
        [
          [i * 0.5, -4],
          [i * 0.5, 4],
        ],
        "#9b805d",
      );
    this.line([
      [-8, -4],
      [8, -4],
      [8, 4],
      [-8, 4],
      [-8, -4],
    ]);
    this.line([
      [0, -4],
      [0, 4],
    ]);
    this.circle(0, 0, 1.05);
    for (const s of [-1, 1]) {
      this.box("paint", s * 6.3, 0.005, 0, 3.4, 0.015, 3.3, palette.paint);
      this.line([
        [s * 8, -1.65],
        [s * 4.6, -1.65],
        [s * 4.6, 1.65],
        [s * 8, 1.65],
      ]);
      this.circle(s * 4.6, 0, 0.85);
      const arc = Array.from({ length: 51 }, (_, i) => {
        const angle = -Math.PI / 2 + (i / 50) * Math.PI;
        return [s * (7.3 - Math.cos(angle) * 4.6), Math.sin(angle) * 4.6];
      }).filter((p) => Math.abs(p[1]) < 3.85);
      this.line(arc);
      this.box("post", s * 8.5, 1.35, 0, 0.16, 2.7, 0.18, "#20383d");
      this.box("arm", s * 8, 2.6, 0, 1.2, 0.12, 0.12, "#eff1df");
      this.box("backboard", s * 7.65, 2.5, 0, 0.12, 1.05, 1.5, "#d7ebe4");
      const ring = MeshBuilder.CreateTorus(
        "hoop",
        { diameter: 0.6, thickness: 0.065, tessellation: 24 },
        this.scene,
      );
      ring.position.set(s * 7.3, 2.2, 0);
      ring.material = this.mat("#ff9a53");
      for (let j = 0; j < 8; j++) {
        const ang = (j / 8) * Math.PI * 2;
        const net = MeshBuilder.CreateLines(
          "net",
          {
            points: [
              new Vector3(
                s * 7.3 + Math.cos(ang) * 0.26,
                2.16,
                Math.sin(ang) * 0.26,
              ),
              new Vector3(
                s * 7.3 + Math.cos(ang) * 0.15,
                1.78,
                Math.sin(ang) * 0.15,
              ),
            ],
          },
          this.scene,
        );
        net.color = Color3.White();
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = -7 + i * 2.3;
      this.box("bench-seat", x, 0.4, 5.1, 1.45, 0.2, 0.7, "#203b41");
      this.box("bench-back", x, 0.8, 5.4, 1.45, 0.7, 0.12, "#294c50");
      if (m.teams[0].court === "forest") {
        this.box("trunk", x, 1.2, 5.8, 0.25, 2.4, 0.25, "#664e34");
        const tree = this.sphere("canopy", x, 2.7, 5.8, 1.9, "#467956");
        tree.scaling.y = 1.5;
      } else if (m.teams[0].court === "rooftop")
        this.box(
          "distant-building",
          x,
          1.2 + (i % 3) * 0.5,
          6.1,
          1.5,
          2.4 + (i % 3),
          1.4,
          "#263e50",
        );
      else if (m.teams[0].court === "cage") {
        this.box("fence-post", x, 1.2, 5.8, 0.09, 2.4, 0.09, "#809b96");
      }
    }
    if (m.teams[0].court === "cage")
      for (let y = 0.4; y < 2.5; y += 0.4)
        this.box("fence-wire", 0, y, 5.8, 16, 0.025, 0.025, "#667c77");
    if (m.teams[0].court === "beach") {
      this.box("water", 0, -0.4, 7.5, 20, 0.05, 2, "#2b878f");
      this.box("boardwalk", 0, -0.2, 5.8, 19, 0.15, 0.8, "#d2ad74");
    }
    for (const a of m.actors) this.makeFigure(a);
    this.ball = this.sphere("basketball", 0, 0.9, 0, 0.32, "#ff9c45");
  }
  private makeFigure(a: Actor) {
    const root = new TransformNode(a.uid, this.scene),
      p = PLAYER[a.id],
      big = p.position === "Big",
      scale = big ? 1.14 : 1;
    root.scaling.setAll(scale);
    const skin = ["#b5764d", "#d79e70", "#80583e", "#c28555"][p.number % 4],
      shirt = colors[a.side];
    this.box("jersey", 0, 0.83, 0, 0.46, 0.56, 0.3, shirt, root);
    this.box("shorts", 0, 0.49, 0, 0.45, 0.24, 0.32, "#203d46", root);
    this.sphere("head", 0, 1.29, 0, 0.38, skin, root);
    this.sphere("hair", 0, 1.42, -0.025, 0.34, "#253032", root);
    this.box("nose", 0, 1.28, 0.19, 0.08, 0.08, 0.1, skin, root);
    const arms: TransformNode[] = [],
      legs: TransformNode[] = [];
    for (const s of [-1, 1]) {
      const arm = new TransformNode("shoulder", this.scene);
      arm.parent = root;
      arm.position.set(s * 0.3, 1.02, 0);
      this.box("arm", 0, -0.23, 0, 0.13, 0.46, 0.14, skin, arm);
      this.box("wrist", 0, -0.43, 0, 0.145, 0.08, 0.15, "#eeeee3", arm);
      arms.push(arm);
      const leg = new TransformNode("hip", this.scene);
      leg.parent = root;
      leg.position.set(s * 0.13, 0.48, 0);
      this.box("leg", 0, -0.19, 0, 0.15, 0.38, 0.17, skin, leg);
      this.box("shoe", 0, -0.4, 0.07, 0.2, 0.13, 0.32, "#ecede0", leg);
      legs.push(leg);
    }
    const ring = MeshBuilder.CreateTorus(
      "team-ring",
      { diameter: 0.78, thickness: 0.04, tessellation: 24 },
      this.scene,
    );
    ring.parent = root;
    ring.position.y = 0.03;
    ring.material = this.mat(shirt);
    const label = document.createElement("span");
    label.className = "court-label";
    label.textContent = `${p.name} ${"★".repeat(a.star)}`;
    label.style.color = shirt;
    this.host.append(label);
    this.figures.set(a.uid, { root, arms, legs, label, ring });
  }
  render(m: Match) {
    const key = m.actors.map((a) => a.uid).join(",") + m.teams[0].court;
    if (this.key !== key) this.setup(m);
    if (this.ctx) {
      this.draw2d(m);
      return;
    }
    if (!this.scene || !this.engine || !this.camera) return;
    for (const a of m.actors) {
      const f = this.figures.get(a.uid)!;
      f.root.position.set(a.x, 0, a.z);
      f.root.rotation.y = a.facing;
      const jump =
        ["shoot", "dunk", "block", "rebound"].includes(a.action) &&
        a.until > m.time
          ? Math.sin(Math.max(0, 1 - (a.until - m.time) / 0.95) * Math.PI) *
            0.35
          : 0;
      f.root.position.y = jump;
      f.legs.forEach(
        (l, i) =>
          (l.rotation.x =
            a.action === "run"
              ? Math.sin(m.time * 12 + i * Math.PI) * 0.45
              : 0),
      );
      f.arms.forEach(
        (l, i) =>
          (l.rotation.x = ["shoot", "dunk", "block"].includes(a.action)
            ? -2.5
            : a.action === "pass"
              ? -1.2
              : a.action === "screen"
                ? -0.6
                : a.action === "run"
                  ? Math.sin(m.time * 12 + i * Math.PI) * -0.5
                  : 0),
      );
      f.ring.scaling.setAll(a.uid === m.ball.holder ? 1.25 : 1);
    }
    this.ball!.position.set(m.ball.x, m.ball.y, m.ball.z);
    this.ball!.rotation.z = m.time * 5;
    this.scene.render();
    const r = this.host.getBoundingClientRect();
    for (const a of m.actors) {
      const pos = Vector3.Project(
        new Vector3(a.x, 1.85, a.z),
        Matrix.Identity(),
        this.scene.getTransformMatrix(),
        this.camera.viewport.toGlobal(
          this.engine.getRenderWidth(),
          this.engine.getRenderHeight(),
        ),
      );
      const label = this.figures.get(a.uid)!.label;
      label.style.left = `${(pos.x / this.engine.getRenderWidth()) * r.width}px`;
      label.style.top = `${(pos.y / this.engine.getRenderHeight()) * r.height}px`;
    }
  }
  private draw2d(m: Match) {
    const c = this.ctx!,
      w = this.canvas.width,
      h = this.canvas.height,
      scale = Math.min(w / 19, h / 11),
      ox = w / 2,
      oy = h / 2;
    const point = (x: number, z: number) => [ox + x * scale, oy + z * scale];
    const pal = COURTS[m.teams[0].court];
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#0d2028";
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(ox, oy);
    c.scale(scale, scale);
    c.fillStyle = pal.edge;
    c.fillRect(-9, -5, 18, 10);
    c.fillStyle = pal.wood;
    c.fillRect(-8, -4, 16, 8);
    c.strokeStyle = "#ffffff15";
    c.lineWidth = 0.02;
    for (let x = -8; x <= 8; x += 0.5) {
      c.beginPath();
      c.moveTo(x, -4);
      c.lineTo(x, 4);
      c.stroke();
    }
    c.strokeStyle = "#f2ebd8";
    c.lineWidth = 0.045;
    c.strokeRect(-8, -4, 16, 8);
    c.beginPath();
    c.moveTo(0, -4);
    c.lineTo(0, 4);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 1, 0, Math.PI * 2);
    c.stroke();
    for (const s of [-1, 1]) {
      c.fillStyle = pal.paint;
      c.fillRect(s < 0 ? -8 : 4.6, -1.65, 3.4, 3.3);
      c.strokeRect(s < 0 ? -8 : 4.6, -1.65, 3.4, 3.3);
      c.save();
      c.scale(s, 1);
      c.beginPath();
      c.arc(7.3, 0, 4.6, Math.PI * 0.66, Math.PI * 1.34);
      c.stroke();
      c.strokeStyle = "#ffffff";
      c.lineWidth = 0.13;
      c.beginPath();
      c.moveTo(7.7, -0.7);
      c.lineTo(7.7, 0.7);
      c.stroke();
      c.strokeStyle = "#ffa653";
      c.lineWidth = 0.07;
      c.beginPath();
      c.arc(7.3, 0, 0.28, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    c.restore();
    for (const a of [...m.actors].sort((a, b) => a.z - b.z)) {
      const [x, y] = point(a.x, a.z),
        r = scale * (PLAYER[a.id].position === "Big" ? 0.32 : 0.28);
      c.fillStyle = "#0005";
      c.beginPath();
      c.ellipse(x, y + r * 0.4, r * 1.3, r * 0.65, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = colors[a.side];
      c.strokeStyle = a.uid === m.ball.holder ? "#fff3a0" : "#102b34";
      c.lineWidth = a.uid === m.ball.holder ? 3 : 2;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#112a31";
      c.font = `bold ${Math.max(10, scale * 0.24)}px system-ui`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(String(PLAYER[a.id].number), x, y);
      c.font = `600 ${Math.max(10, scale * 0.22)}px system-ui`;
      c.lineWidth = 3;
      c.strokeStyle = "#112329";
      c.strokeText(`${PLAYER[a.id].name} ${"★".repeat(a.star)}`, x, y - r - 8);
      c.fillStyle = "#fcf8e5";
      c.fillText(`${PLAYER[a.id].name} ${"★".repeat(a.star)}`, x, y - r - 8);
    }
    const [bx, by] = point(m.ball.x, m.ball.z);
    c.fillStyle = "#0004";
    c.beginPath();
    c.ellipse(bx, by + 6, scale * 0.18, scale * 0.09, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffa044";
    c.strokeStyle = "#542e19";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(bx, by - m.ball.y * scale * 0.3, scale * 0.15, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  dispose() {
    this.observer.disconnect();
    for (const f of this.figures.values()) f.label.remove();
    this.scene?.dispose();
    this.engine?.dispose();
    this.host.replaceChildren();
  }
}

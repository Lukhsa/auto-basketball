import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/core/Culling/ray";
import { Owned, UNITS, Side, ROLES } from "./data";
import type { Battle, TeamConfig, SimEvent } from "./sim";
import type { Profile } from "./state";
interface Token {
  root: TransformNode;
  arms: TransformNode[];
  legs: TransformNode[];
  body: Mesh;
  base: Mesh;
  bar: Mesh;
  label: HTMLDivElement;
  def: string;
  side: Side;
  star: number;
  home: Vector3;
}
interface Effect {
  mesh: Mesh;
  end: number;
  born: number;
  kind: "ring" | "beam";
}
export class Arena {
  engine: Engine;
  scene: Scene;
  camera: UniversalCamera;
  tokens = new Map<string, Token>();
  tiles: Mesh[] = [];
  balls = new Map<number, Mesh>();
  effects: Effect[] = [];
  floaters: { el: HTMLElement; pos: Vector3; end: number; born: number }[] = [];
  selected: string | null = null;
  hover: string | null = null;
  now = 0;
  motion = true;
  showGrid = true;
  private shadow: ShadowGenerator;
  private glow: GlowLayer;
  private mats = new Map<string, StandardMaterial>();
  private observer: ResizeObserver;
  private homeColor = "#51dac2";
  private court: Mesh;
  private supports: TransformNode[] = [];
  private raf = 0;
  private down: { uid: string | null; x: number; y: number } | null = null;
  onSelect: (uid: string) => void = () => {};
  onTile: (col: number, row: number, uid?: string) => void = () => {};
  onFrame: (dt: number) => void = () => {};
  private last = performance.now();
  private live: Battle | null = null;
  constructor(
    public canvas: HTMLCanvasElement,
    private overlay: HTMLElement,
  ) {
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      adaptToDeviceRatio: false,
    });
    this.engine.setHardwareScalingLevel(
      Math.max(1, window.devicePixelRatio / 1.35),
    );
    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.scene.clearColor = new Color4(0.035, 0.055, 0.085, 1);
    this.camera = new UniversalCamera(
      "camera",
      new Vector3(0, 21, -19),
      this.scene,
    );
    this.camera.setTarget(new Vector3(0, 0, 0));
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    const hemi = new HemisphericLight("sky", new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.85;
    hemi.groundColor = new Color3(0.15, 0.18, 0.25);
    const light = new DirectionalLight(
      "key",
      new Vector3(-0.5, -1, 0.6),
      this.scene,
    );
    light.position = new Vector3(5, 14, -8);
    light.intensity = 1.3;
    this.shadow = new ShadowGenerator(1024, light);
    this.shadow.useBlurExponentialShadowMap = true;
    this.shadow.blurKernel = 12;
    this.glow = new GlowLayer("glow", this.scene, { blurKernelSize: 32 });
    this.glow.intensity = 0.24;
    this.box("plinth", new Vector3(0, -0.22, 0), [18.4, 0.45, 10.4], "#172e3c");
    this.court = this.box(
      "court",
      new Vector3(0, 0.01, 0),
      [17.8, 0.12, 9.6],
      "#24434c",
    );
    this.court.receiveShadows = true;
    for (let c = 0; c < 12; c++)
      for (let r = 0; r < 6; r++) {
        const tile = this.box(
          "tile",
          this.position(c, r, 0.09),
          [1.25, 0.035, 1.25],
          c < 6 ? "#2b5058" : "#463d54",
        );
        tile.metadata = { col: c, row: r };
        tile.receiveShadows = true;
        this.tiles.push(tile);
      }
    this.line(
      "edge",
      [
        [-8.15, -4.1],
        [8.15, -4.1],
        [8.15, 4.1],
        [-8.15, 4.1],
        [-8.15, -4.1],
      ],
      "#8dafb3",
    );
    this.line(
      "mid",
      [
        [0, -4.1],
        [0, 4.1],
      ],
      "#8dafb3",
    );
    this.circle("center", 0, 0, 1.12, "#9db9ba");
    for (const s of [-1, 1]) {
      this.line(
        "paint",
        [
          [s * 8.15, -1.7],
          [s * 5.2, -1.7],
          [s * 5.2, 1.7],
          [s * 8.15, 1.7],
        ],
        "#8dafb3",
      );
      this.circle("freethrow", s * 5.2, 0, 1.4, "#8dafb3");
      const arc: number[][] = [];
      for (let j = 0; j <= 50; j++) {
        const a = -1.08 + (j / 50) * 2.16;
        arc.push([s * (8.15 - 4.5 * Math.cos(a)), 4.5 * Math.sin(a)]);
      }
      this.line("arc", arc, "#6b939c");
      this.hoop(s);
    }
    // Small rooftop backdrop, deliberately built from lightweight primitives.
    for (let i = 0; i < 20; i++) {
      const x = -14 + i * 1.5;
      this.box(
        "skyline",
        new Vector3(x, 1 + ((i * 7) % 5) * 0.35, 9),
        [1.2, 2 + ((i * 7) % 5) * 0.7, 1.2],
        "#152533",
      );
    }
    for (const x of [-9, 9]) {
      this.box(
        "lightpost",
        new Vector3(x, 1.4, 4.8),
        [0.08, 3, 0.08],
        "#658493",
      );
      this.box(
        "lamp",
        new Vector3(x, 2.9, 4.8),
        [0.7, 0.1, 0.25],
        "#fff1ca",
        true,
      );
    }
    this.scene.onPointerObservable.add((info) => {
      if (info.type === PointerEventTypes.POINTERDOWN) {
        const e = info.event as PointerEvent;
        const picked = info.pickInfo?.pickedMesh;
        const benchSelection =
          this.selected && !this.tokens.has(this.selected)
            ? this.selected
            : null;
        this.down = {
          uid: benchSelection ?? picked?.metadata?.uid ?? null,
          x: e.clientX,
          y: e.clientY,
        };
        if (this.down.uid && !benchSelection) this.onSelect(this.down.uid);
      }
      if (info.type === PointerEventTypes.POINTERUP) {
        const e = info.event as PointerEvent;
        const dragging =
          this.down &&
          Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 5;
        const fromBench = this.down?.uid && !this.tokens.has(this.down.uid);
        const tile =
          dragging || fromBench ? this.pickTile(e.clientX, e.clientY) : null;
        const data = info.pickInfo?.pickedMesh?.metadata;
        if (tile) this.onTile(tile.col, tile.row, this.down?.uid ?? undefined);
        else if (data?.col !== undefined)
          this.onTile(data.col, data.row, this.down?.uid ?? undefined);
        this.down = null;
      }
    });
    canvas.addEventListener("dragover", (e) => e.preventDefault());
    canvas.addEventListener("drop", (e) => {
      e.preventDefault();
      const uid = e.dataTransfer?.getData("text/plain");
      const tile = this.pickTile(e.clientX, e.clientY);
      if (uid && tile) this.onTile(tile.col, tile.row, uid);
    });
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement!);
    this.resize();
    this.engine.runRenderLoop(() => {
      const time = performance.now(),
        dt = Math.min(0.1, (time - this.last) / 1000);
      this.last = time;
      this.onFrame(dt);
      this.now += dt;
      this.animate(dt);
      this.scene.render();
      this.labels();
    });
  }
  private pickTile(x: number, y: number) {
    const rect = this.canvas.getBoundingClientRect();
    return this.scene.pick(
      x - rect.left,
      y - rect.top,
      (m) => m.metadata?.col !== undefined,
    )?.pickedMesh?.metadata as { col: number; row: number } | undefined;
  }
  private material(color: string, glow = false) {
    const key = color + glow;
    if (this.mats.has(key)) return this.mats.get(key)!;
    const m = new StandardMaterial(key, this.scene);
    m.diffuseColor = Color3.FromHexString(color);
    m.specularColor = new Color3(0.12, 0.12, 0.12);
    if (glow) m.emissiveColor = Color3.FromHexString(color).scale(0.7);
    this.mats.set(key, m);
    return m;
  }
  private box(
    name: string,
    p: Vector3,
    size: number[],
    color: string,
    glow = false,
  ) {
    const m = MeshBuilder.CreateBox(
      name,
      { width: size[0], height: size[1], depth: size[2] },
      this.scene,
    );
    m.position = p;
    m.material = this.material(color, glow);
    return m;
  }
  private sphere(name: string, p: Vector3, size: number[], color: string) {
    const m = MeshBuilder.CreateSphere(
      name,
      { diameter: 1, segments: 12 },
      this.scene,
    );
    m.position = p;
    m.scaling.set(size[0], size[1], size[2]);
    m.material = this.material(color);
    return m;
  }
  private line(name: string, points: number[][], color: string) {
    const m = MeshBuilder.CreateLines(
      name,
      { points: points.map((p) => new Vector3(p[0], 0.13, p[1])) },
      this.scene,
    );
    m.color = Color3.FromHexString(color);
    m.isPickable = false;
    return m;
  }
  private circle(name: string, x: number, z: number, r: number, color: string) {
    return this.line(
      name,
      Array.from({ length: 65 }, (_, i) => [
        x + Math.cos((i / 64) * Math.PI * 2) * r,
        z + Math.sin((i / 64) * Math.PI * 2) * r,
      ]),
      color,
    );
  }
  private hoop(side: number) {
    const x = side * 8.15;
    this.box(
      "pole",
      new Vector3(side * 8.7, 1.35, 0),
      [0.12, 2.7, 0.12],
      "#a8bbc3",
    );
    this.box(
      "hoop-arm",
      new Vector3(side * 8.4, 2.55, 0),
      [0.6, 0.09, 0.09],
      "#a8bbc3",
    );
    this.box(
      "backboard",
      new Vector3(side * 8.15, 2.65, 0),
      [0.09, 1.05, 1.6],
      "#d6e3dd",
    );
    this.box(
      "target",
      new Vector3(side * 8.08, 2.5, 0),
      [0.03, 0.48, 0.66],
      "#25434a",
    );
    const rim = MeshBuilder.CreateTorus(
      "rim",
      { diameter: 0.78, thickness: 0.065, tessellation: 32 },
      this.scene,
    );
    rim.position.set(side * 7.75, 2.3, 0);
    rim.material = this.material("#ffad5b", true);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const net = MeshBuilder.CreateLines(
        "net",
        {
          points: [
            new Vector3(
              side * 7.75 + Math.cos(a) * 0.37,
              2.3,
              Math.sin(a) * 0.37,
            ),
            new Vector3(
              side * 7.75 + Math.cos(a + 0.1) * 0.22,
              1.87,
              Math.sin(a + 0.1) * 0.22,
            ),
          ],
        },
        this.scene,
      );
      net.color = Color3.FromHexString("#a5c2c9");
      net.isPickable = false;
    }
  }
  position(col: number, row: number, y = 0.15) {
    return new Vector3((col - 5.5) * 1.3, y, (row - 2.5) * 1.3);
  }
  resize() {
    this.engine.resize();
    const a = this.engine.getRenderWidth() / this.engine.getRenderHeight();
    const halfW = Math.max(10.3, 6 * a);
    this.camera.orthoLeft = -halfW;
    this.camera.orthoRight = halfW;
    this.camera.orthoTop = halfW / a;
    this.camera.orthoBottom = -halfW / a;
  }
  configure(p: Profile) {
    this.motion = p.settings.motion;
    this.homeColor =
      p.jersey === "gold"
        ? "#ffc36a"
        : p.jersey === "violet"
          ? "#c397ff"
          : "#51dac2";
    this.scene.clearColor =
      p.court === "sunset"
        ? new Color4(0.12, 0.07, 0.11, 1)
        : new Color4(0.035, 0.055, 0.085, 1);
    this.court.material = this.material(
      p.court === "sunset"
        ? "#694f4a"
        : p.court === "neon"
          ? "#292749"
          : "#24434c",
    );
    this.scene.shadowsEnabled = p.settings.quality === "high";
    this.glow.isEnabled = p.settings.quality === "high";
    this.engine.setHardwareScalingLevel(
      p.settings.quality === "low" ? 1.7 : Math.max(1, devicePixelRatio / 1.35),
    );
  }
  private token(u: Owned, side: Side) {
    const d = UNITS[u.def],
      root = new TransformNode(u.uid, this.scene);
    root.position = this.position(side === 0 ? u.col : 11 - u.col, u.row);
    root.scaling.setAll(1 + (u.star - 1) * 0.07);
    const color = side === 0 ? this.homeColor : "#f184a4";
    const dark = side === 0 ? "#215c60" : "#643750";
    const width = d.shape === "big" ? 0.58 : d.shape === "slim" ? 0.35 : 0.44;
    const height = d.shape === "big" ? 1.1 : 0.98;
    const skin = ["#b97e5a", "#d5a580", "#82513d"][d.number % 3];
    const add = (m: Mesh) => {
      m.parent = root;
      m.metadata = { uid: u.uid };
      this.shadow.addShadowCaster(m);
      return m;
    };
    const torso = MeshBuilder.CreateCylinder(
      "jersey",
      {
        height: 0.58,
        diameterTop: width * 1.5,
        diameterBottom: width * 1.15,
        tessellation: 12,
      },
      this.scene,
    );
    torso.position.y = 0.78;
    torso.material = this.material(color);
    add(torso);
    add(
      this.sphere(
        "head",
        new Vector3(0, height + 0.28, 0),
        [0.43, 0.47, 0.41],
        skin,
      ),
    );
    add(
      this.sphere(
        "hair",
        new Vector3(0, height + 0.46, 0.03),
        [0.45, 0.2, 0.42],
        "#222734",
      ),
    );
    if (d.number % 2 === 0)
      add(
        this.box(
          "headband",
          new Vector3(0, height + 0.35, -0.19),
          [0.39, 0.07, 0.06],
          "#eee9da",
        ),
      );
    for (const x of [-0.085, 0.085])
      add(
        this.sphere(
          "eye",
          new Vector3(x, height + 0.3, -0.2),
          [0.04, 0.05, 0.025],
          "#172735",
        ),
      );
    const shorts = add(
      this.box(
        "shorts",
        new Vector3(0, 0.46, 0),
        [width * 1.15, 0.25, 0.37],
        dark,
      ),
    );
    const legs: TransformNode[] = [],
      arms: TransformNode[] = [];
    for (const s of [-1, 1]) {
      const leg = new TransformNode("leg", this.scene);
      leg.parent = root;
      leg.position.set(s * width * 0.32, 0.43, 0);
      const calf = this.box(
        "calf",
        new Vector3(0, -0.13, 0),
        [0.15, 0.29, 0.16],
        skin,
      );
      calf.parent = leg;
      calf.metadata = { uid: u.uid };
      const shoe = this.box(
        "shoe",
        new Vector3(0, -0.3, -0.07),
        [0.22, 0.13, 0.36],
        "#e2e9de",
      );
      shoe.parent = leg;
      shoe.metadata = { uid: u.uid };
      legs.push(leg);
      const arm = new TransformNode("arm", this.scene);
      arm.parent = root;
      arm.position.set(s * width * 0.68, 0.95, 0);
      const upper = this.sphere(
        "arm-mesh",
        new Vector3(s * 0.05, -0.16, -0.02),
        [0.17, 0.39, 0.18],
        skin,
      );
      upper.parent = arm;
      upper.metadata = { uid: u.uid };
      const hand = this.sphere(
        "hand",
        new Vector3(s * 0.05, -0.35, -0.07),
        [0.16, 0.17, 0.16],
        skin,
      );
      hand.parent = arm;
      arms.push(arm);
    }
    const shirt = MeshBuilder.CreatePlane("number", { size: 0.29 }, this.scene);
    shirt.parent = root;
    shirt.position.set(0, 0.78, -width * 0.63);
    const tex = new DynamicTexture(
      "number" + u.uid,
      { width: 128, height: 128 },
      this.scene,
      false,
    );
    tex.hasAlpha = true;
    tex.drawText(
      String(d.number),
      null,
      90,
      "bold 78px Arial",
      "#ffffff",
      "transparent",
      true,
    );
    const num = new StandardMaterial("number", this.scene);
    num.diffuseTexture = tex;
    num.opacityTexture = tex;
    num.emissiveColor = Color3.White();
    num.disableLighting = true;
    shirt.material = num;
    shirt.metadata = { uid: u.uid };
    const base = MeshBuilder.CreateTorus(
      "base",
      { diameter: 0.95, thickness: 0.04, tessellation: 32 },
      this.scene,
    );
    base.parent = root;
    base.position.y = 0.035;
    base.material = this.material(
      u.star === 3 ? "#d3a3ff" : u.star === 2 ? "#ffcc71" : color,
      true,
    );
    base.isPickable = false;
    const bar = add(
      this.box(
        "charge",
        new Vector3(0, 1.87, 0),
        [0.65, 0.045, 0.06],
        color,
        true,
      ),
    );
    bar.isPickable = false;
    const label = document.createElement("div");
    label.className = "unit-label " + (side ? "away" : "home");
    label.innerHTML = `<b>${d.name}</b><span>${"★".repeat(u.star)}</span>`;
    label.style.pointerEvents = "none";
    this.overlay.append(label);
    const token = {
      root,
      arms,
      legs,
      body: torso,
      base,
      bar,
      label,
      def: u.def,
      side,
      star: u.star,
      home: root.position.clone(),
    };
    this.tokens.set(u.uid, token);
    return token;
  }
  setTeams(home: TeamConfig, away: TeamConfig) {
    for (const token of this.tokens.values()) {
      token.root.getChildMeshes().forEach((m) => {
        if (m.name === "number") {
          (m.material as StandardMaterial)?.diffuseTexture?.dispose();
          m.material?.dispose();
        }
      });
      token.root.dispose(false);
      token.label.remove();
    }
    this.tokens.clear();
    this.clearEffects();
    this.live = null;
    for (const side of [0, 1] as Side[])
      for (const u of [home, away][side].units) this.token(u, side);
    this.supports.forEach((s) => s.dispose());
    this.supports = [];
    for (const side of [0, 1] as Side[]) {
      const t = [home, away][side];
      if (t.coach) this.staff(side, "coach", t.supportRow);
      if (t.support) this.staff(side, t.support, t.supportRow);
    }
  }
  private staff(side: Side, kind: string, row: number) {
    const root = new TransformNode(kind + side, this.scene);
    root.position.set(
      (side === 0 ? -1 : 1) * (kind === "coach" ? 3.2 : 5.1),
      0.2,
      -5,
    );
    const color = side === 0 ? this.homeColor : "#f184a4";
    const body = this.box(
      "staff-body",
      new Vector3(0, 0.5, 0),
      [0.42, 0.65, 0.33],
      kind === "coach" ? "#dde2d1" : color,
    );
    body.parent = root;
    const head = this.sphere(
      "staff-head",
      new Vector3(0, 1, 0),
      kind === "mascot" ? [0.64, 0.64, 0.54] : [0.35, 0.4, 0.35],
      kind === "mascot" ? "#ffc36a" : "#bb8665",
    );
    head.parent = root;
    if (kind === "coach") {
      const board = this.box(
        "clipboard",
        new Vector3(0.22, 0.6, -0.25),
        [0.2, 0.3, 0.05],
        "#e7cda0",
      );
      board.parent = root;
    }
    if (kind === "mascot") {
      for (const x of [-0.27, 0.27]) {
        const ear = this.sphere(
          "ear",
          new Vector3(x, 1.27, 0),
          [0.2, 0.2, 0.15],
          "#ffc36a",
        );
        ear.parent = root;
      }
    }
    this.supports.push(root);
  }
  setGrid(on: boolean) {
    this.showGrid = on;
    for (const tile of this.tiles) tile.visibility = on ? 1 : 0.18;
  }
  select(uid: string | null) {
    this.selected = uid;
    for (const [id, t] of this.tokens) {
      t.base.scaling.setAll(id === uid ? 1.2 : 1);
      t.label.classList.toggle("selected", id === uid);
    }
  }
  highlight(uid: string | null) {
    this.hover = uid;
  }
  update(b: Battle) {
    this.live = b;
    for (const f of b.fighters) {
      const t = this.tokens.get(f.id);
      if (!t) continue;
      t.bar.scaling.x = Math.max(0.02, Math.min(1, f.charge / f.interval));
      t.label.classList.toggle("active", f.action !== "idle");
    }
  }
  emit(e: SimEvent) {
    const token = this.tokens.get(e.actor);
    const target = e.target ? this.tokens.get(e.target) : null;
    const color = e.side === 0 ? this.homeColor : "#ff93ae";
    if (e.type === "score" && token) {
      this.float("+" + e.points, token.home.add(new Vector3(0, 2.2, 0)), color);
      this.ring(new Vector3(e.side === 0 ? 7.75 : -7.75, 2.3, 0), color);
    }
    if (e.type === "block" && token) {
      this.float("BLOCK", token.home.add(new Vector3(0, 2.3, 0)), "#ffcd78");
      this.ring(token.home, color);
    }
    if (e.type === "rebound" && token)
      this.float("REBOUND", token.home.add(new Vector3(0, 2.3, 0)), color);
    if ((e.type === "assist" || e.type === "steal") && token && target) {
      this.beam(
        token.home.add(new Vector3(0, 1, 0)),
        target.home.add(new Vector3(0, 1, 0)),
        e.type === "steal" ? "#d5a2ff" : color,
      );
    }
    if (e.type === "rally") {
      this.float(
        "HYPE RALLY",
        new Vector3(e.side === 0 ? -3 : 3, 2.5, 0),
        "#ffd07c",
      );
      this.ring(new Vector3(e.side === 0 ? -3 : 3, 0.2, 0), "#ffd07c");
    }
  }
  private ring(p: Vector3, color: string) {
    const m = MeshBuilder.CreateTorus(
      "pulse",
      { diameter: 0.5, thickness: 0.035, tessellation: 24 },
      this.scene,
    );
    m.position = p;
    m.material = this.material(color, true);
    m.isPickable = false;
    this.effects.push({
      mesh: m,
      born: this.now,
      end: this.now + 0.7,
      kind: "ring",
    });
  }
  private beam(a: Vector3, b: Vector3, color: string) {
    const m = MeshBuilder.CreateTube(
      "assist",
      { path: [a, b], radius: 0.025, tessellation: 6 },
      this.scene,
    );
    m.material = this.material(color, true);
    m.isPickable = false;
    this.effects.push({
      mesh: m,
      born: this.now,
      end: this.now + 0.35,
      kind: "beam",
    });
  }
  private float(text: string, pos: Vector3, color: string) {
    const el = document.createElement("div");
    el.className = "float-text";
    el.textContent = text;
    el.style.color = color;
    this.overlay.append(el);
    this.floaters.push({ el, pos, end: this.now + 1.2, born: this.now });
  }
  private project(v: Vector3) {
    const p = Vector3.Project(
      v,
      Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      this.camera.viewport.toGlobal(
        this.engine.getRenderWidth(),
        this.engine.getRenderHeight(),
      ),
    );
    return {
      x: (p.x / this.engine.getRenderWidth()) * 100,
      y: (p.y / this.engine.getRenderHeight()) * 100,
    };
  }
  tileScreen(col: number, row: number) {
    const p = this.project(this.position(col, row));
    const r = this.canvas.getBoundingClientRect();
    return {
      x: r.left + (r.width * p.x) / 100,
      y: r.top + (r.height * p.y) / 100,
    };
  }
  private labels() {
    for (const token of this.tokens.values()) {
      const p = this.project(token.root.position.add(new Vector3(0, 2.12, 0)));
      token.label.style.left = p.x + "%";
      token.label.style.top = p.y + "%";
      token.label.classList.toggle("battle", !!this.live);
      token.label.classList.toggle(
        "focus",
        this.hover === token.root.name || this.selected === token.root.name,
      );
    }
    for (const f of this.floaters) {
      const p = this.project(
        f.pos.add(new Vector3(0, (this.now - f.born) * 0.5, 0)),
      );
      f.el.style.left = p.x + "%";
      f.el.style.top = p.y + "%";
      f.el.style.opacity = String(Math.min(1, (f.end - this.now) * 2));
    }
  }
  private animate(dt: number) {
    const b = this.live;
    for (const [id, t] of this.tokens) {
      const f = b?.fighters.find((f) => f.id === id);
      t.root.position.copyFrom(t.home);
      t.root.rotation.y = 0;
      const idle = this.motion ? Math.sin(this.now * 2 + t.home.x) * 0.018 : 0;
      t.root.position.y += idle;
      for (const a of t.arms) a.rotation.x = 0;
      for (const l of t.legs) l.rotation.x = 0;
      if (f && this.motion) {
        if (["shoot", "dunk", "block"].includes(f.action))
          t.root.rotation.y = f.side === 0 ? -Math.PI / 2 : Math.PI / 2;
        const rem = Math.max(0, f.actionUntil - b!.time);
        if (f.action === "shoot" || f.action === "pass") {
          t.arms.forEach((a) => (a.rotation.x = 2.1));
          t.root.position.y += Math.sin(rem * 6) * 0.08;
        }
        if (f.action === "block" || f.action === "rebound") {
          t.arms.forEach((a) => (a.rotation.x = 2.8));
          t.root.position.y += Math.sin(Math.min(1, rem / 0.7) * Math.PI) * 0.7;
        }
        if (f.action === "stun")
          t.root.rotation.z = Math.sin(this.now * 35) * 0.08;
        else t.root.rotation.z = 0;
        const dunk = b!.shots.find(
          (s) => s.from === id && s.dunk && s.born <= b!.time,
        );
        if (dunk) {
          const progress = Math.min(
            1,
            (b!.time - dunk.born) / (dunk.arrival - dunk.born),
          );
          t.root.position.x =
            t.home.x +
            (dunk.side === 0 ? 7.55 - t.home.x : -7.55 - t.home.x) *
              Math.sin((progress * Math.PI) / 2);
          t.root.position.z = t.home.z * (1 - progress);
          t.root.position.y += Math.sin(progress * Math.PI) * 1.7;
          t.arms.forEach((a) => (a.rotation.x = 2.8));
        }
      }
    }
    if (b) {
      const live = new Set(
        b.shots.filter((s) => s.born <= b.time).map((s) => s.id),
      );
      for (const [id, m] of this.balls)
        if (!live.has(id)) {
          m.dispose();
          this.balls.delete(id);
        }
      for (const s of b.shots) {
        if (s.born > b.time) continue;
        let m = this.balls.get(s.id);
        if (!m) {
          m = this.sphere(
            "ball",
            Vector3.Zero(),
            [0.26, 0.26, 0.26],
            s.side === 0 ? "#ffcc71" : "#f48caf",
          );
          m.material = this.material(
            s.side === 0 ? "#ffcc71" : "#f48caf",
            true,
          );
          m.isPickable = false;
          this.balls.set(s.id, m);
        }
        const k = Math.max(
          0,
          Math.min(1, (b.time - s.born) / (s.arrival - s.born)),
        );
        const a = this.position(s.x, s.z, 1.3);
        const goal = new Vector3(s.side === 0 ? 7.75 : -7.75, 2.3, 0);
        m.position.copyFrom(Vector3.Lerp(a, goal, k));
        m.position.y += Math.sin(k * Math.PI) * (s.dunk ? 1.2 : 2.7);
        m.rotation.x += dt * 8;
      }
    }
    for (const e of this.effects) {
      if (e.kind === "ring") e.mesh.scaling.setAll(1 + (this.now - e.born) * 5);
      e.mesh.visibility = Math.max(0, (e.end - this.now) / (e.end - e.born));
    }
    this.effects = this.effects.filter((e) => {
      if (this.now > e.end) {
        e.mesh.dispose();
        return false;
      }
      return true;
    });
    this.floaters = this.floaters.filter((f) => {
      if (this.now > f.end) {
        f.el.remove();
        return false;
      }
      return true;
    });
  }
  clearEffects() {
    this.balls.forEach((m) => m.dispose());
    this.balls.clear();
    this.effects.forEach((e) => e.mesh.dispose());
    this.effects = [];
    this.floaters.forEach((f) => f.el.remove());
    this.floaters = [];
  }
  dispose() {
    this.observer.disconnect();
    this.tokens.forEach((t) => t.label.remove());
    this.engine.dispose();
  }
}

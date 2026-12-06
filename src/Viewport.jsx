"use client";
import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import {
  PARTS,
  center,
  dims,
  canBuild,
  occupancy,
  snapped,
  UNIT_Y,
  MAX_BLOCKS,
} from "./blocks.mjs";
import { geometry, makeMesh, loadOverrides, partMaterial, disposeMaterial, loadWorldDesigns } from "./geometry.mjs";
import { startPhysics } from "./physics.mjs";
export default function Viewport(props) {
  const host = useRef(null),
    latest = useRef(props),
    api = useRef(null);
  latest.current = props;
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true });
    } catch (e) {
      latest.current.status("WebGL unavailable: enable hardware acceleration.");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.setClearColor("#15212f");
    el.appendChild(renderer.domElement);
    const scene = new T.Scene();
    scene.fog = new T.Fog("#15212f", 90, 220);
    const camera = new T.PerspectiveCamera(47, 1, 0.1, 1500);
    camera.position.set(12, 10, 14);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1, 0);
    controls.enableDamping = true;
    controls.mouseButtons = {
      LEFT: null,
      MIDDLE: T.MOUSE.ROTATE,
      RIGHT: T.MOUSE.PAN,
    };
    controls.maxDistance = 240;
    controls.minDistance = 2;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.update();
    scene.add(new T.HemisphereLight("#f4f8ff", "#536678", 2.1));
    const light = new T.DirectionalLight("#fff5de", 2.8);
    light.position.set(8, 15, 12);
    scene.add(light);
    const grid = new T.GridHelper(200, 200, "#64809a", "#334559");
    scene.add(grid);
    const floor = new T.Mesh(
      new T.PlaneGeometry(200, 200),
      new T.MeshStandardMaterial({ color: "#223244", roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.025;
    scene.add(floor);
    const root = new T.Group();
    scene.add(root);
    const proxyRoot = new T.Group();
    const dummy = new T.Object3D(),
      ray = new T.Raycaster(),
      plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    const pv = new T.Mesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshBasicMaterial({
        color: "#68edb3",
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    scene.add(pv);
    pv.visible = false;
    const targetEdges = new T.LineSegments(
      new T.EdgesGeometry(pv.geometry),
      new T.LineBasicMaterial({
        color: "#ffdb75",
        depthTest: false,
        depthWrite: false,
      }),
    );
    targetEdges.renderOrder = 3;
    targetEdges.visible = false;
    pv.add(targetEdges);
    const outline = new T.LineSegments(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({
        color: "#ffdb75",
        depthTest: false,
        depthWrite: false,
      }),
    );
    outline.renderOrder = 1;
    scene.add(outline);
    outline.visible = false;
    let map = new Map(),
      blocks = [],
      proxies = [],
      sim = null,
      simPending = false,
      token = 0,
      disposed = false,
      last = performance.now(),
      lastReport = 0,
      raf = 0,
      down = null,
      followPos = null,
      pointer = null,
      previewDirty = true,
      falling = [],
      fallTime = 0,
      outlinedBlocks = null,
      outlinedIds = null;
    const keys = new Set();
    function clear() {
      for (const child of [...root.children]) {
        root.remove(child);
        disposeMaterial(child.material);
        if (child.isInstancedMesh) child.dispose();
      }
      for (const p of proxies) {
        p.geometry.dispose();
        p.material.dispose();
        p.dispose();
        proxyRoot.remove(p);
      }
      proxies = [];
    }
    function rebuild(next) {
      const previous = new Map(blocks.map((b) => [b.id, b]));
      // Moving or rotating a support can trigger falling without removing any blocks.
      const animate =
        next.length <= blocks.length && next.every((b) => previous.has(b.id));
      falling = [];
      fallTime = 0;
      clear();
      blocks = next;
      map = occupancy(blocks);
      const groups = new Map(),
        collisionGroups = new Map();
      for (const b of blocks) {
        const k = b.type + "|" + b.color;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(b);
        const { w, h, d } = dims(b),
          ck = [w, h, d].join("|");
        if (!collisionGroups.has(ck)) collisionGroups.set(ck, []);
        collisionGroups.get(ck).push(b);
      }
      for (const [k, bs] of groups) {
        const [type, color] = k.split("|");
        const mesh = new T.InstancedMesh(
          geometry(type),
          partMaterial(type, color),
          bs.length,
        );
        bs.forEach((b, i) => {
          const before = previous.get(b.id);
          const drop =
            animate &&
            before.y > b.y &&
            before.x === b.x &&
            before.z === b.z &&
            before.type === b.type &&
            before.r === b.r
              ? (before.y - b.y) * UNIT_Y
              : 0;
          dummy.position.fromArray(center(b));
          dummy.position.y += drop;
          dummy.rotation.set(0, (b.r * Math.PI) / 2, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          if (drop) falling.push({ mesh, index: i, block: b, drop });
        });
        mesh.computeBoundingSphere();
        root.add(mesh);
      }
      for (const [k, bs] of collisionGroups) {
        const [w, h, d] = k.split("|").map(Number);
        const mesh = new T.InstancedMesh(
          new T.BoxGeometry(w, h * UNIT_Y, d),
          new T.MeshBasicMaterial(),
          bs.length,
        );
        bs.forEach((b, i) => {
          dummy.position.fromArray(center(b));
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.userData.blocks = bs;
        mesh.computeBoundingSphere();
        proxyRoot.add(mesh);
        proxies.push(mesh);
      }
      pv.visible = false;
      previewDirty = true;
    }
    function updateFalling(dt) {
      fallTime += dt;
      const distance = 0.5 * 9.81 * fallTime * fallTime,
        changed = new Set();
      for (const item of falling) {
        dummy.position.fromArray(center(item.block));
        dummy.position.y += Math.max(0, item.drop - distance);
        dummy.rotation.set(0, (item.block.r * Math.PI) / 2, 0);
        dummy.updateMatrix();
        item.mesh.setMatrixAt(item.index, dummy.matrix);
        changed.add(item.mesh);
      }
      for (const mesh of changed) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
      falling = falling.filter((item) => item.drop > distance);
      if (!falling.length) invalidatePreview();
    }
    function updateSelection() {
      const ids = latest.current.selectedIds;
      if (outlinedBlocks !== blocks || outlinedIds !== ids) {
        outlinedBlocks = blocks;
        outlinedIds = ids;
        const selected = new Set(ids),
          unit = targetEdges.geometry.getAttribute("position");
        const chosen = blocks.filter((b) => selected.has(b.id)),
          vertices = new Float32Array(chosen.length * unit.count * 3);
        let index = 0;
        for (const b of chosen) {
          const [x, y, z] = center(b),
            { w, h, d } = dims(b);
          for (let i = 0; i < unit.count; i++) {
            vertices[index++] = x + unit.getX(i) * (w + 0.04);
            vertices[index++] = y + unit.getY(i) * (h * UNIT_Y + 0.04);
            vertices[index++] = z + unit.getZ(i) * (d + 0.04);
          }
        }
        outline.geometry.dispose();
        outline.geometry = new T.BufferGeometry();
        outline.geometry.setAttribute(
          "position",
          new T.BufferAttribute(vertices, 3),
        );
        if (vertices.length) outline.geometry.computeBoundingSphere();
      }
      outline.visible =
        outline.geometry.getAttribute("position").count > 0 &&
        !sim &&
        !simPending &&
        !falling.length;
    }
    function hit(e) {
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          (-(e.clientY - r.top) / r.height) * 2 + 1,
        ),
        camera,
      );
      const found = ray.intersectObjects(proxies, false)[0];
      const point = ray.ray.intersectPlane(plane, new T.Vector3());
      if (
        found &&
        (!point || found.distance < ray.ray.origin.distanceTo(point))
      ) {
        return {
          point: found.point.toArray(),
          normal: found.face.normal.toArray(),
          block: found.object.userData.blocks[found.instanceId],
        };
      }
      return point
        ? { point: point.toArray(), normal: [0, 1, 0], block: null }
        : null;
    }
    function candidate(h) {
      const p = latest.current;
      if (!h) return null;
      return {
        id: "preview",
        type: p.part,
        r: p.rotation,
        color: p.color,
        ...snapped(h.point, h.normal, p.part, p.rotation),
      };
    }
    function refreshPreview() {
      previewDirty = false;
      pv.visible = false;
      targetEdges.visible = false;
      if (!pointer || pointer.buttons || sim || simPending || falling.length)
        return;
      const p = latest.current,
        h = hit(pointer),
        building = p.tool === "build";
      const b = building ? candidate(h) : h?.block;
      if (!b || (!building && !["select", "delete", "paint"].includes(p.tool)))
        return;
      const { w, h: height, d } = dims(b),
        padding = building ? 0 : 0.04;
      const color = building
        ? canBuild(b, map) && blocks.length < MAX_BLOCKS
          ? "#68edb3"
          : "#ff5e64"
        : p.tool === "delete"
          ? "#ff5e64"
          : p.tool === "paint"
            ? p.color
            : "#ffdb75";
      pv.position.fromArray(center(b));
      pv.scale.set(w + padding, height * UNIT_Y + padding, d + padding);
      pv.material.color.set(color);
      pv.material.opacity = building ? 0.38 : 0.28;
      pv.material.depthTest = building;
      pv.renderOrder = building ? 0 : 2;
      targetEdges.material.color.set(p.tool === "paint" ? "#ffffff" : color);
      targetEdges.visible = !building;
      pv.visible = true;
    }
    function invalidatePreview() {
      previewDirty = true;
    }
    function move(e) {
      pointer = { clientX: e.clientX, clientY: e.clientY, buttons: e.buttons };
      invalidatePreview();
    }
    function leave() {
      pointer = null;
      pv.visible = false;
      down = null;
    }
    function pointerdown(e) {
      move(e);
      pv.visible = false;
      if (e.button === 0) down = [e.clientX, e.clientY];
    }
    function pointerup(e) {
      move(e);
      if (e.button !== 0 || !down) return;
      const distance = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
      down = null;
      if (distance > 5 || sim || simPending || falling.length) return;
      const h = hit(e),
        p = latest.current;
      if (!h) return;
      if (p.tool === "build") {
        const b = candidate(h);
        if (b && canBuild(b, map) && blocks.length < MAX_BLOCKS)
          p.onPlace({ ...b, id: crypto.randomUUID() });
        else
          p.status(
            "Cannot place: use the ground or connect to a block above or below; keep the space clear and stay within world limits.",
          );
      } else if (h.block) p.onPick(h.block.id, e.shiftKey);
    }
    function keydown(e) {
      if (
        /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
        e.target.isContentEditable
      )
        return;
      const k = e.key.toLowerCase();
      if (
        (sim || simPending) &&
        [
          "w",
          "a",
          "s",
          "d",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          " ",
        ].includes(k)
      ) {
        e.preventDefault();
        keys.add(k);
        return;
      }
      if (!sim && !simPending) latest.current.onKey(e);
    }
    function keyup(e) {
      keys.delete(e.key.toLowerCase());
    }
    function blur() {
      keys.clear();
      leave();
    }
    const canvas = renderer.domElement;
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", pointerdown);
    canvas.addEventListener("pointerup", pointerup);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointercancel", leave);
    controls.addEventListener("change", invalidatePreview);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (w && h) {
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        invalidatePreview();
      }
    });
    ro.observe(el);
    let modelRequest = 0;
    async function refreshModels() {
      const request = ++modelRequest;
      try {
        await loadWorldDesigns(latest.current.blocks);
        if (!disposed && request === modelRequest && !sim && !simPending) {
          if (falling.length) return;
          rebuild(latest.current.blocks);
        }
      } catch {
        if (!disposed && request === modelRequest) latest.current.status("Some part models could not load. Using simplified shapes; re-open the world to retry.");
      }
    }
    function stop() {
      if (falling.length) updateFalling(Infinity);
      token++;
      simPending = false;
      sim?.dispose();
      sim = null;
      keys.clear();
      root.visible = true;
      followPos = null;
      latest.current.onSim(false);
      latest.current.onSpeed(0);
      invalidatePreview();
    }
    async function simulate() {
      if (falling.length) {
        latest.current.status("Wait for the blocks to land.");
        return;
      }
      if (sim || simPending) {
        stop();
        return;
      }
      if (!blocks.length) {
        latest.current.status("Build something first.");
        return;
      }
      if (blocks.length > 1500) {
        latest.current.status("Physics alpha limit: 1,500 blocks.");
        return;
      }
      const t = ++token;
      simPending = true;
      pv.visible = false;
      latest.current.onSim(true);
      latest.current.status("Loading physics engine...");
      try {
        await loadWorldDesigns(blocks);
        if (disposed || t !== token) return;
        const next = await startPhysics(scene, blocks);
        if (disposed || t !== token) {
          next.dispose();
          return;
        }
        sim = next;
        root.visible = false;
        latest.current.status(
          next.vehicleCount
            ? "Physics active. W/S drive, A/D steer, Space brake."
            : "Gravity active. Add a connected motor and at least two aligned wheels to drive.",
        );
      } catch (e) {
        if (!disposed && t === token) {
          stop();
          latest.current.status("Physics error: " + e.message);
        }
      } finally {
        if (t === token) simPending = false;
      }
    }
    function resetView() {
      camera.position.set(12, 10, 14);
      controls.target.set(0, 1, 0);
      controls.update();
    }
    function fitView() {
      if (!blocks.length) {
        resetView();
        return;
      }
      const box = new T.Box3();
      for (const b of blocks) {
        const p = new T.Vector3(...center(b)),
          { w, h, d } = dims(b),
          half = new T.Vector3(w, h * UNIT_Y, d).multiplyScalar(0.5);
        box.expandByPoint(p.clone().sub(half));
        box.expandByPoint(p.clone().add(half));
      }
      const c = box.getCenter(new T.Vector3()),
        size = box.getSize(new T.Vector3()).length();
      controls.target.copy(c);
      camera.position
        .copy(c)
        .add(
          new T.Vector3(1, 0.8, 1)
            .normalize()
            .multiplyScalar(Math.max(5, size * 1.5)),
        );
      controls.update();
    }
    async function exportGLB() {
      const g = new T.Group();
      try {
        await loadWorldDesigns(blocks);
        for (const b of blocks) g.add(makeMesh(b));
        return await new GLTFExporter().parseAsync(g, { binary: true });
      } finally {
        g.traverse((o) => {
          if (o.isMesh) disposeMaterial(o.material);
        });
      }
    }
    api.current = {
      rebuild,
      simulate,
      stop,
      resetView,
      fitView,
      exportGLB,
      invalidatePreview,
      isSettling: () => falling.length > 0,
      refreshModels,
    };
    latest.current.onReady(api.current);
    rebuild(latest.current.blocks);
    loadOverrides().then((errors) => {
      if (!disposed && !sim && !simPending) {
        rebuild(latest.current.blocks);
        if (errors.length)
          latest.current.status(
            "Some custom models could not load; using procedural blocks.",
          );
      }
    });
    function frame(now) {
      if (disposed) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (falling.length) updateFalling(dt);
      if (sim) {
        sim.update(dt, keys);
        const f = sim.focus();
        if (f) {
          if (followPos) {
            const diff = f.clone().sub(followPos);
            controls.target.add(diff);
            camera.position.add(diff);
          }
          followPos = f.clone();
        }
        if (now - lastReport > 250) {
          latest.current.onSpeed(sim.speed());
          lastReport = now;
        }
      }
      updateSelection();
      controls.update();
      if (previewDirty) refreshPreview();
      renderer.render(scene, camera);
    }
    // Selection outlines share one draw call, even for large connected assemblies.
    raf = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      token++;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      sim?.dispose();
      clear();
      controls.removeEventListener("change", invalidatePreview);
      controls.dispose();
      grid.geometry.dispose();
      grid.material.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      pv.geometry.dispose();
      pv.material.dispose();
      targetEdges.geometry.dispose();
      targetEdges.material.dispose();
      outline.geometry.dispose();
      outline.material.dispose();
      renderer.dispose();
      canvas.remove();
      api.current = null;
    };
  }, []);
  useEffect(() => {
    api.current?.rebuild(props.blocks);
    api.current?.refreshModels();
  }, [props.blocks]);
  useEffect(() => {
    api.current?.invalidatePreview();
  }, [props.tool, props.part, props.rotation, props.color]);
  return (
    <div ref={host} className="viewport" aria-label="3D building workspace" />
  );
}

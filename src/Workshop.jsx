"use client";
import { useState, useReducer, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import Viewport from "./Viewport.jsx";
import PartIcon from "./PartIcon.jsx";
import StarterGuide from "./StarterGuide.jsx";
import DesignImporter from "./DesignImporter.jsx";
import {DESIGN_CATALOG, DESIGN_STORAGE_KEY, restoreDesignLibrary, rememberDesign} from "./design-catalog.mjs";
import {HOUSE_NAME, houseTemplate, addHouseStep} from "./starter.mjs";
import {
  PARTS,
  COLORS,
  MAX_BLOCKS,
  canPlace,
  canBuild,
  occupancy,
  validateWorld,
  carTemplate,
  dims,
} from "./blocks.mjs";
import { history } from "./history.mjs";
import { settleUnsupported } from "./gravity.mjs";
import { connectedSelection, translateSelection, rotateSelection } from "./selection.mjs";
import { saveLocal, listLocal, deleteLocal } from "./storage.mjs";
import { request, download } from "./client.mjs";
export default function Workshop() {
  const [state, dispatch] = useReducer(history, {
    past: [],
    present: [],
    future: [],
  });
  const blocks = state.present;
  const [name, setName] = useState("Untitled world"),
    [part, setPart] = useState("b24"),
    [color, setColor] = useState(COLORS[4]),
    [rotation, setRotation] = useState(0),
    [tool, setTool] = useState("build"),
    [category, setCategory] = useState("All"),
    [partSearch, setPartSearch] = useState(""),
    [houseGuide, setHouseGuide] = useState(false),
    [designLibrary, setDesignLibrary] = useState([]),
    [selected, setSelected] = useState(null),
    [selectedIds, setSelectedIds] = useState([]),
    [message, status] = useState(
      "Select a brick, then click the grid to start.",
    ),
    [sim, onSim] = useState(false),
    [speed, onSpeed] = useState(0),
    [modal, setModal] = useState(null),
    [user, setUser] = useState(null),
    [localId, setLocalId] = useState(null),
    [cloudId, setCloudId] = useState(null),
    [isPublic, setPublic] = useState(false),
    [items, setItems] = useState([]),
    [tab, setTab] = useState("local"),
    [authMode, setAuthMode] = useState("login"),
    [busy, setBusy] = useState(false);
  const viewport = useRef(null),
    file = useRef(null),
    clipboard = useRef(null),
    dirty = useRef(false);
  const map = useMemo(() => occupancy(blocks), [blocks]);
  const active = blocks.find((b) => b.id === selected);
  const availableTypes = new Set([
    ...Object.keys(PARTS).filter(type => !PARTS[type].catalogOnly),
    ...DESIGN_CATALOG.filter(p => designLibrary.includes(p.designId)).map(p => p.type),
    ...blocks.map(b => b.type),
  ]);
  const categories = [
    "All",
    ...new Set(Object.values(PARTS).map((p) => p.category)),
  ];
  const normalizePartSearch = (text) =>
    text.toLowerCase().replaceAll("\u00d7", "x").replace(/\s+/g, "");
  const visibleParts = Object.entries(PARTS).filter(
    ([type, p]) =>
      availableTypes.has(type) &&
      (category === "All" || category === p.category) &&
      normalizePartSearch(p.name + " " + p.category + " " + (p.designId || "")).includes(
        normalizePartSearch(partSearch),
      ),
  );
  useEffect(() => {
    try { setDesignLibrary(restoreDesignLibrary(localStorage.getItem(DESIGN_STORAGE_KEY))); } catch {}
    request("me")
      .then((r) => setUser(r.user))
      .catch(() => {});
    const onLeave = (e) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);
  const world = () =>
    validateWorld({ name: name.trim() || "Untitled world", blocks });
  const commit = (next) => {
    if (sim || viewport.current?.isSettling()) return;
    dirty.current = true;
    dispatch({ type: "commit", blocks: next });
  };
  function addDesign(design, chosenColor) {
    if (sim || viewport.current?.isSettling()) return;
    const ids = rememberDesign(designLibrary, design.designId);
    setDesignLibrary(ids);
    let persisted = true;
    try { localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(ids)); } catch { persisted = false; }
    setPart(design.type); setColor(chosenColor); setRotation(0); setTool("build");
    setCategory(design.category); setPartSearch(design.designId); clearSelection(); setModal(null);
    viewport.current?.refreshModels();
    status("Design " + design.designId + " selected. Click the ground or a connected block to place it." + (persisted ? "" : " Browser storage is unavailable; library selection is temporary."));
  }
  function clearSelection() {
    setSelected(null);
    setSelectedIds([]);
  }
  function selectBlock(id, connected = false) {
    if (sim || viewport.current?.isSettling()) return;
    const ids = connected ? connectedSelection(blocks, id, map) : [id];
    setSelected(id);
    setSelectedIds(ids);
    status(
      ids.length > 1
        ? ids.length + " connected blocks selected."
        : "Block selected.",
    );
  }
  function undo() {
    if (!sim && state.past.length) {
      dirty.current = true;
      dispatch({ type: "undo" });
      clearSelection();
    }
  }
  function redo() {
    if (!sim && state.future.length) {
      dirty.current = true;
      dispatch({ type: "redo" });
      clearSelection();
    }
  }
  function place(b) {
    if (viewport.current?.isSettling()) return;
    if (!sim && blocks.length < MAX_BLOCKS && canBuild(b, map)) {
      commit([...blocks, b]);
      status("Placed " + PARTS[b.type].name);
    }
  }
  function deleteBlock(id, ids = [id]) {
    if (sim || viewport.current?.isSettling()) return;
    const deleted = new Set(ids);
    const remaining = blocks.filter((b) => !deleted.has(b.id));
    if (remaining.length === blocks.length) return;
    const settled = settleUnsupported(remaining);
    const falling = settled.some((b, i) => b.y !== remaining[i].y);
    commit(settled);
    clearSelection();
    status(
      falling
        ? "Block removed. Disconnected blocks are falling."
        : "Block removed.",
    );
  }
  function pick(id, connected = false) {
    if (sim || viewport.current?.isSettling()) return;
    if (tool === "delete") {
      deleteBlock(id);
    } else if (tool === "paint") {
      commit(blocks.map((b) => (b.id === id ? { ...b, color } : b)));
      status("Block painted.");
    } else {
      selectBlock(id, connected);
    }
  }
  function edit(patch) {
    if (!active || sim || viewport.current?.isSettling()) return;
    if (Object.keys(patch).length === 1 && Object.hasOwn(patch, "r")) {
      const ids = selectedIds.length > 1
        ? selectedIds
        : connectedSelection(blocks, active.id, map);
      const rotated = rotateSelection(blocks, ids, patch.r - active.r);
      if (!rotated) {
        status("Cannot rotate group: needs clear space within world limits and a ground or block connection.");
        return;
      }
      if (rotated === blocks) return;
      const settled = settleUnsupported(rotated);
      const falling = settled.some((b, i) => b.y !== rotated[i].y);
      commit(settled);
      status(ids.length + (ids.length === 1 ? " block rotated." : " connected blocks rotated together.") + (falling ? " Disconnected blocks are falling." : ""));
      return;
    }
    if (selectedIds.length > 1) {
      if (Object.keys(patch).some((k) => !["x", "y", "z"].includes(k))) {
        status("Select a single block to change its color.");
        return;
      }
      const delta = Object.fromEntries(
        ["x", "y", "z"].map((k) => [k, (patch[k] ?? active[k]) - active[k]]),
      );
      if (Object.values(delta).every((value) => value === 0)) return;
      const moved = translateSelection(blocks, selectedIds, delta);
      if (!moved) {
        status(
          "Cannot move group: needs clear space within world limits and a ground or block connection.",
        );
        return;
      }
      commit(settleUnsupported(moved));
      status(selectedIds.length + " blocks moved together.");
      return;
    }
    const b = { ...active, ...patch };
    const moved = ["x", "y", "z", "r"].some((key) => b[key] !== active[key]);
    const valid = moved ? canBuild : canPlace;
    if (!valid(b, map, new Set([active.id]))) {
      status(
        "Cannot move or rotate: needs clear space and ground or a connection to a block above or below.",
      );
      return;
    }
    const edited = blocks.map((x) => (x.id === b.id ? b : x));
    const settled = moved ? settleUnsupported(edited) : edited;
    const falling = settled.some((block, i) => block.y !== edited[i].y);
    commit(settled);
    if (moved)
      status(
        falling
          ? "Block moved. Disconnected blocks are falling."
          : "Block moved.",
      );
  }
  function remove() {
    if (active) deleteBlock(selected, selectedIds);
  }
  function copy() {
    if (selectedIds.length > 1) {
      status("Select a single block to copy.");
      return;
    }
    if (active) {
      clipboard.current = active;
      status("Copied block.");
    }
  }
  function paste() {
    if (!clipboard.current || sim || viewport.current?.isSettling()) return;
    const original = clipboard.current;
    const { w, d } = dims(original);
    const positions = [
      [w, 0, 0],
      [-w, 0, 0],
      [0, 0, d],
      [0, 0, -d],
      [0, dims(original).h, 0],
    ];
    for (const [x, y, z] of positions) {
      const b = {
        ...original,
        id: crypto.randomUUID(),
        x: original.x + x,
        y: original.y + y,
        z: original.z + z,
      };
      if (blocks.length < MAX_BLOCKS && canBuild(b, map)) {
        place(b);
        selectBlock(b.id);
        return;
      }
    }
    status(
      "No clear space on the ground or connected above or below to paste nearby.",
    );
  }
  function key(e) {
    if (modal) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && ["z", "y", "s", "c", "v"].includes(k)) {
      e.preventDefault();
      if (k === "z") e.shiftKey ? redo() : undo();
      if (k === "y") redo();
      if (k === "s") localSave();
      if (k === "c") copy();
      if (k === "v") paste();
      return;
    }
    if (k === "r") {
      if (tool === "select" && active) edit({ r: (active.r + 1) % 4 });
      else setRotation((r) => (r + 1) % 4);
    }
    if (k === "delete" || k === "backspace") {
      e.preventDefault();
      remove();
    }
    if (k === "escape") {
      clearSelection();
      setTool("build");
    }
    if (k === "b") setTool("build");
    if (k === "v") setTool("select");
    if (k === "x") setTool("delete");
    if (k === "f") viewport.current?.fitView();
  }
  function load(w, source = "new") {
    const clean = validateWorld(w);
    setHouseGuide(false);
    const used = clean.blocks.map(b => PARTS[b.type].designId).filter(Boolean);
    const ids = [...new Set([...designLibrary, ...used])];
    setDesignLibrary(ids);
    try { localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(ids)); } catch {}
    viewport.current?.stop();
    dispatch({ type: "reset", blocks: clean.blocks });
    setName(clean.name);
    clearSelection();
    setLocalId(source === "local" ? w.id : null);
    setCloudId(source === "cloud" && w.owned ? w.id : null);
    setPublic(source === "cloud" && w.owned ? !!w.public : false);
    setModal(null);
    dirty.current = false;
    status("Opened " + clean.name);
    setTimeout(() => viewport.current?.fitView(), 60);
  }
  function startHouse(complete = false) {
    if (sim || viewport.current?.isSettling() || !confirmReplace()) return;
    load(complete ? houseTemplate() : {name: HOUSE_NAME, blocks: []});
    setHouseGuide(true);
    setTool("build");
    dirty.current = true;
    status(complete ? "Opened the complete house. Save it or customize it." : "Follow the nine steps in the starter guide.");
  }
  function placeHouseStep() {
    if (sim || viewport.current?.isSettling()) return;
    try {
      const next = addHouseStep(blocks);
      if (next === blocks) return;
      commit(next);
      clearSelection();
      status("House step placed. Undo removes this step.");
      setTimeout(() => viewport.current?.fitView(), 60);
    } catch (error) { status(error.message); }
  }
  function confirmReplace() {
    return (
      !dirty.current || window.confirm("Replace the current unsaved world?")
    );
  }
  async function task(fn) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      status(e.message || "Operation failed.");
    } finally {
      setBusy(false);
    }
  }
  async function localSave() {
    await task(async () => {
      const id = localId || crypto.randomUUID();
      await saveLocal({ ...world(), id });
      setLocalId(id);
      dirty.current = false;
      status("Saved on this browser.");
    });
  }
  async function cloudSave() {
    if (!user) {
      setAuthMode("login");
      setModal("account");
      return;
    }
    await task(async () => {
      const r = await request("save", {
        id: cloudId,
        world: world(),
        public: isPublic,
      });
      setCloudId(r.id);
      dirty.current = false;
      status(
        isPublic
          ? "Saved and published to Gallery."
          : "Saved privately on server.",
      );
    });
  }
  async function refresh(which) {
    setTab(which);
    setItems([]);
    await task(async () => {
      setItems(
        which === "local"
          ? await listLocal()
          : (await request(which === "cloud" ? "projects" : "gallery"))
              .projects,
      );
    });
  }
  function openProjects(which) {
    setModal("projects");
    refresh(which);
  }
  async function openItem(item) {
    if (!confirmReplace()) return;
    await task(async () => {
      if (tab === "local") load(item, "local");
      else {
        const r = await request({ action: "project", id: item.id });
        load(r.world, tab === "cloud" ? "cloud" : "gallery");
        if (tab === "gallery") dirty.current = true;
      }
    });
  }
  async function removeItem(item) {
    if (!window.confirm("Delete this saved project?")) return;
    await task(async () => {
      if (tab === "local") {
        await deleteLocal(item.id);
        if (localId === item.id) setLocalId(null);
      } else {
        await request("delete", { id: item.id });
        if (cloudId === item.id) setCloudId(null);
      }
      await refresh(tab);
    });
  }
  async function authenticate(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    await task(async () => {
      const r = await request(authMode, data);
      setUser(r.user);
      setModal(null);
      status("Signed in as " + r.user.name);
    });
  }
  async function signOut() {
    await task(async () => {
      await request("logout", {});
      setUser(null);
      setCloudId(null);
      setPublic(false);
      status("Signed out.");
    });
  }
  async function importFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !confirmReplace()) return;
    await task(async () => {
      if (f.size > 3000000) throw Error("File too large.");
      load(JSON.parse(await f.text()));
      dirty.current = true;
    });
  }
  function exportJson() {
    try {
      download(
        name.replace(/[^\w-]+/g, "-") + ".brick.json",
        JSON.stringify(world(), null, 2),
        "application/json",
      );
      status("World JSON exported.");
    } catch (e) {
      status(e.message);
    }
  }
  async function exportGLB() {
    await task(async () => {
      if (!viewport.current) throw Error("3D workspace unavailable.");
      if (blocks.length > 2000)
        throw Error("GLB export alpha limit: 2,000 blocks.");
      const result = await viewport.current.exportGLB();
      download(
        name.replace(/[^\w-]+/g, "-") + ".glb",
        result,
        "model/gltf-binary",
      );
      status("3D GLB exported.");
    });
  }
  return (
    <div className="workshop">
      <header className="topbar">
        <Link href="/" className="brand">
          ▦ BRICK<span>WORLD</span>
        </Link>
        <span className="tag">2.0 α</span>
        <input
          aria-label="Project name"
          className="project-name"
          value={name}
          maxLength={100}
          onChange={(e) => {
            setName(e.target.value);
            dirty.current = true;
          }}
        />
        <div className="top-actions">
          <button
            disabled={sim}
            onClick={() => {
              if (confirmReplace())
                load({ name: "Untitled world", blocks: [] });
            }}>
            New
          </button>
          <button disabled={busy || sim} onClick={localSave}>
            Save
          </button>
          <button disabled={busy || sim} onClick={() => openProjects("local")}>
            Projects
          </button>
          <button
            disabled={busy || sim}
            onClick={() => openProjects("gallery")}>
            Gallery
          </button>
          {user ? (
            <button onClick={signOut} disabled={busy || sim} title="Sign out">
              {user.name} ↗
            </button>
          ) : (
            <button disabled={sim} onClick={() => setModal("account")}>
              Sign in
            </button>
          )}
        </div>
      </header>
      <div className="workspace">
        <aside className="library">
          <button className="primary wide add-design-button" disabled={sim} onClick={() => setModal("design")}>+ Add by Design ID</button>
          <StarterGuide blocks={blocks} active={houseGuide} disabled={sim}
            onStart={() => startHouse()} onLoad={() => startHouse(true)} onAdd={placeHouseStep}
            onChoose={(p) => { setPart(p.type); setColor(p.color); setRotation(p.r); setTool("build"); }}
            onClose={() => setHouseGuide(false)} />
          <div className="panel-title">
            <span>PART LIBRARY</span>
            <span>{availableTypes.size} types</span>
          </div>
          <div className="category-list">
            {categories.map((c) => (
              <button
                className={category === c ? "on" : ""}
                key={c}
                onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
          <input
            className="part-search"
            type="search"
            aria-label="Search parts"
            placeholder="Search parts, e.g. 1x2"
            value={partSearch}
            onChange={(e) => setPartSearch(e.target.value)}
          />
          {visibleParts.length === 0 && (
            <p className="hint">
              No matching parts. Try another size or category.
            </p>
          )}
          <div className="parts">
            {visibleParts.map(([k, p]) => (
              <button
                disabled={sim}
                key={k}
                onClick={() => {
                  setPart(k);
                  setTool("build");
                }}
                className={"part " + (part === k ? "chosen" : "")}
                title={p.name}>
                <PartIcon part={p} color={k === "wheel" ? "#657080" : color} />
                <span>{p.name}</span>
                {p.designId && <small className="part-design-id">ID {p.designId}</small>}
              </button>
            ))}
          </div>
          <div className="palette">
            <div className="panel-title">COLORS</div>
            <div className="swatches">
              {COLORS.map((c) => (
                <button
                  disabled={sim}
                  key={c}
                  aria-label={c}
                  className={color === c ? "selected-color" : ""}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
            <label className="custom-color">
              Custom{" "}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                disabled={sim}
              />
            </label>
          </div>
          <button
            className="wide"
            disabled={sim}
            onClick={() => {
              if (confirmReplace()) {
                load(carTemplate());
                dirty.current = true;
              }
            }}>
            Load demo vehicle ↗
          </button>
        </aside>
        <main className="editor">
          <div className="editor-top">
            <span>
              <i className="live-dot" /> {sim ? "SIMULATION" : "BUILD MODE"}{" "}
              <small> / Perspective</small>
            </span>
            <div>
              <button onClick={() => viewport.current?.resetView()}>
                Reset view
              </button>
              <button onClick={() => viewport.current?.fitView()}>Fit</button>
              <button
                className={sim ? "danger" : "primary"}
                onClick={() => viewport.current?.simulate()}>
                {sim ? "■ Stop" : "▶ Simulate"}
              </button>
            </div>
          </div>
          <Viewport
            blocks={blocks}
            part={part}
            color={color}
            rotation={rotation}
            tool={tool}
            selected={selected}
            selectedIds={selectedIds}
            status={status}
            onPlace={place}
            onPick={pick}
            onKey={key}
            onReady={(v) => (viewport.current = v)}
            onSim={onSim}
            onSpeed={onSpeed}
          />
          <div className="viewport-hint">
            {sim
              ? `W/S accelerate · A/D steer · Space brake · ${speed.toFixed(1)} units/s`
              : "Left click: use tool · Middle drag: orbit · Right drag: pan · Scroll: zoom"}
          </div>
          <div className="toolbar">
            {[
              ["build", "＋", "Build", "B"],
              ["select", "⌖", "Select", "V"],
              ["delete", "×", "Delete", "X"],
              ["paint", "◈", "Paint", ""],
            ].map(([k, icon, label, shortcut]) => (
              <button
                key={k}
                disabled={sim}
                className={tool === k ? "active" : ""}
                title={shortcut}
                onClick={() => setTool(k)}>
                <b>{icon}</b>
                <span>{label}</span>
              </button>
            ))}
            <span className="separator" />
            <button
              disabled={sim}
              onClick={() =>
                tool === "select" && active
                  ? edit({ r: (active.r + 1) % 4 })
                  : setRotation((r) => (r + 1) % 4)
              }>
              <b>↻</b>
              <span>Rotate</span>
            </button>
            <button disabled={sim || !state.past.length} onClick={undo}>
              <b>↶</b>
              <span>Undo</span>
            </button>
            <button disabled={sim || !state.future.length} onClick={redo}>
              <b>↷</b>
              <span>Redo</span>
            </button>
          </div>
        </main>
        <aside className="inspector">
          <div className="panel-title">INSPECTOR</div>
          {PARTS[active?.type || part].designId && <p className="hint">Design ID {PARTS[active?.type || part].designId}</p>}
          {active ? (
            <>
              <h3>
                {selectedIds.length > 1
                  ? selectedIds.length + " blocks selected"
                  : PARTS[active.type].name}
              </h3>
              <p className="muted">
                {selectedIds.length > 1
                  ? "Move or rotate the connected group. Coordinates use the clicked block as the anchor."
                  : "Selected block"}
              </p>
              <button
                className="wide"
                disabled={sim}
                onClick={() => selectBlock(selected, selectedIds.length === 1)}>
                {selectedIds.length > 1
                  ? "Select single block"
                  : "Select connected"}
              </button>
              <p className="hint">
                Shift + click with Select to pick a connected group.
              </p>
              <div className="coords">
                {["x", "y", "z"].map((k) => (
                  <label key={k}>
                    {k.toUpperCase()}
                    <input
                      disabled={sim}
                      type="number"
                      value={active[k]}
                      onChange={(e) => {
                        if (e.target.value !== "")
                          edit({ [k]: Number(e.target.value) });
                      }}
                    />
                  </label>
                ))}
              </div>
              <button className="wide" disabled={sim} onClick={() => edit({r: (active.r + 1) % 4})}>
                {selectedIds.length > 1 ? "Rotate group 90° (R)" : "Rotate connected 90° (R)"}
              </button>
              <p className="hint">Rotates the selected block and every block connected above or below it around Y.</p>
              {selectedIds.length > 1 && (
                <div className="category-list" aria-label="Move selected group">
                  {["x", "y", "z"].flatMap((axis) =>
                    [-1, 1].map((step) => (
                      <button
                        key={axis + step}
                        disabled={sim}
                        aria-label={
                          "Move group " +
                          axis.toUpperCase() +
                          (step > 0 ? " plus one" : " minus one")
                        }
                        onClick={() => edit({ [axis]: active[axis] + step })}>
                        {axis.toUpperCase()}
                        {step > 0 ? "+" : "-"}
                      </button>
                    )),
                  )}
                </div>
              )}
              <button
                className="wide"
                disabled={sim || selectedIds.length > 1}
                onClick={() => edit({ color })}>
                Apply palette color
              </button>
              <button
                className="wide"
                disabled={sim || selectedIds.length > 1}
                onClick={() => {
                  clipboard.current = active;
                  paste();
                }}>
                Duplicate
              </button>
              <button className="wide danger" disabled={sim} onClick={remove}>
                {selectedIds.length > 1
                  ? "Delete selected group"
                  : "Delete selected"}
              </button>
            </>
          ) : (
            <>
              <h3>{PARTS[part].name}</h3>
              <p className="muted">Active building part</p>
              <div className="detail">
                <span>Rotation</span>
                <b>{rotation * 90}°</b>
              </div>
              <div className="detail">
                <span>Inventory</span>
                <b className="infinity">Unlimited</b>
              </div>
              <p className="hint">
                Use Select to edit an existing block. Green preview = valid
                placement.
              </p>
            </>
          )}
          <div className="panel-title section-title">WORLD</div>
          <div className="detail">
            <span>Placed</span>
            <b>{blocks.length.toLocaleString()}</b>
          </div>
          <div className="detail">
            <span>Editor limit</span>
            <b>{MAX_BLOCKS.toLocaleString()}</b>
          </div>
          <button className="wide" disabled={sim || busy} onClick={cloudSave}>
            ☁ Save to account
          </button>
          <label className="publish">
            <input
              type="checkbox"
              checked={isPublic}
              disabled={sim}
              onChange={(e) => {
                setPublic(e.target.checked);
                dirty.current = true;
              }}
            />{" "}
            Publish on cloud save
          </label>
          <button
            className="wide"
            disabled={sim}
            onClick={() => file.current?.click()}>
            Import world JSON
          </button>
          <input
            type="file"
            ref={file}
            accept=".json,application/json"
            hidden
            onChange={importFile}
          />
          <button className="wide" disabled={busy} onClick={exportJson}>
            Export JSON
          </button>
          <button className="wide" disabled={busy} onClick={exportGLB}>
            Export 3D GLB
          </button>
          <div className="panel-title section-title">PHYSICS</div>
          <p className="hint">
            Connect a motor and at least two X-axis wheels to a chassis. Add
            gears for a simple power boost. Stop to return to the original
            build.
          </p>
        </aside>
      </div>
      <footer className="status" role="status">
        <span>{message}</span>
        <span>
          {busy ? "Working…" : "Ready"} · {blocks.length} parts
        </span>
      </footer>
      {modal === "design" && <DesignImporter color={color} availableTypes={availableTypes} disabled={sim} onAdd={addDesign} onClose={() => setModal(null)} />}
      {modal && modal !== "design" && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                {modal === "account"
                  ? authMode === "login"
                    ? "Sign in"
                    : "Create account"
                  : "Your worlds"}
              </h2>
              <button onClick={() => setModal(null)} aria-label="Close">
                ×
              </button>
            </div>
            {modal === "account" ? (
              <form onSubmit={authenticate}>
                <p className="muted">
                  Cloud projects are optional. You can build offline without an
                  account.
                </p>
                {authMode === "register" && (
                  <label>
                    Name
                    <input name="name" maxLength={60} required />
                  </label>
                )}
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                  />
                </label>
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    minLength={10}
                    maxLength={128}
                    required
                    autoComplete={
                      authMode === "login" ? "current-password" : "new-password"
                    }
                  />
                </label>
                <button className="primary wide" disabled={busy}>
                  {authMode === "login" ? "Sign in" : "Register"}
                </button>
                <button
                  type="button"
                  className="wide"
                  onClick={() =>
                    setAuthMode(authMode === "login" ? "register" : "login")
                  }>
                  {authMode === "login"
                    ? "Create an account"
                    : "Already have an account?"}
                </button>
              </form>
            ) : (
              <>
                <div className="tabs">
                  {[
                    ["local", "On this browser"],
                    ["cloud", "My account"],
                    ["gallery", "Community"],
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      disabled={busy}
                      className={tab === k ? "on" : ""}
                      onClick={() => refresh(k)}>
                      {label}
                    </button>
                  ))}
                </div>
                {tab === "cloud" && !user ? (
                  <p>Sign in to access cloud projects.</p>
                ) : items.length ? (
                  items.map((item) => (
                    <div className="project-row" key={item.id}>
                      <div>
                        <b>{item.name}</b>
                        <small>
                          {item.author ? `By ${item.author} · ` : ""}
                          {new Date(item.updated).toLocaleString()}
                          {item.public ? " · Public" : ""}
                        </small>
                      </div>
                      <button disabled={busy} onClick={() => openItem(item)}>
                        {tab === "gallery" ? "Remix" : "Open"}
                      </button>
                      {tab !== "gallery" && (
                        <button
                          className="danger"
                          disabled={busy}
                          onClick={() => removeItem(item)}>
                          Delete
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="muted">
                    {busy ? "Loading…" : "No projects yet."}
                  </p>
                )}
              </>
            )}
            <p className="modal-status" role="status">
              {message}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

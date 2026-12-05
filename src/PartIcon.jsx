// Lightweight isometric previews keep the library independent of WebGL contexts.
export default function PartIcon({ part, color }) {
  const { w, d, shape } = part,
    h = part.h / 3;
  const scale = Math.min(14, 76 / (w + d));
  const project = (x, y, z) => [
    50 + (x - z) * scale,
    44 + (x + z) * scale * 0.45 - y * scale * 1.05,
  ];
  const points = (vertices) =>
    vertices.map((v) => project(...v).join(",")).join(" ");
  const face = (vertices, shade, key, edge = true) => (
    <g key={key}>
      <polygon
        points={points(vertices)}
        fill={color}
        stroke={edge ? "#142332" : "none"}
        strokeWidth=".6"
        strokeLinejoin="round"
      />
      <polygon
        points={points(vertices)}
        fill={shade > 0 ? "#ffffff" : "#000000"}
        opacity={Math.abs(shade)}
      />
    </g>
  );
  const prism = (x0, x1, y0, y1, z0, z1, key) => (
    <g key={key}>
      {face(
        [
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        -0.22,
        "front",
      )}
      {face(
        [
          [x1, y0, z0],
          [x1, y0, z1],
          [x1, y1, z1],
          [x1, y1, z0],
        ],
        -0.1,
        "side",
      )}
      {face(
        [
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        0.12,
        "top",
      )}
    </g>
  );
  let body;
  if (shape === "wheel" || shape === "gear") {
    return (
      <svg className="part-preview" viewBox="0 0 100 70" aria-hidden="true">
        {shape === "gear" &&
          Array.from({ length: 12 }, (_, i) => (
            <rect
              key={i}
              x="45"
              y="5"
              width="10"
              height="12"
              rx="1"
              fill={color}
              stroke="#142332"
              transform={"rotate(" + i * 30 + " 50 35)"}
            />
          ))}
        <ellipse cx="52" cy="37" rx="23" ry="25" fill="#101822" />
        <ellipse
          cx="48"
          cy="34"
          rx="22"
          ry="25"
          fill={color}
          stroke="#142332"
          strokeWidth="2"
        />
        <ellipse
          cx="48"
          cy="34"
          rx="12"
          ry="14"
          fill="#a9bacb"
          stroke="#142332"
          strokeWidth="3"
        />
        <ellipse cx="48" cy="34" rx="4" ry="5" fill="#172230" />
      </svg>
    );
  }
  if (shape === "cone" || shape === "flower") {
    const ring = (radius, y) => Array.from({ length: 40 }, (_, i) => {
      const a = i * Math.PI / 20;
      const r = shape === "flower" ? radius * (0.83 + 0.17 * Math.cos(5 * a)) : radius;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
    body = <>
      {Array.from({ length: 40 }, (_, i) => face([ring(.48, 0)[i], ring(.48, 0)[(i+1)%40], ring(shape === "cone" ? .23 : .48, h)[(i+1)%40], ring(shape === "cone" ? .23 : .48, h)[i]], -.14, i))}
      {face(ring(shape === "cone" ? .23 : .48, h), .12, "top")}
      <ellipse cx={project(0,h,0)[0]} cy={project(0,h,0)[1]} rx={scale*.12} ry={scale*.06} fill="#253039" />
    </>;
  } else if (shape === "round" || shape === "round-tile") {
    const ring = Array.from({ length: 32 }, (_, i) => {
      const a = (i * Math.PI) / 16;
      return [(Math.cos(a) * w) / 2, (Math.sin(a) * d) / 2];
    });
    const front = Array.from({ length: 17 }, (_, i) => {
      const a = -Math.PI / 4 + (i * Math.PI) / 16;
      return [(Math.cos(a) * w) / 2, (Math.sin(a) * d) / 2];
    });
    body = (
      <>
        {face(
          [
            ...front.map(([x, z]) => [x, 0, z]),
            ...front
              .slice()
              .reverse()
              .map(([x, z]) => [x, h, z]),
          ],
          -0.18,
          "side",
        )}
        {face(
          ring.map(([x, z]) => [x, h, z]),
          0.12,
          "top",
        )}
      </>
    );
  } else if (shape === "slope" || shape === "curve") {
    let profile;
    if (shape === "curve") {
      profile = Array.from({ length: 17 }, (_, i) => {
        const t = i / 16;
        return [-d / 2 + d * (2 * t - t * t), h - (h - 0.1) * t * t];
      });
    } else {
      profile = [
        [-d / 2, h],
        ...(d > 1 ? [[-d / 2 + 1, h]] : []),
        [d / 2, 0.1],
      ];
    }
    body = (
      <>
        {face(
          [
            [w / 2, 0, -d / 2],
            [w / 2, 0, d / 2],
            ...profile
              .slice()
              .reverse()
              .map(([z, y]) => [w / 2, y, z]),
          ],
          -0.18,
          "side",
        )}
        {face(
          [
            [-w / 2, 0, d / 2],
            [w / 2, 0, d / 2],
            [w / 2, 0.1, d / 2],
            [-w / 2, 0.1, d / 2],
          ],
          -0.25,
          "front",
        )}
        {face(
          [
            ...profile.map(([z, y]) => [-w / 2, y, z]),
            ...profile
              .slice()
              .reverse()
              .map(([z, y]) => [w / 2, y, z]),
          ],
          0.09,
          "top",
        )}
      </>
    );
  } else if (shape === "window" || shape === "window-glass") {
    body = (
      <>
        {prism(-w / 2, w / 2, 0, 0.18, -d / 2, d / 2, "bottom")}
        {shape === "window" && prism(
          -w / 2,
          w / 2,
          h / 2 - 0.09,
          h / 2 + 0.09,
          -d / 2,
          d / 2,
          "middle",
        )}
        {shape === "window-glass" && <polygon points={points([[-w/2+.19,.18,.12],[w/2-.19,.18,.12],[w/2-.19,h-.18,.12],[-w/2+.19,h-.18,.12]])} fill="#c7e9f7" fillOpacity=".35" stroke="#d9f4ff" strokeWidth=".6" />}
        {prism(-w / 2, -w / 2 + 0.19, 0, h, -d / 2, d / 2, "left")}
        {prism(w / 2 - 0.19, w / 2, 0, h, -d / 2, d / 2, "right")}
        {prism(-w / 2, w / 2, h - 0.18, h, -d / 2, d / 2, "top")}
      </>
    );
  } else body = prism(-w / 2, w / 2, 0, h, -d / 2, d / 2, "body");
  const studded =
    shape === "brick" || shape === "round" || shape === "window-glass" || (shape === "slope" && d > 1);
  const studs = [];
  if (studded)
    for (let x = 0; x < w; x++)
      for (let z = 0; z < (shape === "slope" ? 1 : d); z++) {
        const [cx, cy] = project(x + 0.5 - w / 2, h + 0.08, z + 0.5 - d / 2);
        studs.push(
          <g key={x + "," + z}>
            <ellipse
              cx={cx}
              cy={cy + 1.4}
              rx={scale * 0.32}
              ry={scale * 0.19}
              fill="#000000"
              opacity=".25"
            />
            <ellipse
              cx={cx}
              cy={cy}
              rx={scale * 0.32}
              ry={scale * 0.19}
              fill={color}
              stroke="#ffffff"
              strokeOpacity=".45"
              strokeWidth=".7"
            />
          </g>,
        );
      }
  return (
    <svg className="part-preview" viewBox="0 0 100 70" aria-hidden="true">
      {body}
      {studs}
    </svg>
  );
}

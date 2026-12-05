"use client";

interface Floating3DShapesProps {
  dark?: boolean;
}

export function Cube3D({
  size = 56,
  half = 28,
  dark = true,
  reverse = false,
  accent = "cyan",
}: {
  size?: number;
  half?: number;
  dark?: boolean;
  reverse?: boolean;
  accent?: "cyan" | "violet";
}) {
  const faceClass =
    accent === "cyan"
      ? dark
        ? "border-cyan-400/55 bg-cyan-500/10 shadow-[0_0_14px_rgba(34,211,238,0.18)]"
        : "border-indigo-500/45 bg-indigo-500/10 shadow-[0_0_10px_rgba(99,102,241,0.15)]"
      : dark
        ? "border-violet-400/55 bg-violet-500/10 shadow-[0_0_14px_rgba(167,139,250,0.18)]"
        : "border-violet-500/45 bg-violet-500/10";

  const coreHalf = Math.round(half * 0.44);
  const coreSize = coreHalf * 2;
  const innerClass = dark
    ? "border-indigo-300/65 bg-indigo-500/20"
    : "border-cyan-600/45 bg-cyan-500/15";

  const cubeFaces = [
    `translateZ(${half}px)`,
    `rotateY(180deg) translateZ(${half}px)`,
    `rotateY(90deg) translateZ(${half}px)`,
    `rotateY(-90deg) translateZ(${half}px)`,
    `rotateX(90deg) translateZ(${half}px)`,
    `rotateX(-90deg) translateZ(${half}px)`,
  ];

  const innerFaces = [
    `translateZ(${coreHalf}px)`,
    `rotateY(180deg) translateZ(${coreHalf}px)`,
    `rotateY(90deg) translateZ(${coreHalf}px)`,
    `rotateY(-90deg) translateZ(${coreHalf}px)`,
    `rotateX(90deg) translateZ(${coreHalf}px)`,
    `rotateX(-90deg) translateZ(${coreHalf}px)`,
  ];

  return (
    <div
      className="scene-3d flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <div
        className={`relative preserve-3d ${
          reverse ? "animate-spin-3d-cube-reverse" : "animate-spin-3d-cube"
        }`}
        style={{ width: size, height: size }}
      >
        {cubeFaces.map((transform, i) => (
          <div
            key={i}
            className={`absolute inset-0 rounded-md border-[1.5px] backdrop-blur-[1px] ${faceClass}`}
            style={{ transform }}
          />
        ))}

        {/* Nested Counter-Spinning Mini Core Cube */}
        <div
          className="preserve-3d animate-spin-3d-gyro absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ width: coreSize, height: coreSize }}
        >
          {innerFaces.map((transform, i) => (
            <div
              key={i}
              className={`absolute inset-0 rounded-[3px] border ${innerClass}`}
              style={{ transform }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function GyroSquares3D({ dark = true }: { dark?: boolean }) {
  const outerBorder = dark
    ? "border-indigo-400/60 bg-indigo-500/10 shadow-[0_0_16px_rgba(99,102,241,0.2)]"
    : "border-indigo-500/45 bg-indigo-500/10";
  const midBorder = dark
    ? "border-cyan-400/65 bg-cyan-500/10 shadow-[0_0_12px_rgba(34,211,238,0.2)]"
    : "border-cyan-600/45 bg-cyan-500/10";
  const innerBorder = dark
    ? "border-emerald-400/70 bg-emerald-500/15"
    : "border-emerald-600/50 bg-emerald-500/15";

  return (
    <div className="scene-3d flex h-20 w-20 items-center justify-center">
      <div className="preserve-3d animate-spin-3d-gyro relative h-16 w-16">
        <div
          className={`absolute inset-0 rounded-lg border-2 ${outerBorder}`}
          style={{ transform: "rotateX(55deg) rotateY(15deg)" }}
        />
        <div
          className={`absolute inset-2 rounded-md border-2 ${midBorder}`}
          style={{ transform: "rotateY(65deg) rotateZ(45deg)" }}
        />
        <div
          className={`absolute inset-4 rounded-sm border-[1.5px] ${innerBorder}`}
          style={{ transform: "rotateX(-55deg) rotateZ(25deg)" }}
        />
      </div>
    </div>
  );
}

export function Pyramid3D({ dark = true }: { dark?: boolean }) {
  const stroke = dark ? "rgba(56, 189, 248, 0.72)" : "rgba(79, 70, 229, 0.55)";
  const fill = dark ? "rgba(56, 189, 248, 0.1)" : "rgba(99, 102, 241, 0.08)";
  const baseClass = dark
    ? "border-cyan-400/55 bg-cyan-500/15"
    : "border-indigo-500/45 bg-indigo-500/15";

  const angles = [0, 90, 180, 270];

  return (
    <div className="scene-3d flex h-20 w-20 items-center justify-center">
      <div className="preserve-3d animate-spin-3d-pyramid relative h-14 w-14">
        {/* Square Base */}
        <div
          className={`absolute inset-0 border ${baseClass}`}
          style={{ transform: "translateY(28px) rotateX(90deg)" }}
        />
        {/* 4 Slanted Triangular Faces */}
        {angles.map((deg) => (
          <div
            key={deg}
            className="absolute inset-0 origin-bottom"
            style={{
              transform: `rotateY(${deg}deg) translateZ(28px) rotateX(30deg)`,
            }}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
              <polygon
                points="50,2 3,98 97,98"
                fill={fill}
                stroke={stroke}
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrbitalRings3D({ dark = true }: { dark?: boolean }) {
  const ring1 = dark
    ? "border-violet-400/55 shadow-[0_0_12px_rgba(167,139,250,0.2)]"
    : "border-violet-500/40";
  const ring2 = dark
    ? "border-cyan-400/55 shadow-[0_0_12px_rgba(34,211,238,0.2)]"
    : "border-cyan-600/40";
  const ring3 = dark ? "border-indigo-400/55" : "border-indigo-500/40";

  return (
    <div className="scene-3d flex h-20 w-20 items-center justify-center">
      <div className="preserve-3d animate-spin-3d-cube relative h-16 w-16">
        <div
          className={`absolute inset-0 rounded-full border-2 ${ring1}`}
          style={{ transform: "rotateX(65deg)" }}
        />
        <div
          className={`absolute inset-0 rounded-full border-2 ${ring2}`}
          style={{ transform: "rotateY(65deg) rotateX(25deg)" }}
        />
        <div
          className={`absolute inset-1 rounded-full border-[1.5px] ${ring3}`}
          style={{ transform: "rotateY(20deg) rotateX(-60deg)" }}
        />
        <div
          className={`absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-xs border ${
            dark
              ? "border-cyan-300 bg-cyan-400/35"
              : "border-indigo-500 bg-indigo-400/35"
          }`}
        />
      </div>
    </div>
  );
}

export function Crystal3D({ dark = true }: { dark?: boolean }) {
  const stroke = dark
    ? "rgba(167, 139, 250, 0.78)"
    : "rgba(99, 102, 241, 0.6)";
  const fillTop = dark
    ? "rgba(167, 139, 250, 0.14)"
    : "rgba(99, 102, 241, 0.1)";
  const fillBot = dark
    ? "rgba(34, 211, 238, 0.12)"
    : "rgba(14, 165, 233, 0.1)";
  const angles = [0, 90, 180, 270];

  return (
    <div className="scene-3d flex h-20 w-20 items-center justify-center">
      <div className="preserve-3d animate-spin-3d-crystal relative h-12 w-12">
        {angles.map((deg) => (
          <div
            key={`top-${deg}`}
            className="absolute inset-0 origin-bottom"
            style={{
              transform: `translateY(-14px) rotateY(${deg}deg) translateZ(20px) rotateX(32deg)`,
            }}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
              <polygon
                points="50,5 4,96 96,96"
                fill={fillTop}
                stroke={stroke}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ))}
        {angles.map((deg) => (
          <div
            key={`bot-${deg}`}
            className="absolute inset-0 origin-top"
            style={{
              transform: `translateY(34px) rotateY(${deg}deg) translateZ(20px) rotateX(-32deg)`,
            }}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
              <polygon
                points="4,4 96,4 50,95"
                fill={fillBot}
                stroke={dark ? "rgba(34, 211, 238, 0.75)" : "rgba(14, 165, 233, 0.6)"}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Helix3D({ dark = true }: { dark?: boolean }) {
  const rungs = [0, 1, 2, 3, 4, 5];
  return (
    <div className="scene-3d flex h-20 w-16 flex-col items-center justify-center gap-1.5">
      {rungs.map((idx) => (
        <div
          key={idx}
          className="preserve-3d animate-spin-3d-helix relative flex h-2 w-12 items-center justify-between"
          style={{ animationDelay: `${-idx * 0.45}s` }}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              dark
                ? "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]"
                : "bg-indigo-600"
            }`}
            style={{ transform: "translateZ(6px)" }}
          />
          <span
            className={`h-[1.5px] flex-1 mx-0.5 ${
              dark ? "bg-indigo-400/45" : "bg-indigo-300"
            }`}
          />
          <span
            className={`h-2 w-2 rounded-full ${
              dark
                ? "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]"
                : "bg-violet-600"
            }`}
            style={{ transform: "translateZ(-6px)" }}
          />
        </div>
      ))}
    </div>
  );
}

export function HexPrism3D({ dark = true }: { dark?: boolean }) {
  const faces = [0, 60, 120, 180, 240, 300];
  return (
    <div className="scene-3d flex h-20 w-20 items-center justify-center">
      <div className="preserve-3d animate-spin-3d-pyramid relative h-10 w-8">
        {faces.map((deg) => (
          <div
            key={deg}
            className={`absolute inset-0 rounded-xs border-[1.5px] ${
              dark
                ? "border-emerald-400/60 bg-emerald-500/12 shadow-[0_0_10px_rgba(16,185,129,0.2)]"
                : "border-emerald-600/45 bg-emerald-500/10"
            }`}
            style={{
              transform: `rotateY(${deg}deg) translateZ(22px)`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function CodeHoloCard3D({
  lang,
  badge,
  lines,
  dark = true,
  variant = "a",
  compact = false,
}: {
  lang: "HTML" | "CSS" | "JS";
  badge: string;
  lines: string[];
  dark?: boolean;
  variant?: "a" | "b";
  compact?: boolean;
}) {
  const palette =
    lang === "HTML"
      ? dark
        ? {
            border: "border-orange-400/45 bg-slate-950/85 shadow-[0_12px_30px_rgba(251,146,60,0.16)]",
            pill: "bg-orange-500/25 text-orange-300 ring-1 ring-orange-400/50",
            text: "text-orange-200/90",
            beam: "from-orange-500/20 via-orange-400/5 to-transparent",
          }
        : {
            border: "border-orange-300 bg-white/95 shadow-md",
            pill: "bg-orange-100 text-orange-800 ring-1 ring-orange-300",
            text: "text-orange-900",
            beam: "from-orange-400/15 to-transparent",
          }
      : lang === "CSS"
        ? dark
          ? {
              border: "border-cyan-400/45 bg-slate-950/85 shadow-[0_12px_30px_rgba(34,211,238,0.16)]",
              pill: "bg-cyan-500/25 text-cyan-300 ring-1 ring-cyan-400/50",
              text: "text-cyan-200/90",
              beam: "from-cyan-500/20 via-cyan-400/5 to-transparent",
            }
          : {
              border: "border-cyan-300 bg-white/95 shadow-md",
              pill: "bg-cyan-100 text-cyan-800 ring-1 ring-cyan-300",
              text: "text-cyan-900",
              beam: "from-cyan-400/15 to-transparent",
            }
        : dark
          ? {
              border: "border-violet-400/45 bg-slate-950/85 shadow-[0_12px_30px_rgba(167,139,250,0.18)]",
              pill: "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/50",
              text: "text-violet-200/90",
              beam: "from-violet-500/20 via-violet-400/5 to-transparent",
            }
          : {
              border: "border-indigo-300 bg-white/95 shadow-md",
              pill: "bg-amber-100 text-amber-900 ring-1 ring-amber-300",
              text: "text-indigo-900",
              beam: "from-violet-400/15 to-transparent",
            };

  return (
    <div className="scene-3d">
      <div
        className={`preserve-3d relative rounded-xl border backdrop-blur-md ${
          variant === "a" ? "animate-float-3d-card-a" : "animate-float-3d-card-b"
        } ${palette.border} ${compact ? "px-2.5 py-2" : "w-44 px-3 py-2.5"}`}
      >
        {/* 3D Layer Popped Forward (+translateZ) */}
        <div
          className="mb-1.5 flex items-center justify-between gap-2"
          style={{ transform: "translateZ(18px)" }}
        >
          <div className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400/80" />
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400/80" />
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
          </div>
          <span
            className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider ${palette.pill}`}
          >
            {badge}
          </span>
        </div>

        {/* Code Lines + Active 3D Scan Highlight */}
        <div
          className="relative overflow-hidden rounded-lg p-1"
          style={{ transform: "translateZ(8px)" }}
        >
          <div
            aria-hidden="true"
            className={`animate-code-scan pointer-events-none absolute inset-x-0 top-0 h-3 bg-gradient-to-r ${palette.beam}`}
          />
          <pre
            className={`relative font-mono leading-snug whitespace-pre overflow-hidden ${
              compact ? "text-[8.5px]" : "text-[10px]"
            } ${palette.text}`}
          >
            {lines.join("\n")}
          </pre>
        </div>
      </div>
    </div>
  );
}

export const HOLO_HTML_LINES = [
  `<div class="cube">`,
  `  <face z="28" />`,
  `</div>`,
];

export const HOLO_CSS_LINES = [
  `.cube {`,
  `  perspective:720;`,
  `  rotate: 360deg;`,
  `}`,
];

export const HOLO_JS_LINES = [
  `function mid(l,h){`,
  `  return (l+h)>>1;`,
  `}`,
];

export function Floating3DSideShapes({ dark = true }: Floating3DShapesProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] hidden overflow-hidden 2xl:block"
    >
      {/* Left Side Top: 3D Rotating Double Cube */}
      <div className="animate-float-token absolute top-24 left-3 xl:left-7 opacity-80">
        <Cube3D size={54} half={27} dark={dark} accent="cyan" />
      </div>

      {/* Left Side Upper-Mid: Moving 3D HTML Code Card */}
      <div className="hidden xl:block absolute top-[32%] left-2 2xl:left-6 opacity-80">
        <CodeHoloCard3D
          lang="HTML"
          badge="<HTML/>"
          lines={HOLO_HTML_LINES}
          dark={dark}
          variant="a"
        />
      </div>

      {/* Left Side Lower-Mid: 3D Spinning Nested Squares */}
      <div className="animate-float-token absolute top-[58%] left-3 xl:left-8 [animation-delay:1.5s] opacity-75">
        <GyroSquares3D dark={dark} />
      </div>

      {/* Left Side Bottom: 3D Rotating Pyramid */}
      <div className="animate-float-token absolute bottom-12 left-4 xl:left-9 [animation-delay:2.8s] opacity-80">
        <Pyramid3D dark={dark} />
      </div>

      {/* Right Side Top: 3D Orbital Rings + Diamond Core */}
      <div className="animate-float-token absolute top-24 right-3 xl:right-7 [animation-delay:0.8s] opacity-80">
        <OrbitalRings3D dark={dark} />
      </div>

      {/* Right Side Upper-Mid: Moving 3D CSS Animation Card */}
      <div className="hidden xl:block absolute top-[34%] right-2 2xl:right-6 opacity-80">
        <CodeHoloCard3D
          lang="CSS"
          badge="{CSS3}"
          lines={HOLO_CSS_LINES}
          dark={dark}
          variant="b"
        />
      </div>

      {/* Right Side Mid: 3D Counter-Rotating Violet Cube */}
      <div className="animate-float-token absolute top-[58%] right-4 xl:right-9 [animation-delay:2.2s] opacity-75">
        <Cube3D
          size={46}
          half={23}
          dark={dark}
          reverse
          accent="violet"
        />
      </div>

      {/* Right Side Bottom: Moving 3D JavaScript Code Card */}
      <div className="hidden xl:block absolute bottom-12 right-2 2xl:right-6 opacity-85">
        <CodeHoloCard3D
          lang="JS"
          badge="JS()"
          lines={HOLO_JS_LINES}
          dark={dark}
          variant="a"
        />
      </div>
    </div>
  );
}

export function Compact3DGeometryStrip({ dark = true }: Floating3DShapesProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-fade-slide-up [animation-delay:160ms] hidden lg:flex flex-col gap-3 rounded-2xl border p-4 ${
        dark
          ? "border-white/10 bg-slate-900/55 backdrop-blur-xl"
          : "border-slate-200/80 bg-white/80"
      }`}
    >
      <div className="flex items-center justify-around">
        <Cube3D size={40} half={20} dark={dark} accent="cyan" />
        <div className="scale-75">
          <GyroSquares3D dark={dark} />
        </div>
        <div className="scale-75">
          <Pyramid3D dark={dark} />
        </div>
        <div className="scale-75">
          <OrbitalRings3D dark={dark} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <CodeHoloCard3D
          lang="HTML"
          badge="<HTML/>"
          lines={HOLO_HTML_LINES}
          dark={dark}
          variant="a"
          compact
        />
        <CodeHoloCard3D
          lang="CSS"
          badge="{CSS}"
          lines={HOLO_CSS_LINES}
          dark={dark}
          variant="b"
          compact
        />
        <CodeHoloCard3D
          lang="JS"
          badge="JS()"
          lines={HOLO_JS_LINES}
          dark={dark}
          variant="a"
          compact
        />
      </div>
    </div>
  );
}

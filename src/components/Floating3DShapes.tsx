"use client";

interface Floating3DShapesProps {
  dark?: boolean;
}

function Cube3D({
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

function GyroSquares3D({ dark = true }: { dark?: boolean }) {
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

function Pyramid3D({ dark = true }: { dark?: boolean }) {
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

function OrbitalRings3D({ dark = true }: { dark?: boolean }) {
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

export function Floating3DSideShapes({ dark = true }: Floating3DShapesProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] hidden overflow-hidden md:block"
    >
      {/* Left Side Top: 3D Rotating Double Cube */}
      <div className="animate-float-token absolute top-28 left-3 xl:left-8 opacity-80">
        <Cube3D size={56} half={28} dark={dark} accent="cyan" />
      </div>

      {/* Left Side Mid: 3D Spinning Nested Squares */}
      <div className="animate-float-token absolute top-1/2 left-2 xl:left-7 [animation-delay:1.5s] opacity-75">
        <GyroSquares3D dark={dark} />
      </div>

      {/* Left Side Bottom: 3D Rotating Pyramid */}
      <div className="animate-float-token absolute bottom-16 left-4 xl:left-10 [animation-delay:2.8s] opacity-80">
        <Pyramid3D dark={dark} />
      </div>

      {/* Right Side Top: 3D Orbital Rings + Diamond Core */}
      <div className="animate-float-token absolute top-28 right-3 xl:right-8 [animation-delay:0.8s] opacity-80">
        <OrbitalRings3D dark={dark} />
      </div>

      {/* Right Side Mid: 3D Counter-Rotating Violet Cube */}
      <div className="animate-float-token absolute top-[54%] right-4 xl:right-9 [animation-delay:2.2s] opacity-75">
        <Cube3D
          size={48}
          half={24}
          dark={dark}
          reverse
          accent="violet"
        />
      </div>

      {/* Right Side Bottom: 3D Rotating Pyramid / Prism */}
      <div className="animate-float-token absolute bottom-14 right-3 xl:right-8 [animation-delay:3.4s] opacity-80">
        <GyroSquares3D dark={dark} />
      </div>
    </div>
  );
}

export function Compact3DGeometryStrip({ dark = true }: Floating3DShapesProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-fade-slide-up [animation-delay:160ms] hidden lg:flex items-center justify-around rounded-2xl border px-4 py-3 ${
        dark
          ? "border-white/10 bg-slate-900/55 backdrop-blur-xl"
          : "border-slate-200/80 bg-white/80"
      }`}
    >
      <Cube3D size={42} half={21} dark={dark} accent="cyan" />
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
  );
}

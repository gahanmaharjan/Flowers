import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface EnvelopeSceneProps {
  active: boolean;
  title: string;
  notePreview: string;
  onOpened: () => void;
}

interface DustMote {
  id: number;
  left: string;
  top: string;
  size: number;
  drift: string;
  duration: string;
  delay: string;
  opacity: number;
}

interface SparkleParticle {
  id: number;
  x: number;
  y: number;
  dx: string;
  dy: string;
  size: number;
  color: string;
  dur: string;
}

const SPARKLE_COLORS = ['#ffe7b3', '#ffd285', '#f7a6bd', '#ffedf2', '#f37c9b', '#fff5dc'];

export function EnvelopeScene({ active, title, notePreview, onOpened }: EnvelopeSceneProps) {
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'open'>('sealed');
  const [sparkles, setSparkles] = useState<SparkleParticle[]>([]);
  const sealRef = useRef<HTMLButtonElement | null>(null);
  const timersRef = useRef<number[]>([]);

  // Reset envelope back to sealed state whenever user replays Scene 1
  useEffect(() => {
    if (active) {
      setPhase('sealed');
      setSparkles([]);
    }
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [active]);

  const motes = useMemo<DustMote[]>(() => {
    const items: DustMote[] = [];
    for (let i = 0; i < 28; i++) {
      // Deterministic scatter so re-renders stay silky smooth
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 131) % 233280) / 233280;
      const r3 = ((seed * 13 + 71) % 233280) / 233280;
      items.push({
        id: i,
        left: `${(r1 * 96 + 2).toFixed(1)}%`,
        top: `${(r2 * 88 + 10).toFixed(1)}%`,
        size: 2.5 + r3 * 4.5,
        drift: `${((r1 - 0.5) * 48).toFixed(1)}px`,
        duration: `${(8 + r3 * 8).toFixed(1)}s`,
        delay: `${(-r2 * 10).toFixed(1)}s`,
        opacity: 0.22 + r3 * 0.42,
      });
    }
    return items;
  }, []);

  const spawnSparkleBurst = useCallback(() => {
    const rect = sealRef.current?.getBoundingClientRect();
    const originX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const originY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;

    const batch: SparkleParticle[] = [];
    const count = 34;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 68 + Math.random() * 145;
      batch.push({
        id: Date.now() + i,
        x: originX,
        y: originY,
        dx: `${Math.cos(angle) * dist}px`,
        dy: `${Math.sin(angle) * dist - 18}px`,
        size: 3 + Math.random() * 5.5,
        color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
        dur: `${(580 + Math.random() * 440).toFixed(0)}ms`,
      });
    }
    setSparkles(batch);
  }, []);

  const handleOpen = useCallback(() => {
    if (phase !== 'sealed' || !active) return;

    spawnSparkleBurst();
    setPhase('opening');

    const t1 = window.setTimeout(() => {
      setPhase('open');
    }, 160);

    const t2 = window.setTimeout(() => {
      onOpened();
    }, 1480);

    timersRef.current = [t1, t2];
  }, [active, onOpened, phase, spawnSparkleBurst]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleOpen();
    }
  };

  return (
    <section
      aria-label="Wax-sealed envelope"
      className={`envelope-backdrop fixed inset-0 flex flex-col items-center justify-center px-6 transition-all duration-700 ease-out ${
        active ? 'opacity-100 pointer-events-auto scale-100' : 'opacity-0 pointer-events-none scale-105'
      }`}
    >
      {/* Floating ambient golden-blush dust motes */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        {motes.map((m) => (
          <span
            key={m.id}
            className="dust-mote"
            style={
              {
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                '--mote-drift': m.drift,
                '--mote-duration': m.duration,
                '--mote-delay': m.delay,
                '--mote-opacity': String(m.opacity),
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Sparkle burst particles radiating from broken wax seal */}
      {sparkles.map((sp) => (
        <span
          key={sp.id}
          className="sparkle-burst-dot"
          aria-hidden="true"
          style={
            {
              left: `${sp.x}px`,
              top: `${sp.y}px`,
              width: `${sp.size}px`,
              height: `${sp.size}px`,
              backgroundColor: sp.color,
              boxShadow: `0 0 10px ${sp.color}`,
              '--dx': sp.dx,
              '--dy': sp.dy,
              '--dur': sp.dur,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Subtle editorial header above envelope */}
      <div
        className={`relative z-10 mb-12 text-center transition-all duration-500 ${
          phase === 'sealed' ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3'
        }`}
      >
        <h1
          className="text-4xl sm:text-5xl font-medium tracking-tight text-[#fbeff2]"
          style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
        >
          {title}
        </h1>
        <p className="mt-3 text-sm tracking-wide text-[#dfbfc8]/85">
          Tap the wax seal to open
        </p>
      </div>

      {/* Tactile 3D Paper Envelope */}
      <div className="envelope-stage relative z-10 flex items-center justify-center">
        <div
          role="button"
          tabIndex={active && phase === 'sealed' ? 0 : -1}
          aria-label="Open sealed envelope to reveal 3D bouquet"
          onClick={handleOpen}
          onKeyDown={handleKeyDown}
          className={`envelope-wrapper cursor-pointer select-none ${
            phase !== 'sealed' ? 'is-opening' : ''
          } ${phase === 'open' ? 'is-open' : ''}`}
        >
          <div className="envelope-shadow" aria-hidden="true" />

          {/* Back shell & blush inner liner */}
          <div className="envelope-back paper-grain" aria-hidden="true">
            <div className="envelope-liner" />
          </div>

          {/* Inner Note Card that smoothly slides up when opened */}
          <div className="envelope-letter paper-grain">
            <div className="envelope-letter-frame" aria-hidden="true" />
            <p
              className="text-3xl sm:text-[34px] leading-snug text-[#6e1f36]"
              style={{ fontFamily: 'var(--font-script)' }}
            >
              {title}
            </p>
            <p
              className="mt-2.5 max-w-[260px] text-[13px] sm:text-sm leading-relaxed text-[#5c3a43]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {notePreview}
            </p>
            <span className="mt-3.5 text-[11px] tracking-[0.18em] text-[#a56876]">
              WITH LOVE
            </span>
          </div>

          {/* Left, Right, and Bottom pocket folds */}
          <div className="envelope-flap-left paper-grain" aria-hidden="true" />
          <div className="envelope-flap-right paper-grain" aria-hidden="true" />
          <div className="envelope-flap-bottom paper-grain" aria-hidden="true" />

          {/* Delicate hairline gold-blush fold accents */}
          <svg
            className="envelope-crease-line"
            viewBox="0 0 440 297"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 297 L220 135 L440 297" stroke="rgba(165, 118, 102, 0.28)" strokeWidth="1" />
            <path d="M0 0 L220 156 L440 0" stroke="rgba(165, 118, 102, 0.16)" strokeWidth="1" />
          </svg>

          {/* Hinged Top Flap */}
          <div className="envelope-flap-top" aria-hidden="true">
            <div className="envelope-flap-top-front paper-grain" />
            <div className="envelope-flap-top-back paper-grain" />
          </div>

          {/* Embossed Crimson Heart Wax Seal */}
          <button
            ref={sealRef}
            type="button"
            tabIndex={-1}
            aria-label="Break wax seal"
            onClick={(e) => {
              e.stopPropagation();
              handleOpen();
            }}
            className={`wax-seal-btn ${phase !== 'sealed' ? 'is-cracked' : ''}`}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
              <defs>
                <radialGradient id="waxBodyGrad" cx="36%" cy="30%" r="68%">
                  <stop offset="0%" stopColor="#c42e4d" />
                  <stop offset="48%" stopColor="#931630" />
                  <stop offset="86%" stopColor="#5e091b" />
                  <stop offset="100%" stopColor="#3d0511" />
                </radialGradient>
                <radialGradient id="waxInnerPool" cx="55%" cy="62%" r="65%">
                  <stop offset="0%" stopColor="#7a1127" />
                  <stop offset="70%" stopColor="#9d1b36" />
                  <stop offset="100%" stopColor="#c13350" />
                </radialGradient>
                <linearGradient id="heartEmboss" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f398ad" stopOpacity="0.92" />
                  <stop offset="48%" stopColor="#c73d5b" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#660d21" stopOpacity="0.95" />
                </linearGradient>
              </defs>
              {/* Organic hand-poured wax silhouette */}
              <path
                d="M50 5 C61 4, 71 9, 80 15 C89 22, 95 34, 95 47 C96 60, 91 74, 82 83 C73 92, 61 95, 48 95 C35 95, 22 90, 14 81 C6 72, 4 58, 5 45 C6 31, 13 19, 23 12 C32 6, 41 6, 50 5 Z"
                fill="url(#waxBodyGrad)"
              />
              {/* Soft outer rim specular glaze */}
              <path
                d="M22 24 C34 11, 56 8, 72 18"
                stroke="rgba(255, 198, 212, 0.34)"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
              {/* Pressed circular stamp recess */}
              <circle cx="50" cy="50" r="32" fill="url(#waxInnerPool)" stroke="rgba(60, 5, 17, 0.55)" strokeWidth="2.5" />
              <circle cx="50" cy="50" r="28" fill="none" stroke="rgba(247, 170, 189, 0.25)" strokeWidth="1.2" />
              {/* Embossed heart crest */}
              <path
                d="M50 67 C48 65, 31 54.5, 31 43.2 C31 37.2, 35.8 33, 41.2 33 C45 33, 48.2 35.2, 50 38.4 C51.8 35.2, 55 33, 58.8 33 C64.2 33, 69 37.2, 69 43.2 C69 54.5, 52 65, 50 67 Z"
                fill="url(#heartEmboss)"
                stroke="rgba(60, 5, 17, 0.45)"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Crisp upper-left wax catchlight on heart */}
              <path
                d="M36 42 C36.5 38.2, 39.2 36.2, 42.2 36.5"
                stroke="rgba(255, 224, 232, 0.62)"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Subtle footer helper */}
      <p
        className={`relative z-10 mt-12 text-xs tracking-wide text-[#c9a3ae]/70 transition-opacity duration-500 ${
          phase === 'sealed' ? 'opacity-100' : 'opacity-0'
        }`}
      >
        Press Enter or click the seal
      </p>
    </section>
  );
}

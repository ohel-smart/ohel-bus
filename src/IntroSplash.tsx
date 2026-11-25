import { useEffect, useRef, useState } from 'react';
import { GlassIconReveal } from './components/ui/liquid-glass-logo-reveal';
import dbService from './services/db';

// Opening screen: the app icon is revealed by a liquid-glass tile (WebGL) while the app loads underneath.
// Shown to everyone on each app open. Tap skips it; `?intro=0` turns it off; skipped for reduced-motion users.
//
// Timing: the reveal plays fast (~1.2 s) and the screen fades out (~0.3 s), about 1.5 s in all. If the app is
// not ready yet when the reveal ends (still no connection / first data not delivered), the logo stays and a
// band of light keeps passing over it until the app is ready (never longer than MAX_WAIT_MS).
const BG = '#05070c';
const SPEED = 3;            // reveal speed (1 = the original ~3.5 s reveal)
const FADE_MS = 300;
const MAX_WAIT_MS = 8000;   // never keep the app hidden longer than this after the reveal
const TILE = 380;
const LOGO_SCALE = 0.62;
const skip = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get('intro');
    return q === '0' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch { return false; }
})();

// "Ready" = the device is online AND the app has its data (a copy already on the device, or the first
// answer from the server has arrived).
function useAppReady(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [hasData, setHasData] = useState(() => dbService.getUsers().length > 0);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const unsub = dbService.subscribe(() => setHasData(true));
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); unsub(); };
  }, []);
  return online && hasData;
}

export default function IntroSplash() {
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>(skip ? 'gone' : 'show');
  const [revealed, setRevealed] = useState(false);
  const ready = useAppReady();
  const fadeStarted = useRef(false);

  const fade = () => {
    if (fadeStarted.current) return;
    fadeStarted.current = true;
    setPhase('fade');
    window.setTimeout(() => setPhase('gone'), FADE_MS + 20);
  };

  // Reveal finished and the app is ready -> go. Not ready -> wait (light keeps passing), but never past the cap.
  useEffect(() => {
    if (!revealed || phase !== 'show') return;
    if (ready) { fade(); return; }
    const t = window.setTimeout(fade, MAX_WAIT_MS);
    return () => window.clearTimeout(t);
  }, [revealed, ready, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'gone') return null;
  const waiting = revealed && !ready && phase === 'show';
  // Same size the glass tile gives the logo (see GlassIconReveal's tile = min(tileSize, min(w,h)/1.75)).
  const tile = Math.min(TILE, Math.min(window.innerWidth, window.innerHeight) / 1.75);
  const logoPx = tile * LOGO_SCALE * 1.182; // measured against the glass-drawn logo
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100000, background: BG,
        opacity: phase === 'fade' ? 0 : 1, transition: `opacity ${FADE_MS}ms ease`,
        pointerEvents: phase === 'fade' ? 'none' : 'auto',
      }}
      onClick={fade}
    >
      <style>{`@keyframes intro-sheen{from{background-position:130% 0}to{background-position:-30% 0}}`}</style>
      <GlassIconReveal
        logo="/logo-splash.png"
        label="אוהל סמרט"
        look="dark"
        loop={false}
        speed={SPEED}
        originalColors
        background={BG}
        plateColor="#000000"
        tileSize={TILE}
        logoScale={LOGO_SCALE}
        finalScale={1}
        onFinished={() => setRevealed(true)}
        style={{ position: 'absolute', inset: 0 }}
      />
      {waiting && (
        <div
          aria-hidden
          style={{
            position: 'absolute', inset: 0, margin: 'auto', width: logoPx, height: logoPx, pointerEvents: 'none',
            WebkitMaskImage: 'url(/logo-splash.png)', maskImage: 'url(/logo-splash.png)',
            WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center', maskPosition: 'center',
            backgroundImage: 'linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.85) 50%, transparent 62%)',
            backgroundSize: '250% 100%', backgroundRepeat: 'no-repeat',
            animation: 'intro-sheen 1.3s ease-in-out infinite',
          }}
        />
      )}
    </div>
  );
}

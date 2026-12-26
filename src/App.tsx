import { useCallback, useEffect, useRef, useState } from 'react';
import { Game, type Hud, type PowerKind, type Result } from './game/Game';
import type { Who } from './game/lines';
import { DungIcon, PowerIcon, SpeakerIcon, TrophyIcon } from './ui/icons';
import splash from './assets/splash.jpg';
import caught from './assets/caught.jpg';

type Screen = 'loading' | 'menu' | 'play' | 'over';
interface Bubble {
  id: number;
  who: Who;
  text: string;
}
type ToastKind = PowerKind | 'milestone' | 'snip';

const POWER: Record<PowerKind, { ml: string; en: string; color: string }> = {
  thotti: { ml: 'തോട്ടി', en: 'Magnet', color: '#4cc9f0' },
  kuda: { ml: 'കുട', en: 'Fly', color: '#ff5fa2' },
  netti: { ml: 'നെറ്റിപ്പട്ടം', en: 'Board', color: '#ffd21f' },
  chenda: { ml: 'ചെണ്ട', en: 'Score ×2', color: '#ff7b00' },
};
const TOAST: Record<ToastKind, { ml: string; en: string; color: string }> = {
  thotti: { ml: 'തോട്ടി കിട്ടി!', en: 'Dung magnet', color: '#4cc9f0' },
  kuda: { ml: 'കുടമാറ്റം!', en: 'Fly with the kuda', color: '#ff5fa2' },
  netti: { ml: 'നെറ്റിപ്പട്ടം!', en: 'Golden hover-board', color: '#ffd21f' },
  chenda: { ml: 'മേളം മുറുകി!', en: 'Score ×2', color: '#ff7b00' },
  milestone: { ml: 'പൂരം പൊടിപൂരം!', en: '+1000', color: '#ffffff' },
  snip: { ml: 'ആനവാല് വെട്ടി!', en: 'Snip! Now run!', color: '#ffd21f' },
};
const WHO: Record<Who, { name: string; cls: string }> = {
  gedi: { name: 'ഗഡി', cls: 'bg-gold text-ink' },
  pappan: { name: 'പാപ്പാൻ', cls: 'bg-pooram text-white' },
  mc: { name: 'പൂരം', cls: 'bg-[#7e22ce] text-white' },
};
const REVIVE_COST = 50;
const EMPTY: Hud = { score: 0, dung: 0, mult: 1, powers: { thotti: 0, kuda: 0, netti: 0, chenda: 0 }, close: false, speed: 0 };

const load = (k: string) => {
  try {
    return Number(localStorage.getItem(k) || 0) || 0;
  } catch {
    return 0;
  }
};
const save = (k: string, v: number) => {
  try {
    localStorage.setItem(k, String(v));
  } catch {
    /* storage unavailable */
  }
};

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const uid = useRef(0);
  const banked = useRef(0);
  const [revived, setRevived] = useState(false);
  const [fail, setFail] = useState(false);
  const [coach, setCoach] = useState<{ id: number; kind: 'up' | 'down' } | null>(null);
  const [screen, setScreen] = useState<Screen>('loading');
  const [hud, setHud] = useState<Hud>(EMPTY);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [toast, setToast] = useState<{ id: number; kind: ToastKind } | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [best, setBest] = useState(() => load('gedi_best'));
  const [bank, setBank] = useState(() => load('gedi_dung'));

  useEffect(() => {
    let dead = false;
    let g: Game | null = null;
    const fonts = document.fonts
      ? Promise.all([document.fonts.load('800 32px "Baloo Chettan 2"', 'തൃശ്ശൂർ പൂരം'), document.fonts.load('800 32px "Baloo Chettan 2"', 'GEDI'), document.fonts.load('700 32px "Baloo Chettan 2"', 'ഗഡി')])
      : Promise.resolve([]);
    const wait = new Promise((r) => setTimeout(r, 3000));
    Promise.race([fonts, wait])
      .catch(() => undefined)
      .then(() => {
        if (dead || !host.current) return;
        try {
          g = new Game(host.current, {
          onHud: setHud,
          onSay: (who, text, dur) => {
            const id = ++uid.current;
            setBubbles((b) => [...b.filter((x) => x.who !== who).slice(-1), { id, who, text }]);
            window.setTimeout(() => setBubbles((b) => b.filter((x) => x.id !== id)), dur * 1000);
          },
          onToast: (kind) => setToast({ id: ++uid.current, kind }),
          onHint: (kind) => {
            const id = ++uid.current;
            setCoach({ id, kind });
            window.setTimeout(() => setCoach((c) => (c && c.id === id ? null : c)), 950);
          },
          onOver: (r) => {
            setResult(r);
            setScreen('over');
            const nb = Math.max(load('gedi_best'), r.score);
            save('gedi_best', nb);
            setBest(nb);
            const nd = load('gedi_dung') + (r.dung - banked.current);
            banked.current = r.dung;
            save('gedi_dung', nd);
            setBank(nd);
          },
          });
          game.current = g;
        } catch {
          setFail(true);
        }
        setScreen('menu');
      });
    return () => {
      dead = true;
      g?.dispose();
      game.current = null;
    };
  }, []);

  const play = useCallback(() => {
    const g = game.current;
    if (!g) return;
    g.best = load('gedi_best');
    g.start();
    banked.current = 0;
    setRevived(false);
    setHud(EMPTY);
    setBubbles([]);
    setToast(null);
    setPaused(false);
    setScreen('play');
    setHint(true);
    window.setTimeout(() => setHint(false), 6500);
  }, []);
  const revive = useCallback(() => {
    const g = game.current;
    const nd = load('gedi_dung') - REVIVE_COST;
    if (!g || nd < 0) return;
    save('gedi_dung', nd);
    setBank(nd);
    setRevived(true);
    setBubbles([]);
    g.revive();
    setScreen('play');
  }, []);
  const menu = useCallback(() => {
    game.current?.toMenu();
    setPaused(false);
    setScreen('menu');
  }, []);
  const togglePause = useCallback((p?: boolean) => {
    setPaused((cur) => {
      const next = p ?? !cur;
      game.current?.setPaused(next);
      return next;
    });
  }, []);
  const toggleMute = useCallback(() => {
    setMuted((m) => {
      game.current?.sound.setMuted(!m);
      return !m;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') toggleMute();
      if (screen === 'play' && (e.key === 'p' || e.key === 'P' || e.key === 'Escape')) togglePause();
      if ((screen === 'menu' || screen === 'over') && e.key === 'Enter') play();
    };
    const onVis = () => {
      if (document.hidden && screen === 'play') togglePause(true);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [screen, play, togglePause, toggleMute]);

  const active = (Object.keys(POWER) as PowerKind[]).filter((k) => hud.powers[k] > 0);
  const lines = Math.min(0.75, hud.speed * 0.5 + (hud.powers.kuda > 0 ? 0.35 : 0) + (hud.powers.chenda > 0 ? 0.2 : 0));

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink font-sans select-none">
      <div ref={host} className="absolute inset-0 touch-none" />

      {/* ------------------------------ HUD ------------------------------ */}
      {screen === 'play' && (
        <div className="pointer-events-none absolute inset-0">
          <div className="speedlines" style={{ opacity: lines }} />
          {hud.close && <div className="danger absolute inset-0" />}

          <div className="absolute left-3 top-3 flex flex-col items-start gap-2 sm:left-5 sm:top-4">
            <div className="comic -skew-x-6 bg-gold px-4 py-1">
              <div className="skew-x-6">
                <div className="text-[11px] font-extrabold leading-none tracking-wider text-pooram">സ്കോർ</div>
                <div className="text-3xl font-extrabold leading-none tabular-nums text-ink sm:text-4xl">{hud.score.toLocaleString('en-IN')}</div>
              </div>
            </div>
            {hud.mult > 1 && <div className="comic wobble bg-[#ff7b00] px-3 py-0.5 text-lg font-extrabold text-white">×2 മേളം!</div>}
            {active.map((k) => (
              <div key={k} className="comic pop flex items-center gap-2 bg-white/95 py-1 pl-1.5 pr-3">
                <PowerIcon kind={k} className="h-8 w-8" />
                <div>
                  <div className="text-xs font-extrabold leading-none text-ink">{POWER[k].ml}</div>
                  <div className="mt-1 h-2.5 w-24 overflow-hidden rounded-full border-2 border-ink bg-ink/15">
                    <div className="h-full rounded-full" style={{ width: `${hud.powers[k] * 100}%`, background: POWER[k].color }} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pointer-events-auto absolute right-3 top-3 flex items-center gap-2 sm:right-5 sm:top-4">
            <div className="comic flex items-center gap-1.5 bg-cream py-1 pl-2 pr-3">
              <DungIcon className="h-8 w-8" />
              <span className="text-2xl font-extrabold tabular-nums text-ink sm:text-3xl">{hud.dung}</span>
            </div>
            <button aria-label={muted ? 'Unmute' : 'Mute'} onClick={(e) => (toggleMute(), e.currentTarget.blur())} className="btn grid h-11 w-11 place-items-center bg-white text-xl">
              <SpeakerIcon muted={muted} className="h-6 w-6" />
            </button>
            <button aria-label="Pause" onClick={() => togglePause(true)} className="btn grid h-11 w-11 place-items-center bg-white text-lg font-extrabold text-ink">
              <span className="flex gap-1">
                <i className="block h-4 w-1.5 rounded-sm bg-ink" />
                <i className="block h-4 w-1.5 rounded-sm bg-ink" />
              </span>
            </button>
          </div>

          {/* speech bubbles */}
          <div className="absolute inset-x-0 top-[19%] flex flex-col items-center gap-2 px-4 short:top-[25%]">
            {bubbles.map((b) => (
              <div key={b.id} className={`pop relative max-w-[92%] ${b.who === 'pappan' ? 'sm:-translate-x-16' : b.who === 'gedi' ? 'sm:translate-x-16' : ''}`}>
                <span className={`comic absolute -top-3 left-3 z-10 px-2 text-xs font-extrabold ${WHO[b.who].cls}`} style={{ boxShadow: '2px 2px 0 #1d1326', borderWidth: 2, borderRadius: 8 }}>
                  {WHO[b.who].name}
                </span>
                <div className={`comic px-4 pb-1.5 pt-2.5 text-center text-lg font-bold leading-snug sm:text-2xl short:text-lg! ${b.who === 'pappan' ? 'bg-[#ffe3e3]' : 'bg-white'}`}>{b.text}</div>
              </div>
            ))}
          </div>

          {toast && (
            <div key={toast.id} className="absolute inset-x-0 top-[36%] flex justify-center px-4 short:top-[40%]">
              <div className="toast text-center">
                <div className="ink text-5xl font-extrabold sm:text-7xl short:text-4xl!" style={{ color: TOAST[toast.kind].color }}>
                  {TOAST[toast.kind].ml}
                </div>
                <div className="ink-sm text-lg font-extrabold uppercase tracking-widest text-white sm:text-2xl short:text-base!">{TOAST[toast.kind].en}</div>
              </div>
            </div>
          )}

          {coach && (
            <div key={coach.id} className="absolute inset-x-0 top-[50%] flex justify-center">
              <div className="pop ink text-4xl font-extrabold text-gold sm:text-6xl short:text-4xl!">{coach.kind === 'up' ? '↑ ചാടിക്കോ!' : '↓ കുനിഞ്ഞോ!'}</div>
            </div>
          )}
          {/* notices: bottom of the screen, or top-centre when the phone is sideways so the runner stays visible */}
          <div className="absolute inset-x-0 bottom-4 flex flex-col-reverse items-center gap-2 px-3 short:bottom-auto short:top-2 short:flex-col">
            {hint && (
              <div className="comic pop bg-ink/85 px-4 py-2 text-center text-sm font-bold text-white sm:text-base short:py-1 short:text-xs!">
                <span className="text-gold">← →</span> ലെയിൻ മാറാൻ · <span className="text-gold">↑</span> ചാടാൻ · <span className="text-gold">↓</span> കുനിയാൻ
                <span className="block text-xs font-medium text-white/70 short:hidden">മൊബൈലിൽ സ്വൈപ്പ് ചെയ്യൂ · Swipe on mobile</span>
              </div>
            )}
            {hud.close && <div className="comic wobble bg-pooram px-4 py-1 text-base font-extrabold text-white sm:text-lg short:py-0.5 short:text-sm!">⚠ പാപ്പാൻ തൊട്ടു പിന്നിലുണ്ട്!</div>}
          </div>

          {paused && (
            <div className="pointer-events-auto absolute inset-0 grid place-items-center bg-ink/70 p-4 backdrop-blur-sm">
              <div className="comic pop w-full max-w-xs bg-cream p-6 text-center">
                <div className="text-4xl font-extrabold text-ink">നിർത്തി</div>
                <div className="mb-5 text-sm font-bold uppercase tracking-widest text-ink/60">Paused</div>
                <button onClick={() => togglePause(false)} className="btn mb-3 w-full bg-gold py-3 text-2xl text-ink">
                  ▶ തുടരാം
                </button>
                <button onClick={menu} className="btn w-full bg-white py-2 text-lg text-ink">
                  മെനു
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------ MENU ------------------------------ */}
      {(screen === 'menu' || screen === 'loading') && (
        <div className="absolute inset-0 overflow-hidden bg-ink">
          <img src={splash} alt="A Thrissur gedi with scissors and elephant tail hair runs from a furious pappan and his elephant at the Pooram" className="kenburns absolute inset-0 h-full w-full object-cover object-[36%_50%] sm:object-center" />
          <div className="absolute inset-0 bg-gradient-to-b from-ink/75 via-transparent to-ink/95" />
          <div className="halftone absolute inset-x-0 bottom-0 h-1/3 opacity-25" />

          <div className="absolute inset-0 flex flex-col items-center justify-between overflow-y-auto px-4 pb-5 pt-5 sm:pt-7 short:pb-3! short:pt-3!">
            <header className="text-center">
              <div className="comic inline-block -rotate-2 bg-pooram px-3 py-0.5 text-sm font-extrabold text-white sm:text-lg short:text-xs!">തൃശ്ശൂർ പൂരം സ്പെഷ്യൽ</div>
              <h1 className="logo mt-3 text-[17vw] font-extrabold sm:text-[min(11vw,120px)] short:mt-1.5! short:text-[58px]!">
                GEDI <br className="sm:hidden" />
                RUNNER
              </h1>
              <div className="ink mt-4 text-3xl font-extrabold text-white sm:mt-5 sm:text-5xl short:mt-2! short:text-2xl!">ഗഡി റണ്ണർ</div>
            </header>

            <div className="flex w-full max-w-3xl flex-col items-center gap-3">
              <p className="ink-sm max-w-xl text-center text-base font-bold leading-snug text-white sm:text-xl short:hidden">
                ആനവാല് വെട്ടാൻ പോയതാ… പാപ്പാൻ കണ്ടൂട്ടാ! <span className="text-gold">ഇനി ഓടിക്കോ ഗഡീ!</span>
              </p>
              <button onClick={play} disabled={screen === 'loading' || fail} className="btn floaty bg-gold px-10 py-2.5 text-ink disabled:opacity-60 sm:px-14 short:py-1!">
                <span className="block text-4xl leading-tight sm:text-5xl short:text-3xl!">{fail ? '3D കിട്ടുന്നില്ല' : screen === 'loading' ? 'ഒരുങ്ങുന്നു…' : '▶ ഓടിക്കോ!'}</span>
                <span className="block text-xs font-extrabold uppercase tracking-[0.3em] text-pooram">{fail ? 'WebGL is not available in this browser' : screen === 'loading' ? 'Loading' : 'Play'}</span>
              </button>

              <div className="flex flex-wrap items-stretch justify-center gap-2 short:hidden">
                <Chip icon={<DungIcon className="h-7 w-7" />} ml="ആനപ്പിണ്ടം" en="Coins" />
                {(Object.keys(POWER) as PowerKind[]).map((k) => (
                  <Chip key={k} icon={<PowerIcon kind={k} className="h-7 w-7" />} ml={POWER[k].ml} en={POWER[k].en} />
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-sm font-bold text-white/90">
                <span>
                  <TrophyIcon className="-mt-1 mr-1 inline h-4 w-4" />ബെസ്റ്റ്: <span className="tabular-nums text-gold">{best.toLocaleString('en-IN')}</span>
                </span>
                <span className="flex items-center gap-1">
                  <DungIcon className="h-5 w-5" /> <span className="tabular-nums text-gold">{bank.toLocaleString('en-IN')}</span>
                </span>
                <span className="text-white/70">← → ↑ ↓ / സ്വൈപ്പ് · ശബ്ദം കൂട്ടി കളിക്കൂ</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ GAME OVER ------------------------------ */}
      {screen === 'over' && result && (
        <div className="absolute inset-0 flex overflow-y-auto bg-ink/60 p-4 backdrop-blur-[2px] short:p-2">
          <div className="comic pop m-auto w-full max-w-md overflow-hidden bg-cream landscape:max-lg:flex landscape:max-lg:max-w-2xl">
            <div className="relative landscape:max-lg:w-1/2">
              <img src={caught} alt="The pappan holds the gedi by the collar while the elephant glares" className="h-44 w-full object-cover object-[50%_22%] sm:h-56 landscape:max-lg:h-full" />
              {result.record && <div className="comic wobble absolute right-2 top-2 bg-gold px-2 py-0.5 text-sm font-extrabold text-ink">★ പുതിയ റെക്കോർഡ്!</div>}
            </div>
            <div className="p-4 text-center sm:p-5 landscape:max-lg:flex landscape:max-lg:w-1/2 landscape:max-lg:flex-col landscape:max-lg:justify-center short:p-3!">
              <h2 className="text-3xl font-extrabold leading-tight text-pooram sm:text-4xl short:text-2xl!">പാപ്പാൻ പിടിച്ചൂട്ടാ!</h2>
              <p className="text-sm font-bold text-ink/70 short:hidden">“ഇനി ആനപ്പിണ്ടം വാരിക്കോ!” · Caught!</p>
              <div className="my-3 grid grid-cols-3 gap-2 short:my-2">
                <Stat label="സ്കോർ" value={result.score.toLocaleString('en-IN')} />
                <Stat label="പിണ്ടം" value={String(result.dung)} icon />
                <Stat label="ബെസ്റ്റ്" value={best.toLocaleString('en-IN')} />
              </div>
              {!revived && bank >= REVIVE_COST && (
                <button onClick={revive} title="Bribe the pappan with 50 dung and keep running" className="btn mb-2.5 w-full bg-[#7ddcf7] py-1.5 text-ink">
                  <span className="flex items-center justify-center gap-1.5 text-lg leading-tight sm:text-xl">
                    <DungIcon className="h-6 w-6" /> {REVIVE_COST} കൊടുത്ത് തടിയൂരാം!
                  </span>
                  <span className="block text-[10px] font-extrabold uppercase tracking-widest text-ink/60">Bribe the pappan · continue</span>
                </button>
              )}
              <button onClick={play} className="btn mb-2.5 w-full bg-gold py-2.5 text-2xl text-ink sm:text-3xl short:py-1! short:text-xl!">
                ▶ വീണ്ടും ഓട്!
              </button>
              <button onClick={menu} className="btn w-full bg-white py-1.5 text-base text-ink short:py-0.5!">
                മെനു
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ icon, ml, en }: { icon: React.ReactNode; ml: string; en: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-xl border-2 border-ink bg-cream/95 py-1 pl-1.5 pr-2.5 shadow-[2px_2px_0_#1d1326]">
      {icon}
      <div className="text-left leading-none">
        <div className="text-sm font-extrabold text-ink">{ml}</div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-pooram">{en}</div>
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: boolean }) {
  return (
    <div className="rounded-xl border-2 border-ink bg-white px-1 py-1.5">
      <div className="flex items-center justify-center gap-1 text-xs font-extrabold text-pooram">
        {icon && <DungIcon className="h-4 w-4" />}
        {label}
      </div>
      <div className="text-xl font-extrabold tabular-nums leading-tight text-ink sm:text-2xl">{value}</div>
    </div>
  );
}

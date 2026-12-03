import React, { useEffect, useRef } from 'react';
import lottie, { AnimationItem } from 'lottie-web';
import { Volume2 } from 'lucide-react';
import { OttPlatform } from '../constants/platforms';
import { APP_ICON_URL } from './OttRail';

interface OttSplashOverlayProps {
  platform: OttPlatform;
  isAppLaunch: boolean;
  durationMs?: number;
  onDone: () => void;
}

const SPLASH_AUDIO_MAP: Record<string, string> = {
  desiflix: '/audio/nexa_movix_intro.mp3',
  netflix: '/audio/netflix_intro.mp3',
  prime: '/audio/prime_intro.mp3',
  hotstar: '/audio/hotstar_intro.mp3',
  zee5: '/audio/zee5_intro.mp3',
  apple: '/audio/apple_intro.mp3',
  sonyliv: '/audio/sonyliv_intro.mp3',
  discovery: '/audio/discovery_intro.mp3',
  aha: '/audio/cinemovix_intro.wav',
  live_tv: '/audio/cinemovix_intro.wav',
};

let activeAudioEl: HTMLAudioElement | null = null;

function playSplashSound(platformId: string, isAppLaunch: boolean) {
  const src = isAppLaunch
    ? SPLASH_AUDIO_MAP.desiflix
    : SPLASH_AUDIO_MAP[platformId] ?? SPLASH_AUDIO_MAP.live_tv;

  try {
    if (activeAudioEl) {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    }
    const audio = new Audio(src);
    audio.volume = platformId === 'desiflix' ? 0.85 : 0.92;
    activeAudioEl = audio;
    audio.play().catch(() => {
      // Browser autoplay restriction on initial paint before first interaction.
    });
  } catch {
    // Ignore unsupported environments cleanly.
  }
}

const LottieSplashPlayer: React.FC<{ path: string; className?: string }> = ({
  path,
  className = 'w-60 h-60 sm:w-72 sm:h-72',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let anim: AnimationItem | null = null;
    try {
      anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: false,
        autoplay: true,
        path,
      });
    } catch {
      // Fallback handled if JSON fails.
    }
    return () => {
      anim?.destroy();
    };
  }, [path]);

  return <div ref={containerRef} className={className} />;
};

const NetflixRibbonSplash: React.FC = () => (
  <div className="relative flex flex-col items-center justify-center splash-netflix-zoom">
    {/* Warm Crimson Cinema Glow */}
    <div className="absolute w-72 h-72 rounded-full bg-[#E50914]/25 blur-3xl pointer-events-none" />

    {/* Authentic Netflix Layered SVG Ribbon Sweep */}
    <div className="relative w-56 h-56 sm:w-72 sm:h-72">
      <img
        src="/ott/netflix/band3_flutter.svg"
        alt=""
        className="absolute inset-0 w-full h-full object-contain splash-nf-band3"
      />
      <img
        src="/ott/netflix/band1_flutter.svg"
        alt=""
        className="absolute inset-0 w-full h-full object-contain splash-nf-band1"
      />
      <img
        src="/ott/netflix/band2_flutter.svg"
        alt=""
        className="absolute inset-0 w-full h-full object-contain splash-nf-band2"
      />
      <img
        src="/ott/netflix/band4_flutter.svg"
        alt=""
        className="absolute inset-0 w-full h-full object-contain splash-nf-band4"
      />
      <img
        src="/ott/netflix/band1-gradient_flutter.svg"
        alt=""
        className="absolute inset-0 w-full h-full object-contain splash-nf-gradient"
      />
    </div>
  </div>
);

export const OttSplashOverlay: React.FC<OttSplashOverlayProps> = ({
  platform,
  isAppLaunch,
  durationMs,
  onDone,
}) => {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const effectiveDuration =
    durationMs ??
    (platform.id === 'netflix' || platform.id === 'apple' || platform.id === 'prime'
      ? 2800
      : 2550);

  useEffect(() => {
    playSplashSound(platform.id, isAppLaunch);
    const timer = window.setTimeout(() => onDoneRef.current(), effectiveDuration);
    return () => window.clearTimeout(timer);
  }, [effectiveDuration, isAppLaunch, platform.id]);

  const getRadialBg = () => {
    if (isAppLaunch || platform.id === 'desiflix' || platform.id === 'netflix' || platform.id === 'apple') {
      return 'radial-gradient(circle at center, rgba(25,10,45,0.35) 0%, #000000 72%)';
    }
    switch (platform.id) {
      case 'prime':
        return 'radial-gradient(circle at center, rgba(0,168,225,0.22) 0%, #00050A 72%)';
      case 'hotstar':
        return 'radial-gradient(circle at center, rgba(0,99,229,0.44) 0%, rgba(145,25,180,0.24) 38%, #040914 74%, #000000 100%)';
      case 'zee5':
        return 'radial-gradient(circle at center, rgba(122,58,208,0.45) 0%, #100820 68%, #000000 100%)';
      case 'sonyliv':
        return 'radial-gradient(circle at center, rgba(155,81,224,0.4) 0%, #0C0620 68%, #000000 100%)';
      case 'discovery':
        return 'radial-gradient(circle at center, rgba(10,58,106,0.5) 0%, #040A14 68%, #000000 100%)';
      case 'aha':
        return 'radial-gradient(circle at center, rgba(224,96,32,0.42) 0%, #180A04 68%, #000000 100%)';
      default:
        return 'radial-gradient(circle at center, rgba(55,224,192,0.28) 0%, #071217 70%, #000000 100%)';
    }
  };

  const renderSplashCenterpiece = () => {
    if (isAppLaunch || platform.id === 'desiflix') {
      return (
        <div className="relative flex flex-col items-center justify-center splash-zoom-reveal">
          <div className="absolute w-72 h-72 rounded-full bg-gradient-to-tr from-[#E50914]/25 via-[#8B5CF6]/30 to-[#37E0C0]/25 blur-3xl pointer-events-none" />
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-[28px] overflow-hidden border border-white/15 shadow-2xl shadow-[#8B5CF6]/35 bg-[#07060F]">
            <img
              src={APP_ICON_URL}
              alt="App Icon"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="mt-6 w-40 h-[3px] rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-[#C46BFF] via-[#7B3DFF] to-[#37E0C0] splash-bar-fill" />
          </div>
        </div>
      );
    }

    switch (platform.id) {
      case 'netflix':
        return <NetflixRibbonSplash />;

      case 'prime':
        return (
          <div className="relative flex flex-col items-center justify-center">
            <div className="absolute w-72 h-72 rounded-full bg-[#00A8E1]/20 blur-3xl pointer-events-none" />
            <LottieSplashPlayer
              path="/ott/lottie/prime_intro.json"
              className="w-64 h-64 sm:w-80 sm:h-80"
            />
          </div>
        );

      case 'apple':
        return (
          <div className="relative flex flex-col items-center justify-center">
            <LottieSplashPlayer
              path="/ott/lottie/apple_intro.json"
              className="w-60 h-60 sm:w-72 sm:h-72"
            />
          </div>
        );

      case 'hotstar':
        return (
          <div className="relative flex flex-col items-center justify-center splash-zoom-reveal">
            <div className="absolute w-80 h-80 rounded-full bg-gradient-to-tr from-[#0063E5]/40 via-[#4C32D8]/30 to-[#E11D48]/35 blur-3xl pointer-events-none" />
            <div className="relative w-64 sm:w-80 rounded-2xl overflow-hidden shadow-2xl shadow-[#1F80E0]/45 border border-white/15 bg-gradient-to-br from-[#02122E] to-[#1A0836] p-3">
              <img
                src="/ott/logos/hotstar.png"
                alt="JioHotstar"
                className="w-full h-auto object-contain rounded-xl"
              />
            </div>
            <div className="mt-6 w-40 h-[3px] rounded-full bg-white/10 overflow-hidden">
              <div className="h-full w-full bg-gradient-to-r from-[#0063E5] via-[#6D28D9] to-[#EC4899] splash-bar-fill" />
            </div>
          </div>
        );

      case 'zee5':
        return (
          <div className="relative flex flex-col items-center justify-center splash-zoom-reveal">
            <div className="absolute w-72 h-72 rounded-full bg-[#A26BFF]/25 blur-3xl pointer-events-none" />
            <div className="relative w-32 h-32 flex items-center justify-center">
              <svg viewBox="0 0 120 120" className="absolute inset-0 w-full h-full splash-spin-arc">
                <defs>
                  <linearGradient id="z5-splash-ring" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#EC4899" />
                    <stop offset="50%" stopColor="#A26BFF" />
                    <stop offset="100%" stopColor="#38BDF8" />
                  </linearGradient>
                </defs>
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="url(#z5-splash-ring)"
                  strokeWidth="5"
                  strokeDasharray="230 65"
                  strokeLinecap="round"
                />
              </svg>
              <img
                src="/ott/logos/zee5.svg"
                alt="ZEE5"
                className="w-20 h-20 object-contain"
              />
            </div>
            <span className="mt-4 font-display font-black text-xl tracking-[0.26em] text-white/90">
              ZEE5
            </span>
          </div>
        );

      case 'sonyliv':
        return (
          <div className="relative flex flex-col items-center justify-center splash-zoom-reveal">
            <div className="absolute w-72 h-72 rounded-full bg-gradient-to-tr from-[#FF7A00]/30 via-[#E11D48]/25 to-[#9B51E0]/35 blur-3xl pointer-events-none" />
            <div className="w-36 h-36 rounded-3xl overflow-hidden bg-[#1A0B28] border border-[#AB62FF]/45 p-3 shadow-2xl shadow-[#9B51E0]/45">
              <img
                src="/ott/logos/sonyliv.png"
                alt="SonyLIV"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        );

      case 'discovery':
        return (
          <div className="relative flex flex-col items-center justify-center splash-zoom-reveal">
            <div className="absolute w-80 h-80 rounded-full bg-[#2175D9]/30 blur-3xl pointer-events-none" />
            <img
              src="/ott/logos/discovery.svg"
              alt="discovery+"
              className="w-60 sm:w-72 h-auto object-contain brightness-0 invert drop-shadow-[0_0_24px_rgba(56,189,248,0.45)]"
            />
          </div>
        );

      case 'aha':
        return (
          <div className="relative flex flex-col items-center justify-center splash-zoom-reveal">
            <div className="absolute w-72 h-72 rounded-full bg-[#FF6A1A]/35 blur-3xl pointer-events-none" />
            <div className="px-8 py-5 rounded-2xl bg-gradient-to-r from-[#FF6A1A] to-[#FF8A35] shadow-2xl shadow-[#FF6A1A]/45">
              <img
                src="/ott/logos/aha.svg"
                alt="aha"
                className="w-36 sm:w-44 h-auto object-contain brightness-0 invert"
              />
            </div>
            <span className="mt-4 font-display font-extrabold text-xs tracking-[0.28em] text-white/75 uppercase">
              100% Telugu & Tamil
            </span>
          </div>
        );

      default:
        return (
          <div className="relative flex flex-col items-center justify-center splash-zoom-reveal">
            <div className="absolute w-72 h-72 rounded-full bg-[#37E0C0]/25 blur-3xl pointer-events-none" />
            <span className="px-4 py-1.5 rounded-full bg-red-600 text-white text-xs font-black tracking-[0.25em] uppercase mb-3">
              LIVE TV
            </span>
            <h2 className="font-display font-black text-3xl sm:text-4xl text-white tracking-tight">
              India Live Channels
            </h2>
          </div>
        );
    }
  };

  return (
    <div
      onClick={() => {
        playSplashSound(platform.id, isAppLaunch);
        onDone();
      }}
      style={{
        backgroundColor: '#000000',
        backgroundImage: getRadialBg(),
      }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center cursor-pointer px-6"
    >
      {renderSplashCenterpiece()}
      <div className="mt-9 flex items-center gap-2 text-[11px] font-semibold text-white/40 tracking-wider uppercase">
        <Volume2 size={13} className="text-white/50" />
        <span>Tap anywhere to enter</span>
      </div>
    </div>
  );
};

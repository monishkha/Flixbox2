import React from 'react';
import { OTT_PLATFORMS, OttPlatform } from '../constants/platforms';

export const APP_ICON_URL = '/src/assets/images/video_stream_icon_1796325379802.jpg';

interface OttBrandMarkProps {
  platform: OttPlatform;
  size?: number;
  compact?: boolean;
  iconOnly?: boolean;
}

export const OttBrandMark: React.FC<OttBrandMarkProps> = ({
  platform,
  size = 34,
  compact = false,
  iconOnly = false,
}) => {
  const boxStyle = { width: size, height: size };

  const renderIcon = () => {
    switch (platform.id) {
      case 'desiflix':
        return (
          <div
            style={boxStyle}
            className="rounded-xl overflow-hidden border border-white/15 bg-[#07060F] shadow-md shadow-[#8B5CF6]/25 shrink-0"
          >
            <img
              src={APP_ICON_URL}
              alt="NexaMovix"
              className="w-full h-full object-cover"
            />
          </div>
        );

      case 'netflix':
        return (
          <div
            style={boxStyle}
            className="rounded-xl bg-[#000000] border border-white/12 flex items-center justify-center p-1.5 shrink-0"
          >
            <img
              src="/ott/logos/netflix.svg"
              alt="Netflix"
              className="w-full h-full object-contain"
            />
          </div>
        );

      case 'prime':
        return (
          <div
            style={boxStyle}
            className="rounded-xl bg-[#00050D] border border-[#00A8E1]/35 flex items-center justify-center p-1 shrink-0"
          >
            <img
              src="/ott/logos/prime.svg"
              alt="Prime Video"
              className="w-full h-full object-contain invert brightness-200"
            />
          </div>
        );

      case 'hotstar':
        return compact || iconOnly ? (
          <div
            style={boxStyle}
            className="rounded-xl overflow-hidden bg-gradient-to-br from-[#0063E5] via-[#4C32D8] to-[#B0189B] border border-[#38BDF8]/40 flex items-center justify-center p-1.5 shadow-md shadow-[#1F80E0]/30 shrink-0"
          >
            <svg viewBox="0 0 40 40" className="w-full h-full" aria-label="JioHotstar">
              <path
                d="M20 3.5L23.4 13.8L33.5 9.8L26.5 18.2L36.5 22L26.2 24.8L31.4 34.4L21.8 28.4L20 37.5L18.2 28.4L8.6 34.4L13.8 24.8L3.5 22L13.5 18.2L6.5 9.8L16.6 13.8L20 3.5Z"
                fill="#FFFFFF"
              />
            </svg>
          </div>
        ) : (
          <div
            style={{ height: size }}
            className="rounded-xl overflow-hidden bg-[#060E24] border border-[#1F80E0]/40 px-2 flex items-center justify-center shrink-0"
          >
            <img
              src="/ott/logos/hotstar.png"
              alt="JioHotstar"
              className="h-[84%] w-auto object-contain"
            />
          </div>
        );

      case 'zee5':
        return (
          <div
            style={boxStyle}
            className="rounded-xl bg-[#0B0414] border border-[#A26BFF]/40 flex items-center justify-center p-1.5 shrink-0"
          >
            <img
              src="/ott/logos/zee5.svg"
              alt="ZEE5"
              className="w-full h-full object-contain"
            />
          </div>
        );

      case 'apple':
        return (
          <div
            style={boxStyle}
            className="rounded-xl bg-[#161618] border border-white/18 flex items-center justify-center p-1.5 shrink-0"
          >
            <img
              src="/ott/logos/apple.svg"
              alt="Apple TV+"
              className="w-full h-full object-contain invert brightness-200"
            />
          </div>
        );

      case 'sonyliv':
        return (
          <div
            style={boxStyle}
            className="rounded-xl overflow-hidden bg-[#120820] border border-[#9B51E0]/40 flex items-center justify-center p-0.5 shrink-0"
          >
            <img
              src="/ott/logos/sonyliv.png"
              alt="SonyLIV"
              className="w-full h-full object-contain"
            />
          </div>
        );

      case 'discovery':
        return compact ? (
          <div
            style={boxStyle}
            className="rounded-xl bg-gradient-to-br from-[#0878C9] to-[#182D65] border border-[#38BDF8]/35 flex items-center justify-center shrink-0 shadow-inner"
          >
            <span
              style={{ fontSize: Math.max(11, Math.round(size * 0.4)) }}
              className="font-display font-black text-white tracking-tight leading-none"
            >
              D<span className="text-[#38BDF8]">+</span>
            </span>
          </div>
        ) : (
          <div
            style={{ height: size }}
            className="rounded-xl bg-[#071422] border border-[#2175D9]/35 px-2.5 flex items-center justify-center shrink-0"
          >
            <img
              src="/ott/logos/discovery.svg"
              alt="discovery+"
              className="h-[68%] w-auto object-contain brightness-0 invert"
            />
          </div>
        );

      case 'aha':
        return (
          <div
            style={boxStyle}
            className="rounded-xl bg-gradient-to-br from-[#FF6A1A] to-[#FF4500] border border-[#FF8A35]/40 flex items-center justify-center p-1.5 shadow-md shadow-[#FF5A1F]/25 shrink-0"
          >
            <img
              src="/ott/logos/aha.svg"
              alt="aha"
              className="w-full h-full object-contain brightness-0 invert"
            />
          </div>
        );

      default:
        return (
          <div
            style={boxStyle}
            className="rounded-xl bg-[#0C1520] border border-[#37E0C0]/40 flex items-center justify-center shrink-0"
          >
            <svg viewBox="0 0 40 40" className="w-[74%] h-[74%]" aria-hidden="true">
              <path
                d="M11 12.5C7 16.5 7 23.5 11 27.5M29 12.5C33 16.5 33 23.5 29 27.5"
                fill="none"
                stroke="#37E0C0"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M14.5 15.8C12 18.2 12 21.8 14.5 24.2M25.5 15.8C28 18.2 28 21.8 25.5 24.2"
                fill="none"
                stroke="#37E0C0"
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.7"
              />
              <circle cx="20" cy="20" r="3.5" fill="#EF4444" />
            </svg>
          </div>
        );
    }
  };

  if (iconOnly || compact) {
    return renderIcon();
  }

  return (
    <div className="flex items-center gap-2.5 shrink-0">
      {renderIcon()}
      {platform.id !== 'desiflix' &&
        platform.id !== 'discovery' &&
        platform.id !== 'hotstar' && (
          <span className="font-display font-extrabold text-white text-base tracking-tight whitespace-nowrap">
            {platform.id === 'netflix' ? (
              <span className="text-[#E50914] tracking-[0.12em] uppercase">
                NETFLIX
              </span>
            ) : platform.id === 'prime' ? (
              <>
                prime <span className="text-[#00A8E1]">video</span>
              </>
            ) : platform.id === 'zee5' ? (
              <>
                ZEE<span className="text-[#A26BFF]">5</span>
              </>
            ) : platform.id === 'sonyliv' ? (
              <>
                Sony<span className="text-[#FF7A00]">LIV</span>
              </>
            ) : platform.id === 'aha' ? (
              <span className="text-[#FF5A1F] lowercase text-lg">aha</span>
            ) : (
              platform.name
            )}
          </span>
        )}
    </div>
  );
};

interface OttRailProps {
  selected: OttPlatform;
  onSelected: (p: OttPlatform) => void;
  vertical?: boolean;
}

export const OttRail: React.FC<OttRailProps> = ({
  selected,
  onSelected,
  vertical = false,
}) => {
  if (vertical) {
    return (
      <aside className="w-[74px] bg-[#08080D] border-r border-white/10 flex flex-col items-center py-3 gap-2 overflow-y-auto no-scrollbar shrink-0">
        {OTT_PLATFORMS.map((p) => {
          const active = p.id === selected.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelected(p)}
              title={p.name}
              style={{
                borderColor: active ? p.color : 'rgba(255,255,255,0.1)',
                backgroundColor: active ? `${p.color}22` : '#11131B',
                boxShadow: active ? `0 0 14px ${p.color}38` : undefined,
              }}
              className="w-14 py-2 rounded-xl border flex flex-col items-center gap-1 transition-all hover:bg-white/5 cursor-pointer shrink-0"
            >
              <OttBrandMark platform={p} size={34} compact />
              <span
                style={{ color: active ? '#FFFFFF' : '#9CA3AF' }}
                className="text-[10px] font-bold truncate max-w-[54px]"
              >
                {p.shortName}
              </span>
            </button>
          );
        })}
      </aside>
    );
  }

  return (
    <nav className="bg-[#08080D] border-b border-white/10 px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
      {OTT_PLATFORMS.map((p) => {
        const active = p.id === selected.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelected(p)}
            style={{
              borderColor: active ? p.color : 'rgba(255,255,255,0.1)',
              backgroundColor: active ? `${p.color}24` : '#11131B',
              boxShadow: active ? `0 0 14px ${p.color}30` : undefined,
            }}
            className="px-2.5 py-1.5 rounded-xl border flex items-center gap-2 shrink-0 cursor-pointer transition-all"
          >
            <OttBrandMark platform={p} size={26} compact />
            <span className="text-xs font-bold text-white whitespace-nowrap">
              {p.shortName}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

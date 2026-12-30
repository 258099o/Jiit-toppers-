'use client';

import { useEffect, useState } from 'react';

/**
 * First-visit brand reveal: crafted stone castle archway whose bronze-and-gold
 * gate doors swing smoothly open once per visit (~620ms), stamped with the JT crest.
 */
export function IntroScreen() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const skip = () => setGone(true);
    window.addEventListener('keydown', skip, { once: true });
    const done = window.setTimeout(skip, 720);
    return () => {
      window.removeEventListener('keydown', skip);
      window.clearTimeout(done);
    };
  }, []);

  if (gone) return null;

  return (
    <div className="intro-screen" aria-hidden="true" onClick={() => setGone(true)}>
      <div className="intro-aura" />
      <div className="intro-inner">
        <svg className="intro-gate" viewBox="0 0 220 185" fill="none">
          <defs>
            <radialGradient id="introBeacon" cx="50%" cy="62%" r="55%">
              <stop offset="0%" stopColor="#fff8d6" stopOpacity="0.98" />
              <stop offset="55%" stopColor="#f7d76a" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#f7d76a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="introStone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e9dec4" />
              <stop offset="100%" stopColor="#cbb892" />
            </linearGradient>
            <linearGradient id="introStoneDark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#354874" />
              <stop offset="100%" stopColor="#1b2b4e" />
            </linearGradient>
            <linearGradient id="introDoor" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#5c361d" />
              <stop offset="100%" stopColor="#381f0f" />
            </linearGradient>
            <linearGradient id="introGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f7d76a" />
              <stop offset="100%" stopColor="#c99512" />
            </linearGradient>
          </defs>

          {/* Outer castle battlements & twin watchtowers */}
          <path
            d="M28 170 V60 H42 V44 H58 V60 H74 V44 H90 V52 H130 V44 H146 V60 H162 V44 H178 V60 H192 V170 Z"
            className="intro-arch-stone"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Glowing warm gateway interior revealed as doors part */}
          <path d="M58 170 V106 C58 74 82 54 110 54 C138 54 162 74 162 106 V170 Z" fill="url(#introBeacon)" className="intro-light" />

          {/* Left & Right castle gate doors with gold trim & iron rivets */}
          <g className="intro-door intro-door-l">
            <path d="M60 170 V106 C60 76 83 56 109 56 V170 Z" fill="url(#introDoor)" stroke="#c99512" strokeWidth="1.8" />
            <line x1="64" y1="114" x2="105" y2="114" stroke="#d4a74a" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="64" y1="145" x2="105" y2="145" stroke="#d4a74a" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="98" cy="129" r="3" fill="#f7d76a" />
          </g>
          <g className="intro-door intro-door-r">
            <path d="M111 170 V56 C137 56 160 76 160 106 V170 Z" fill="url(#introDoor)" stroke="#c99512" strokeWidth="1.8" />
            <line x1="115" y1="114" x2="156" y2="114" stroke="#d4a74a" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="115" y1="145" x2="156" y2="145" stroke="#d4a74a" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="122" cy="129" r="3" fill="#f7d76a" />
          </g>

          {/* Archway stonework ring */}
          <path d="M58 170 V106 C58 74 82 54 110 54 C138 54 162 74 162 106 V170" className="intro-arch-trim" strokeWidth="3.5" fill="none" />

          {/* Keystone JT Shield Crest centered above the castle arch */}
          <g transform="translate(91, 16) scale(0.38)">
            <path d="M4 3 H96 V50 C96 78 74 96 50 109 C26 96 4 78 4 50 Z" fill="url(#introGold)" />
            <path d="M12 11 H88 V50 C88 72 71 87 50 98 C29 87 12 72 12 50 Z" fill="#8c1d2e" />
            <path d="M24 32 H46 V60 C46 69 40 72 34 72 C28 72 23 68 22 62 L30 60 C31 63 32 64 34 64 C36 64 37 63 37 60 V40 H24 Z" fill="#f7d76a" />
            <path d="M52 32 H78 V40 H69.5 V72 H60.5 V40 H52 Z" fill="#f7d76a" />
          </g>

          {/* Base ground sill */}
          <line x1="16" y1="170" x2="204" y2="170" stroke="#c99512" strokeWidth="2.5" strokeLinecap="round" />
        </svg>

        <p className="intro-title">JIIT Toppers</p>
        <p className="intro-sub">Attendance · Timetable · Rooms · Campus Cuisine</p>
        <span className="intro-bar"><span /></span>
      </div>
    </div>
  );
}

import type { ResolvedStoryArchetype } from "./types";

export type StoryArtKey =
  | "breadwinner-life"
  | "breadwinner-shock"
  | "breadwinner-gap"
  | "breadwinner-shield"
  | "breadwinner-choice"
  | "medical-life"
  | "medical-shock"
  | "medical-gap"
  | "medical-shield"
  | "medical-choice"
  | "ci-life"
  | "ci-shock"
  | "ci-gap"
  | "ci-shield"
  | "ci-choice"
  | "legacy-life"
  | "legacy-shock"
  | "legacy-gap"
  | "legacy-shield"
  | "legacy-choice";

const PAPER_FRAME = `
  <defs>
    <filter id="sketch-ink" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" />
    </filter>
  </defs>
  <rect x="6" y="6" width="348" height="198" rx="14" fill="#FAF6EE" stroke="#D8CEBE" stroke-width="1.5" />
  <path d="M22 184 Q180 180 338 184" fill="none" stroke="#E5DCCB" stroke-width="1.5" stroke-dasharray="4 5" />
`;

function wrapSketch(inner: string, caption: string): string {
  return `<svg class="story-sketch-svg" viewBox="0 0 360 210" role="img" aria-label="${caption.replace(/"/g, "&quot;")}" xmlns="http://www.w3.org/2000/svg">
    ${PAPER_FRAME}
    <g filter="url(#sketch-ink)" stroke-linecap="round" stroke-linejoin="round">
      ${inner}
    </g>
  </svg>`;
}

const SCENES: Record<StoryArtKey, { caption: string; svg: string }> = {
  "breadwinner-life": {
    caption: "A warm Malaysian home supported by steady monthly income",
    svg: `
      <ellipse cx="180" cy="158" rx="115" ry="18" fill="#E6F2F0" />
      <path d="M110 156 L110 92 L180 48 L250 92 L250 156 Z" fill="#FFFDF8" stroke="#1E293B" stroke-width="2.5" />
      <path d="M100 96 L180 44 L260 96" fill="none" stroke="#0F6E6E" stroke-width="3.2" />
      <rect x="164" y="114" width="32" height="42" rx="4" fill="#FDE6C4" stroke="#1E293B" stroke-width="2" />
      <circle cx="190" cy="136" r="2.2" fill="#1E293B" />
      <rect x="125" y="106" width="24" height="22" rx="3" fill="#D5ECEA" stroke="#1E293B" stroke-width="1.8" />
      <rect x="211" y="106" width="24" height="22" rx="3" fill="#D5ECEA" stroke="#1E293B" stroke-width="1.8" />
      <circle cx="290" cy="54" r="16" fill="#F6C26B" opacity="0.7" />
      <path d="M72 156 L72 126 M60 132 Q72 114 84 132" fill="none" stroke="#0F6E6E" stroke-width="2.2" />
    `,
  },
  "breadwinner-shock": {
    caption: "Sudden storm cloud over the family roof",
    svg: `
      <ellipse cx="180" cy="160" rx="112" ry="16" fill="#F5E5DF" />
      <path d="M126 158 L126 108 L180 74 L234 108 L234 158 Z" fill="#FFFDF8" stroke="#1E293B" stroke-width="2.2" />
      <path d="M98 62 Q104 42 126 44 Q138 28 164 36 Q188 26 206 44 Q228 42 232 62 Q232 76 212 76 L114 76 Q96 76 98 62 Z" fill="#CBD5E1" stroke="#334155" stroke-width="2.2" />
      <path d="M168 78 L156 102 L172 102 L160 128" fill="none" stroke="#C85A4A" stroke-width="3.2" />
      <path d="M124 84 L118 98 M204 84 L198 98 M222 86 L216 100" stroke="#64748B" stroke-width="2" />
    `,
  },
  "breadwinner-gap": {
    caption: "Frozen estate padlock vs open monthly bills",
    svg: `
      <rect x="44" y="42" width="122" height="122" rx="10" fill="#FCEAE6" stroke="#C85A4A" stroke-width="2" stroke-dasharray="5 4" />
      <path d="M92 94 L92 80 Q105 64 118 80 L118 94" fill="none" stroke="#991B1B" stroke-width="2.8" />
      <rect x="82" y="94" width="46" height="36" rx="6" fill="#FFFDF8" stroke="#991B1B" stroke-width="2.4" />
      <circle cx="105" cy="110" r="3.5" fill="#991B1B" />
      <path d="M105 114 L105 121" stroke="#991B1B" stroke-width="2.4" />
      <text x="105" y="150" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="700" fill="#991B1B">FROZEN / DELAY</text>
      <rect x="194" y="42" width="122" height="122" rx="10" fill="#E3F2F0" stroke="#0F6E6E" stroke-width="2.4" />
      <path d="M255 62 L286 74 L286 106 Q286 130 255 142 Q224 130 224 106 L224 74 Z" fill="#FFFDF8" stroke="#0F6E6E" stroke-width="2.6" />
      <path d="M242 102 L252 112 L270 90" fill="none" stroke="#0F6E6E" stroke-width="3.2" />
      <text x="255" y="154" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="700" fill="#0F6E6E">DIRECT LIFELINE</text>
    `,
  },
  "breadwinner-shield": {
    caption: "A protective umbrella shielding the family home",
    svg: `
      <ellipse cx="180" cy="164" rx="115" ry="14" fill="#E3F2F0" />
      <path d="M74 102 Q180 28 286 102 Z" fill="#0F6E6E" opacity="0.16" stroke="#0F6E6E" stroke-width="3" />
      <path d="M180 58 L180 160 Q180 170 170 170" fill="none" stroke="#0F6E6E" stroke-width="2.8" />
      <path d="M138 158 L138 122 L180 96 L222 122 L222 158 Z" fill="#FFFDF8" stroke="#1E293B" stroke-width="2.2" />
      <path d="M168 134 L177 143 L194 124" fill="none" stroke="#D98A2B" stroke-width="3" />
    `,
  },
  "breadwinner-choice": {
    caption: "Clear signpost choosing family peace of mind",
    svg: `
      <ellipse cx="180" cy="166" rx="95" ry="12" fill="#FDEFD8" />
      <path d="M180 164 L180 54" stroke="#1E293B" stroke-width="3.2" />
      <path d="M180 68 L266 68 L280 82 L266 96 L180 96 Z" fill="#E3F2F0" stroke="#0F6E6E" stroke-width="2.4" />
      <path d="M180 106 L104 106 L90 120 L104 134 L180 134 Z" fill="#FFFDF8" stroke="#94A3B8" stroke-width="2" />
      <path d="M204 82 L212 90 L228 74" fill="none" stroke="#0F6E6E" stroke-width="2.8" />
    `,
  },
  "medical-life": {
    caption: "Healthy active life with savings growing calmly",
    svg: `
      <ellipse cx="180" cy="160" rx="108" ry="15" fill="#E3F2F0" />
      <path d="M84 146 Q134 136 184 114 Q234 94 276 68" fill="none" stroke="#0F6E6E" stroke-width="3" />
      <circle cx="276" cy="68" r="7" fill="#D98A2B" stroke="#1E293B" stroke-width="2" />
      <path d="M108 82 C108 68 128 66 132 78 C136 66 156 68 156 82 C156 98 132 114 132 114 C132 114 108 98 108 82 Z" fill="#FDE6C4" stroke="#1E293B" stroke-width="2.2" />
    `,
  },
  "medical-shock": {
    caption: "Sudden private hospital admission and rising bill curve",
    svg: `
      <rect x="86" y="64" width="94" height="96" rx="8" fill="#FFFDF8" stroke="#1E293B" stroke-width="2.4" />
      <path d="M133 82 L133 112 M118 97 L148 97" stroke="#C85A4A" stroke-width="5" />
      <path d="M204 152 Q238 140 264 104 Q282 78 302 44" fill="none" stroke="#C85A4A" stroke-width="3.2" />
      <path d="M292 48 L302 44 L304 56" fill="none" stroke="#C85A4A" stroke-width="2.8" />
      <text x="252" y="166" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="700" fill="#991B1B">12-15% / YR</text>
    `,
  },
  "medical-gap": {
    caption: "Personal savings jar draining vs medical shield",
    svg: `
      <rect x="52" y="48" width="110" height="116" rx="10" fill="#FCEAE6" stroke="#C85A4A" stroke-width="2" stroke-dasharray="5 4" />
      <rect x="84" y="76" width="46" height="58" rx="8" fill="#FFFDF8" stroke="#991B1B" stroke-width="2.2" />
      <path d="M84 114 L130 114" stroke="#C85A4A" stroke-width="2.2" />
      <path d="M107 136 L107 150" stroke="#C85A4A" stroke-width="2.4" stroke-dasharray="3 3" />
      <rect x="198" y="48" width="110" height="116" rx="10" fill="#E3F2F0" stroke="#0F6E6E" stroke-width="2.4" />
      <path d="M253 66 L284 78 L284 108 Q284 132 253 144 Q222 132 222 108 L222 78 Z" fill="#FFFDF8" stroke="#0F6E6E" stroke-width="2.6" />
      <path d="M253 86 L253 118 M237 102 L269 102" stroke="#0F6E6E" stroke-width="4" />
    `,
  },
  "medical-shield": {
    caption: "Dedicated medical card paying the hospital directly",
    svg: `
      <rect x="76" y="64" width="208" height="92" rx="14" fill="#0F6E6E" opacity="0.12" stroke="#0F6E6E" stroke-width="2.6" />
      <rect x="96" y="84" width="44" height="30" rx="6" fill="#F6C26B" stroke="#1E293B" stroke-width="2" />
      <path d="M158 94 L256 94 M158 110 L232 110 M158 128 L206 128" stroke="#1E293B" stroke-width="2.6" />
      <circle cx="256" cy="132" r="14" fill="#FFFDF8" stroke="#0F6E6E" stroke-width="2.4" />
      <path d="M249 132 L254 137 L264 126" fill="none" stroke="#0F6E6E" stroke-width="2.8" />
    `,
  },
  "medical-choice": {
    caption: "Calm decision protecting savings before health changes",
    svg: `
      <circle cx="180" cy="104" r="56" fill="#E3F2F0" stroke="#0F6E6E" stroke-width="2.6" />
      <path d="M158 106 L174 122 L206 86" fill="none" stroke="#0F6E6E" stroke-width="4" />
      <path d="M84 166 L276 166" stroke="#D98A2B" stroke-width="2.6" />
    `,
  },
  "ci-life": {
    caption: "Steady monthly paycheck keeping household bills balanced",
    svg: `
      <ellipse cx="180" cy="160" rx="110" ry="15" fill="#E3F2F0" />
      <rect x="76" y="72" width="84" height="62" rx="8" fill="#FFFDF8" stroke="#1E293B" stroke-width="2.2" />
      <text x="118" y="108" text-anchor="middle" font-size="14" font-family="sans-serif" font-weight="700" fill="#0F6E6E">INCOME</text>
      <path d="M168 103 L204 103 M194 94 L204 103 L194 112" fill="none" stroke="#0F6E6E" stroke-width="2.8" />
      <rect x="212" y="64" width="76" height="82" rx="8" fill="#FDEFD8" stroke="#D98A2B" stroke-width="2.2" />
      <path d="M226 86 L274 86 M226 104 L268 104 M226 122 L262 122" stroke="#1E293B" stroke-width="2.2" />
    `,
  },
  "ci-shock": {
    caption: "Medical card pays the hospital while income pauses for recovery",
    svg: `
      <rect x="58" y="64" width="96" height="78" rx="10" fill="#E3F2F0" stroke="#0F6E6E" stroke-width="2.2" />
      <text x="106" y="96" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="700" fill="#0F6E6E">HOSPITAL</text>
      <text x="106" y="116" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="700" fill="#0F6E6E">PAID</text>
      <rect x="206" y="64" width="96" height="78" rx="10" fill="#FCEAE6" stroke="#C85A4A" stroke-width="2.4" stroke-dasharray="5 4" />
      <text x="254" y="96" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="700" fill="#991B1B">PAYCHECK</text>
      <text x="254" y="116" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="700" fill="#991B1B">PAUSED</text>
      <path d="M162 103 L198 103" stroke="#64748B" stroke-width="2.2" stroke-dasharray="3 4" />
    `,
  },
  "ci-gap": {
    caption: "2 to 3 years of recovery bills with no income vs lump-sum cushion",
    svg: `
      <rect x="46" y="48" width="120" height="114" rx="10" fill="#FCEAE6" stroke="#C85A4A" stroke-width="2" stroke-dasharray="5 4" />
      <path d="M74 136 L74 96 M106 136 L106 82 M138 136 L138 68" stroke="#C85A4A" stroke-width="10" />
      <text x="106" y="154" text-anchor="middle" font-size="10" font-family="sans-serif" font-weight="700" fill="#991B1B">BILLS KEEP COMING</text>
      <rect x="194" y="48" width="120" height="114" rx="10" fill="#E3F2F0" stroke="#0F6E6E" stroke-width="2.4" />
      <circle cx="254" cy="98" r="30" fill="#FFFDF8" stroke="#0F6E6E" stroke-width="2.6" />
      <text x="254" y="102" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="700" fill="#0F6E6E">CASH</text>
      <text x="254" y="154" text-anchor="middle" font-size="10" font-family="sans-serif" font-weight="700" fill="#0F6E6E">RECOVERY RUNWAY</text>
    `,
  },
  "ci-shield": {
    caption: "Peaceful recovery with monthly commitments covered",
    svg: `
      <ellipse cx="180" cy="160" rx="112" ry="15" fill="#E3F2F0" />
      <path d="M104 128 Q180 62 256 128" fill="none" stroke="#0F6E6E" stroke-width="3.2" />
      <circle cx="180" cy="108" r="24" fill="#FDE6C4" stroke="#D98A2B" stroke-width="2.4" />
      <path d="M170 108 L177 115 L192 99" fill="none" stroke="#0F6E6E" stroke-width="3" />
    `,
  },
  "ci-choice": {
    caption: "Focusing 100% on healing instead of money",
    svg: `
      <path d="M88 144 Q180 68 272 144" fill="none" stroke="#0F6E6E" stroke-width="3" />
      <circle cx="180" cy="88" r="20" fill="#F6C26B" opacity="0.8" />
      <path d="M168 88 L176 96 L193 79" fill="none" stroke="#1E293B" stroke-width="2.8" />
    `,
  },
  "legacy-life": {
    caption: "Planting disciplined seeds for future milestones",
    svg: `
      <ellipse cx="180" cy="164" rx="112" ry="14" fill="#E3F2F0" />
      <path d="M180 162 L180 94" stroke="#0F6E6E" stroke-width="3.4" />
      <path d="M180 124 Q146 112 142 86 Q168 88 180 112" fill="#BFE3DE" stroke="#0F6E6E" stroke-width="2.2" />
      <path d="M180 114 Q214 102 218 76 Q192 78 180 102" fill="#FDE6C4" stroke="#D98A2B" stroke-width="2.2" />
      <circle cx="276" cy="58" r="15" fill="#F6C26B" opacity="0.7" />
    `,
  },
  "legacy-shock": {
    caption: "Time passing and inflation eroding unplanned cash",
    svg: `
      <circle cx="122" cy="104" r="36" fill="#FFFDF8" stroke="#1E293B" stroke-width="2.4" />
      <path d="M122 104 L122 82 M122 104 L140 112" stroke="#1E293B" stroke-width="2.6" />
      <path d="M186 76 Q226 92 288 142" fill="none" stroke="#C85A4A" stroke-width="3" stroke-dasharray="5 4" />
      <path d="M276 142 L288 142 L286 130" fill="none" stroke="#C85A4A" stroke-width="2.6" />
    `,
  },
  "legacy-gap": {
    caption: "Unstructured saving vs milestone-driven wealth plan",
    svg: `
      <rect x="46" y="48" width="120" height="114" rx="10" fill="#FCEAE6" stroke="#C85A4A" stroke-width="2" stroke-dasharray="5 4" />
      <path d="M64 128 L88 112 L112 132 L144 124" fill="none" stroke="#C85A4A" stroke-width="2.6" />
      <text x="106" y="152" text-anchor="middle" font-size="10" font-family="sans-serif" font-weight="700" fill="#991B1B">DRIFTING CASH</text>
      <rect x="194" y="48" width="120" height="114" rx="10" fill="#E3F2F0" stroke="#0F6E6E" stroke-width="2.4" />
      <path d="M212 134 Q246 118 294 74" fill="none" stroke="#0F6E6E" stroke-width="3" />
      <circle cx="294" cy="74" r="6" fill="#D98A2B" />
      <text x="254" y="152" text-anchor="middle" font-size="10" font-family="sans-serif" font-weight="700" fill="#0F6E6E">STRUCTURED PLAN</text>
    `,
  },
  "legacy-shield": {
    caption: "Stepping stones of illustrated milestones and protection",
    svg: `
      <rect x="74" y="128" width="44" height="32" rx="6" fill="#D5ECEA" stroke="#0F6E6E" stroke-width="2" />
      <rect x="134" y="104" width="44" height="56" rx="6" fill="#BFE3DE" stroke="#0F6E6E" stroke-width="2" />
      <rect x="194" y="78" width="44" height="82" rx="6" fill="#0F6E6E" opacity="0.28" stroke="#0F6E6E" stroke-width="2.2" />
      <rect x="254" y="54" width="44" height="106" rx="6" fill="#FDE6C4" stroke="#D98A2B" stroke-width="2.4" />
    `,
  },
  "legacy-choice": {
    caption: "Passing on clarity and legacy with zero burden",
    svg: `
      <ellipse cx="180" cy="164" rx="108" ry="14" fill="#FDEFD8" />
      <path d="M126 118 Q180 78 234 118" fill="none" stroke="#0F6E6E" stroke-width="3" />
      <circle cx="180" cy="96" r="22" fill="#E3F2F0" stroke="#0F6E6E" stroke-width="2.4" />
      <path d="M170 96 L177 103 L192 87" fill="none" stroke="#D98A2B" stroke-width="3" />
    `,
  },
};

export function renderStorySketch(key: StoryArtKey): string {
  const item = SCENES[key];
  return wrapSketch(item.svg, item.caption);
}

export function artKeyForAct(archetype: ResolvedStoryArchetype, actNumber: 1 | 2 | 3 | 4 | 5): StoryArtKey {
  const prefix = archetype === "ci_freeze" ? "ci" : archetype;
  const suffix = (["life", "shock", "gap", "shield", "choice"] as const)[actNumber - 1];
  return `${prefix}-${suffix}` as StoryArtKey;
}

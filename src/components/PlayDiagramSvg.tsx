import React from 'react';
import { Team } from '../types/team';
import { getTeamLogoUrl } from '../utils/teamLogos';

interface PlayDiagramSvgProps {
  playName: string;
  side: 'offense' | 'defense';
  personnelLabel?: string;
  team?: Pick<Team, 'id' | 'name' | 'abbreviation' | 'colors'>;
  compact?: boolean;
  className?: string;
}

type DiagramKind =
  | 'mesh'
  | 'zone_run'
  | 'power_run'
  | 'deep_post'
  | 'rpo_screen'
  | 'cover3'
  | 'cover4'
  | 'cover2'
  | 'blitz'
  | 'man';

function classifyPlay(playName: string, side: 'offense' | 'defense'): DiagramKind {
  const s = (playName || '').toLowerCase();
  if (side === 'defense') {
    if (s.includes('blitz') || s.includes('overload') || s.includes('fire') || s.includes('zero') || s.includes('0')) return 'blitz';
    if (s.includes('cover 4') || s.includes('quarters') || s.includes('palms')) return 'cover4';
    if (s.includes('cover 2') || s.includes('tampa') || s.includes('invert')) return 'cover2';
    if (s.includes('man') || s.includes('press') || s.includes('robber')) return 'man';
    return 'cover3';
  }
  if (s.includes('power') || s.includes('lead') || s.includes('duo') || s.includes('trap') || s.includes('counter') || s.includes('sneak')) return 'power_run';
  if (s.includes('zone') || s.includes('stretch') || s.includes('sweep') || s.includes('toss') || s.includes('option')) return 'zone_run';
  if (s.includes('post') || s.includes('pa ') || s.includes('vertical') || s.includes('bomb') || s.includes('flood') || s.includes('dagger') || s.includes('corner')) return 'deep_post';
  if (s.includes('rpo') || s.includes('screen') || s.includes('glance') || s.includes('bubble') || s.includes('swing')) return 'rpo_screen';
  return 'mesh';
}

/**
 * Architectural Chalk & Drafting X's and O's football play diagram rendered in cobalt-blue and crimson ink.
 */
export const PlayDiagramSvg: React.FC<PlayDiagramSvgProps> = ({
  playName,
  side,
  personnelLabel,
  team,
  compact = false,
  className = '',
}) => {
  const kind = classifyPlay(playName, side);
  const red = '#C81E35';
  const blue = '#1D4ED8';
  const ink = '#14171A';
  const uid = React.useId().replace(/:/g, '');

  return (
    <div className={`relative bg-[#ECEFE9] border border-[#1C2127] rounded-[2px] overflow-hidden ${className}`}>
      {/* Subtle supersized team watermark inside the field canvas */}
      {team && (
        <img
          src={getTeamLogoUrl(team.id)}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 object-contain grayscale opacity-[0.10]"
        />
      )}

      <svg
        viewBox="0 0 320 150"
        className={`w-full block relative z-10 ${compact ? 'h-[115px]' : 'h-[145px]'}`}
        role="img"
        aria-label={`${playName} play diagram`}
      >
        <defs>
          <marker id={`arr-red-${uid}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={red} />
          </marker>
          <marker id={`arr-blue-${uid}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={blue} />
          </marker>
          <marker id={`arr-ink-${uid}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={ink} />
          </marker>
        </defs>

        {/* Field yard lines & hash ticks */}
        <line x1="0" y1="30" x2="320" y2="30" stroke="#CBD2C8" strokeWidth="0.9" />
        <line x1="0" y1="62" x2="320" y2="62" stroke="#CBD2C8" strokeWidth="0.9" />
        <line x1="0" y1="96" x2="320" y2="96" stroke="#9AA597" strokeWidth="1.2" strokeDasharray="4 3" />
        <line x1="0" y1="126" x2="320" y2="126" stroke="#CBD2C8" strokeWidth="0.9" />

        {/* Hash mark columns */}
        {[20, 40, 52, 74, 84, 110].map(y => (
          <g key={y} stroke="#B8C2B5" strokeWidth="1">
            <line x1="112" y1={y} x2="118" y2={y} />
            <line x1="202" y1={y} x2="208" y2={y} />
          </g>
        ))}

        {/* Yard numbers */}
        <text x="12" y="34" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#9AA597" fontWeight="600">20</text>
        <text x="294" y="34" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#9AA597" fontWeight="600">20</text>
        <text x="12" y="92" fontSize="8" fontFamily="IBM Plex Mono, monospace" fill="#737D87" fontWeight="700">LOS</text>

        {/* Standard 5-man Offensive Line (Center square + 4 O circles) */}
        <rect x="155" y="95" width="10" height="10" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
        {[128, 141, 179, 192].map(cx => (
          <circle key={cx} cx={cx} cy="100" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
        ))}
        {/* QB */}
        <circle cx="160" cy="122" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />

        {/* Defensive Front X's */}
        {side === 'offense' && (
          <g stroke={blue} strokeWidth="1.4" opacity="0.55">
            {[[132, 82], [154, 82], [174, 82], [192, 82], [142, 64], [178, 64], [52, 76], [268, 76], [122, 34], [202, 34]].map(([x, y], i) => (
              <g key={i}>
                <line x1={x - 3.5} y1={y - 3.5} x2={x + 3.5} y2={y + 3.5} />
                <line x1={x + 3.5} y1={y - 3.5} x2={x - 3.5} y2={y + 3.5} />
              </g>
            ))}
          </g>
        )}

        {/* === OFFENSIVE DIAGRAMS === */}
        {kind === 'mesh' && (
          <g fill="none">
            {/* Skill positions */}
            <circle cx="42" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="209" cy="103" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="246" cy="107" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="278" cy="101" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="143" cy="125" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            {/* X Shallow Drag right */}
            <path d="M 42 97 L 42 74 Q 42 68 52 68 L 222 68" stroke={red} strokeWidth="2.1" markerEnd={`url(#arr-red-${uid})`} />
            {/* Y Shallow Drag left */}
            <path d="M 209 98 L 209 78 Q 209 73 198 73 L 84 73" stroke={blue} strokeWidth="2" markerEnd={`url(#arr-blue-${uid})`} />
            {/* Z Corner / Deep Post */}
            <path d="M 278 96 L 278 48 L 244 20" stroke={red} strokeWidth="2.1" markerEnd={`url(#arr-red-${uid})`} />
            {/* Slot Spot / Sit */}
            <path d="M 246 102 L 246 58 L 222 52" stroke={blue} strokeWidth="1.8" markerEnd={`url(#arr-blue-${uid})`} />
            {/* RB Wheel / Rail */}
            <path d="M 138 125 Q 92 125 84 102 L 84 36" stroke={blue} strokeWidth="1.8" strokeDasharray="4 2" markerEnd={`url(#arr-blue-${uid})`} />
          </g>
        )}

        {kind === 'zone_run' && (
          <g fill="none">
            <circle cx="46" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="207" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="272" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="160" cy="137" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            {/* Zone reach blocks right */}
            {[128, 141, 160, 179, 192, 207].map(x => (
              <g key={x}>
                <path d={`M ${x} 94 L ${x + 12} 81`} stroke={ink} strokeWidth="1.6" />
                <line x1={x + 8} y1="78" x2={x + 16} y2="84" stroke={ink} strokeWidth="1.8" />
              </g>
            ))}
            {/* RB Outside Stretch + Cutback Read */}
            <path d="M 164 137 Q 214 134 238 106 L 254 58" stroke={red} strokeWidth="2.4" markerEnd={`url(#arr-red-${uid})`} />
            <path d="M 218 122 Q 204 102 192 64" stroke={red} strokeWidth="1.5" strokeDasharray="3 2" markerEnd={`url(#arr-red-${uid})`} />
            {/* WR Stalk blocks */}
            <path d="M 272 96 L 268 78" stroke={blue} strokeWidth="1.6" />
            <path d="M 46 96 L 52 74" stroke={blue} strokeWidth="1.6" />
          </g>
        )}

        {kind === 'power_run' && (
          <g fill="none">
            <circle cx="44" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="207" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="174" cy="116" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="160" cy="137" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="274" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            {/* Down blocks */}
            {[160, 179, 192].map(x => (
              <path key={x} d={`M ${x} 94 L ${x - 8} 82`} stroke={ink} strokeWidth="1.7" />
            ))}
            {/* Guard Pull around kickout */}
            <path d="M 141 105 Q 152 115 196 111 Q 212 106 212 72" stroke={blue} strokeWidth="2.1" markerEnd={`url(#arr-blue-${uid})`} />
            {/* H-Back kickout */}
            <path d="M 178 112 L 216 86" stroke={blue} strokeWidth="1.8" markerEnd={`url(#arr-blue-${uid})`} />
            {/* RB Downhill A/B-Gap Hit */}
            <path d="M 160 132 Q 178 122 198 92 L 204 52" stroke={red} strokeWidth="2.4" markerEnd={`url(#arr-red-${uid})`} />
          </g>
        )}

        {kind === 'deep_post' && (
          <g fill="none">
            <circle cx="42" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="209" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="276" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="160" cy="136" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            {/* PA Fake + Boot */}
            <path d="M 160 131 L 146 114" stroke={ink} strokeWidth="1.4" strokeDasharray="3 2" />
            <path d="M 164 124 Q 186 132 198 122" stroke={ink} strokeWidth="1.5" strokeDasharray="3 2" markerEnd={`url(#arr-ink-${uid})`} />
            {/* Deep Post from X */}
            <path d="M 42 96 L 42 52 L 144 18" stroke={red} strokeWidth="2.3" markerEnd={`url(#arr-red-${uid})`} />
            {/* Deep Over from Z */}
            <path d="M 276 96 L 276 58 Q 250 48 166 44" stroke={red} strokeWidth="2" markerEnd={`url(#arr-red-${uid})`} />
            {/* TE Flat/Corner */}
            <path d="M 209 96 L 209 78 L 264 78" stroke={blue} strokeWidth="1.8" markerEnd={`url(#arr-blue-${uid})`} />
          </g>
        )}

        {kind === 'rpo_screen' && (
          <g fill="none">
            <circle cx="44" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="88" cy="106" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="208" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="274" cy="102" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            <circle cx="144" cy="124" r="5" fill="#FAFBF9" stroke={ink} strokeWidth="1.6" />
            {/* Inside Zone Read */}
            <path d="M 146 119 Q 166 114 176 76" stroke={ink} strokeWidth="1.7" strokeDasharray="3 2" markerEnd={`url(#arr-ink-${uid})`} />
            {/* Glance Slant */}
            <path d="M 274 96 L 274 68 L 224 44" stroke={red} strokeWidth="2.2" markerEnd={`url(#arr-red-${uid})`} />
            {/* Bubble Screen Left */}
            <path d="M 88 106 Q 68 114 52 94 L 36 52" stroke={blue} strokeWidth="2.1" markerEnd={`url(#arr-blue-${uid})`} />
            <path d="M 155 120 L 66 108" stroke={blue} strokeWidth="1.3" strokeDasharray="2 3" />
          </g>
        )}

        {/* === DEFENSIVE DIAGRAMS === */}
        {side === 'defense' && (
          <g fill="none">
            {/* Offense ghost WR/TE circles */}
            {[42, 208, 276].map(cx => (
              <circle key={cx} cx={cx} cy="102" r="4.5" fill="#FAFBF9" stroke="#8C968A" strokeWidth="1.3" />
            ))}

            {/* 4-Man Defensive Line */}
            {[132, 152, 172, 192].map(x => (
              <g key={x} stroke={ink} strokeWidth="1.7">
                <line x1={x - 3.5} y1="81" x2={x + 3.5} y2="88" />
                <line x1={x + 3.5} y1="81" x2={x - 3.5} y2="88" />
                <path d={`M ${x} 88 L ${x} 95`} stroke={ink} strokeWidth="1.4" />
              </g>
            ))}

            {kind === 'cover3' && (
              <>
                {/* 3 Deep Thirds */}
                <ellipse cx="64" cy="30" rx="46" ry="18" fill="rgba(29,78,216,0.10)" stroke={blue} strokeWidth="1.5" />
                <ellipse cx="160" cy="28" rx="46" ry="18" fill="rgba(29,78,216,0.10)" stroke={blue} strokeWidth="1.5" />
                <ellipse cx="256" cy="30" rx="46" ry="18" fill="rgba(29,78,216,0.10)" stroke={blue} strokeWidth="1.5" />
                {/* 4 Underneath Hooks/Flats */}
                <ellipse cx="78" cy="64" rx="28" ry="12" fill="rgba(200,30,53,0.08)" stroke={red} strokeWidth="1.3" strokeDasharray="3 2" />
                <ellipse cx="138" cy="64" rx="24" ry="12" fill="rgba(200,30,53,0.08)" stroke={red} strokeWidth="1.3" strokeDasharray="3 2" />
                <ellipse cx="188" cy="64" rx="24" ry="12" fill="rgba(200,30,53,0.08)" stroke={red} strokeWidth="1.3" strokeDasharray="3 2" />
                <ellipse cx="246" cy="64" rx="28" ry="12" fill="rgba(200,30,53,0.08)" stroke={red} strokeWidth="1.3" strokeDasharray="3 2" />
                {/* Safety buzz down to flat */}
                <path d="M 218 42 L 240 62" stroke={red} strokeWidth="2" markerEnd={`url(#arr-red-${uid})`} />
              </>
            )}

            {kind === 'cover4' && (
              <>
                {/* 4 Deep Quarters */}
                {[48, 122, 198, 272].map(cx => (
                  <ellipse key={cx} cx={cx} cy="30" rx="34" ry="18" fill="rgba(29,78,216,0.11)" stroke={blue} strokeWidth="1.6" />
                ))}
                {/* 3 Underneath */}
                {[88, 160, 232].map(cx => (
                  <ellipse key={cx} cx={cx} cy="64" rx="30" ry="12" fill="rgba(200,30,53,0.07)" stroke={red} strokeWidth="1.3" strokeDasharray="3 2" />
                ))}
              </>
            )}

            {kind === 'cover2' && (
              <>
                {/* 2 Deep Halves */}
                <ellipse cx="96" cy="28" rx="66" ry="18" fill="rgba(29,78,216,0.11)" stroke={blue} strokeWidth="1.6" />
                <ellipse cx="224" cy="28" rx="66" ry="18" fill="rgba(29,78,216,0.11)" stroke={blue} strokeWidth="1.6" />
                {/* 5 Underneath + Tampa MLB Deep Hole */}
                <ellipse cx="52" cy="66" rx="24" ry="12" fill="rgba(200,30,53,0.08)" stroke={red} strokeWidth="1.3" />
                <ellipse cx="268" cy="66" rx="24" ry="12" fill="rgba(200,30,53,0.08)" stroke={red} strokeWidth="1.3" />
                <path d="M 160 66 L 160 34" stroke={blue} strokeWidth="2" markerEnd={`url(#arr-blue-${uid})`} />
                <ellipse cx="114" cy="64" rx="22" ry="11" fill="rgba(200,30,53,0.06)" stroke={red} strokeWidth="1.2" strokeDasharray="3 2" />
                <ellipse cx="206" cy="64" rx="22" ry="11" fill="rgba(200,30,53,0.06)" stroke={red} strokeWidth="1.2" strokeDasharray="3 2" />
              </>
            )}

            {kind === 'blitz' && (
              <>
                {/* Simulated / Overload Blitz Arrows */}
                <path d="M 224 72 Q 214 96 196 116" stroke={red} strokeWidth="2.3" markerEnd={`url(#arr-red-${uid})`} />
                <path d="M 142 64 L 154 114" stroke={red} strokeWidth="2.3" markerEnd={`url(#arr-red-${uid})`} />
                <path d="M 178 64 L 172 112" stroke={red} strokeWidth="2" strokeDasharray="3 2" markerEnd={`url(#arr-red-${uid})`} />
                {/* Man / Fire Zone Behind */}
                <path d="M 44 68 L 44 92" stroke={blue} strokeWidth="1.8" markerEnd={`url(#arr-blue-${uid})`} />
                <path d="M 274 68 L 274 92" stroke={blue} strokeWidth="1.8" markerEnd={`url(#arr-blue-${uid})`} />
                <ellipse cx="160" cy="28" rx="58" ry="16" fill="rgba(29,78,216,0.10)" stroke={blue} strokeWidth="1.5" />
              </>
            )}

            {kind === 'man' && (
              <>
                {/* Tight Man Lock Lines */}
                <path d="M 42 74 L 42 94" stroke={blue} strokeWidth="2" markerEnd={`url(#arr-blue-${uid})`} />
                <path d="M 208 74 L 208 94" stroke={blue} strokeWidth="2" markerEnd={`url(#arr-blue-${uid})`} />
                <path d="M 276 74 L 276 94" stroke={blue} strokeWidth="2" markerEnd={`url(#arr-blue-${uid})`} />
                {/* Free Safety Single High + Robber */}
                <ellipse cx="160" cy="26" rx="58" ry="16" fill="rgba(29,78,216,0.11)" stroke={blue} strokeWidth="1.6" />
                <path d="M 186 58 Q 168 54 156 58" stroke={red} strokeWidth="2" markerEnd={`url(#arr-red-${uid})`} />
              </>
            )}
          </g>
        )}
      </svg>

      {/* Bottom caption strip */}
      <div className="px-2.5 py-1 bg-[#FAFBF9] border-t border-[#C8D0C5] flex items-center justify-between gap-2 text-[10px] font-tech text-[#4E565E]">
        <span className="font-semibold text-[#14171A] truncate uppercase">{playName}</span>
        {personnelLabel && <span className="shrink-0 uppercase">{personnelLabel}</span>}
      </div>
    </div>
  );
};

/**
 * Architectural vertical football yard-line hash rail on the far-left margin (desktop).
 */
export const YardLineRail: React.FC = () => {
  const markers = ['10', '20', '30', '40', '50', '40', '30', '20', '10'];
  return (
    <aside
      aria-hidden="true"
      className="hidden xl:flex fixed left-0 top-0 bottom-0 w-9 flex-col justify-between py-24 items-start border-r border-[#C8D0C5] bg-[#ECEFE9]/75 pointer-events-none select-none z-20"
    >
      {markers.map((yd, idx) => (
        <div key={idx} className="w-full flex flex-col gap-1.5">
          <div className="flex items-center gap-1">
            <span className="w-3 h-[1.5px] bg-[#14171A]/35" />
            <span className="font-tech text-[9px] font-bold text-[#14171A]/45 tracking-tighter">
              {yd}
            </span>
          </div>
          <span className="w-1.5 h-[1px] bg-[#14171A]/20" />
          <span className="w-1.5 h-[1px] bg-[#14171A]/20" />
        </div>
      ))}
    </aside>
  );
};

/** Step 1: choose a Campaign. Its cards along the top, then every unit it holds, its file and roadmap. */

import { useEffect, useRef, useState } from "react";
import { Lock, Trophy } from "lucide-react";
import type { GameData } from "../../data/index.js";
import type { Profile } from "../../engine/state.js";
import { CampaignGlobe } from "./globe/CampaignGlobe.js";
import { CAMPAIGN_LORE, CAMPAIGN_SLOTS, FALLBACK_LORE } from "./content.js";
import { Pips, StepHead } from "./hud.js";
import { MissionTimeline } from "./MissionTimeline.js";
import { missionGroups } from "./missionText.js";
import { setEmitter, sparkEdges } from "./particles.js";
import { playSelect } from "./soundHooks.js";
import { briefStyle } from "./styles/index.js";
import { UnitRoster } from "./UnitRoster.js";

export function loreOf(prefix: string) {
  const l = CAMPAIGN_LORE[prefix] ?? FALLBACK_LORE;
  const n = /^C(\d+)$/.exec(prefix)?.[1];
  return { ...l, title: l.title || (n ? `Campaign ${n}` : prefix) };
}

export function CampaignSelect({ data, profile, value, onChange }: { data: GameData; profile: Profile; value: string; onChange: (prefix: string) => void }) {
  const camps = data.campaigns;
  const cur = camps.find((c) => c.prefix === value) ?? camps[0]!;
  const [focus, setFocus] = useState<string | undefined>();
  const lore = loreOf(cur.prefix);
  const hs = profile.highScores[cur.prefix];
  const locked = Math.max(0, CAMPAIGN_SLOTS - camps.length);
  // Holographic sparks keep hopping off the chosen Campaign's card.
  const sel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setEmitter("campaign", sel.current, "grid", briefStyle().acc, 9);
    return () => setEmitter("campaign", null);
  }, [cur.prefix]);
  return (
    <div>
      <StepHead code="Step 1 of 3" title="Select Campaign" help="Choose where your Company is sent. Then read its briefing file, the road of missions and every unit you can meet there." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      <div className="bf-scroll -mx-4 flex snap-x gap-2.5 px-4 pb-2 pt-1 sm:mx-0 sm:px-1 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0" role="radiogroup" aria-label="Campaigns">
        {camps.map((c, i) => {
          const l = loreOf(c.prefix);
          const on = c.prefix === cur.prefix;
          return (
            <button
              key={c.prefix}
              ref={on ? sel : undefined}
              type="button"
              role="radio"
              aria-checked={on}
              data-campaign={c.prefix}
              onClick={(e) => (playSelect(), sparkEdges(e.currentTarget, briefStyle().acc), onChange(c.prefix), setFocus(undefined))}
              className={`bf-panel cd-camp bf-rise w-[250px] shrink-0 snap-start !p-3 lg:col-span-2 lg:w-auto lg:!p-4 ${on ? "bf-sel" : ""}`}
              style={{ "--i": i } as React.CSSProperties}
            >
              {on && <span className="cd-scan" aria-hidden="true" />}
              <div className="bf-label">{l.sector}</div>
              <div className="mt-0.5 text-lg lg:text-xl font-extrabold uppercase tracking-wider text-white">{l.title}</div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <Pips n={l.difficulty} label="Difficulty" />
                <span className="whitespace-nowrap text-[13px] font-semibold text-sky-100">{missionGroups(c).length} missions</span>
              </div>
            </button>
          );
        })}
        {Array.from({ length: locked }, (_, i) => (
          <div key={i} className="bf-panel bf-soon cd-locked bf-rise w-[150px] shrink-0 snap-start !px-3 !py-2 lg:w-auto lg:last:odd:col-span-1 lg:last:even:col-span-2" style={{ "--i": camps.length + i } as React.CSSProperties} aria-label="Campaign not yet available">
            <span className="min-w-0">
              <span className="block text-[12px] font-bold uppercase tracking-wider">Campaign {camps.length + i + 1}</span>
              <span className="block text-[13px] uppercase tracking-wider opacity-80">Classified</span>
            </span>
            <Lock size={15} className="shrink-0 opacity-80" />
          </div>
        ))}
      </div>

      <div key={cur.prefix} className="bf-step-in flex min-w-0 flex-col gap-4">
        <section className="bf-panel p-3 sm:p-4" aria-label={`${lore.title} briefing`}>
          <div className="cd-file">
            <div className="self-center sm:self-start">
              <div className="bf-label">{lore.sector} · briefing file</div>
              <h3 className="text-2xl font-extrabold uppercase tracking-wider text-white lg:text-3xl">{lore.title}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="bf-label">Difficulty</span>
                <Pips n={lore.difficulty} label="Difficulty" />
              </div>
            </div>
            <div className="cg-place">
              <CampaignGlobe campaign={cur} focus={focus} onPick={(id) => (playSelect(), setFocus(id === focus ? undefined : id))} />
            </div>
            <div className="cd-words">
              <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-slate-50">{lore.lore}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-sky-50">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Trophy size={16} className="text-amber-300" /> High score
                </span>
                <span>Fresh: {hs?.fresh ? `${hs.fresh.score} (${hs.fresh.date})` : "—"}</span>
                <span>Veteran ★: {hs?.veteran ? `${hs.veteran.score} (${hs.veteran.date})` : "—"}</span>
              </div>
            </div>
          </div>
          <div className="bf-label mb-2 mt-4">Road of missions · tap one to open its file, again to close it</div>
          <MissionTimeline data={data} campaign={cur} focus={focus} onFocus={setFocus} />
        </section>
        <UnitRoster data={data} campaign={cur} />
      </div>
      </div>
    </div>
  );
}

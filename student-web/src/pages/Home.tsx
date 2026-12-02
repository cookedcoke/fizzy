import { api, type Me } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { BlurFade } from "@/components/ui/blur-fade";
import { TopBar } from "@/components/TopBar";
import { Section } from "@/components/ui/card";
import { Events } from "@/components/Events";
import { ScanResultCard } from "@/components/Hunt";
import { ChallengeCard } from "@/components/Challenge";
import { StatRing, useGain, useWide } from "@/components/StatRing";
import { MemberCard } from "@/components/MemberCard";
import { Rewards } from "@/components/Rewards";
import { TabCard } from "@/components/TabCard";
import { ActivityFeed } from "@/components/Activity";
import { Leaderboard } from "@/components/Leaderboard";
import { Badges } from "@/components/Badges";

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Morning" : h < 17 ? "Hey" : "Evening"; };

export function Home({ me, reload, onOut }: { me: Me; reload: () => void; onOut: () => void }) {
  const t = me.tab;
  const urgent = t.has_overdue || (t.status === "approved" && !t.can_charge);
  const r = me.note?.result ?? null;
  const scanned = r && r.kind !== "info" ? r : null;
  const showTab = me.tab.has_charges || (t.status !== "rejected" && t.status !== "revoked");
  const cards = me.cards.map(k => <ChallengeCard key={k.id} k={k} name={me.name} sid={me.sid} scanned={scanned} onChange={reload} />);
  const wide = useWide();
  const gain = useGain(me.points, me.sid || me.name);
  // what's on (double points days, hunts and the like) comes after the card and stats, as in My CCC
  const whatsOn = (me.events_on.length > 0 || me.events_soon.length > 0 || me.custom_events.length > 0) &&
    <Section title="What's on" className="-mt-2"><Events w={me} custom={me.custom_events} /></Section>;
  const card = <>
    <MemberCard member={me.member} holder={me.name} points={me.points} gain={gain} />
    {/* the one place a non-member is told about Red and Black Coke */}
    {!me.member && <p className="-mt-5 mb-6 text-center text-[13px] text-muted sm:-mt-2">
      Get 10% or 20% off everything with <b className="text-ink">Red Coke</b> or <b className="text-ink">Black Coke</b>. Ask at the stall.</p>}
  </>;
  const tierPill = me.member && (
    <span className={me.member.tier === "black"
      ? "whitespace-nowrap rounded-full bg-[#151515] px-2.5 py-1 text-[12.5px] font-semibold tracking-wide text-[#E9E9EC] ring-1 ring-[#E41E2B]/70 dark:bg-[#E9E9EC] dark:text-[#151515]"
      : "whitespace-nowrap rounded-full bg-[#E41E2B] px-2.5 py-1 text-[12.5px] font-semibold tracking-wide text-white"}><span className="max-[400px]:hidden">{me.member.name}</span><span className="min-[401px]:hidden">{me.member.tier === "black" ? "Black" : "Red"}</span></span>);
  // what needs them now comes first, at the top of the main column: a poster just scanned, a tab to pay, a message
  const now = (scanned || urgent || me.note) && <div className="mb-7">
    {scanned && <><ScanResultCard r={scanned} />{cards}</>}
    {urgent && <TabCard t={t} />}
    {me.note && !scanned && <div role="status" className="mt-3 rounded-[14px] bg-red-solid px-3.5 py-2.5 text-[14px] font-medium text-white">{me.note.message}</div>}
  </div>;
  const out = async () => { await api.logout(); onOut(); };
  return (
    <>
      <TopBar tag={tierPill} right={<Button variant="pill" onClick={out}>Sign out</Button>} />
      <main data-tier={me.member?.tier} className="mx-auto max-w-[960px] px-[18px] pb-14">
        <BlurFade direction="up" offset={10}>
          <h1 className="mt-2 mb-4 text-[32px] leading-tight font-extrabold">{greeting()} <span className="text-red">{me.first}</span></h1>
        </BlurFade>
        {!wide && now}
        {!wide && <BlurFade delay={.05} direction="up" offset={10}>{card}<StatRing me={me} wide={false} /></BlurFade>}
        {!wide && whatsOn}
        <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,360px)] md:gap-7">
          <div>
            {wide && now}
            {wide && <BlurFade delay={.05} direction="up" offset={10}>{card}<StatRing me={me} wide /></BlurFade>}
            {wide && whatsOn}
            {!scanned && cards}
            <Rewards offers={me.offers} points={me.points} />
            {!urgent && showTab && <TabCard t={t} />}
            <ActivityFeed items={me.activity} />
          </div>
          <div>
            <Leaderboard boards={me.boards} />
            <Badges badges={me.badges} earned={me.badges_earned} />
          </div>
        </div>
        <p className="mx-auto mt-9 max-w-[380px] text-center text-[13px] text-muted">Something look off? Ask us at the stall.</p>
      </main>
    </>
  );
}

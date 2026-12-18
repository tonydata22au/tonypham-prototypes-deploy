'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PACKS } from '@/content';
import { atlas, atlasGraph, useAtlas } from '@/lib/state/atlas-store';
import { buildIndex, search } from '@/lib/search';
import { AtlasCanvas } from '@/components/canvas/AtlasCanvas';
import { Trail } from '@/components/trail/Trail';
import { MethodDrawer } from '@/components/drawer/MethodDrawer';
import { CheckoutVerdict, CommandPalette } from '@/components/palette/CommandPalette';
import { Header } from '@/components/shell/Header';
import { Hero } from '@/components/shell/Hero';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { Footer } from '@/components/shell/Footer';
import { PlaybookPanel, type PlaybookTab } from '@/components/playbook/PlaybookPanel';
import { PLAYBOOKS, findPlaybook } from '@/content/playbooks';
import { flagsByCheck, verdictFor } from '@/lib/precheck/verdict';
import { STAGES, applyAnswers, recipeMethods, stageBadges } from '@/lib/playbook/recipe';

export default function Page() {
  const { openPath, drawerMethodId, drawerTab, setTab, openNode, goTo, openMethod, closeDrawer, setPalette, play, mode, setMode, playbookId, openPlaybook, answers, answer, profile, datasetLabel, detected, setProfile } = useAtlas();
  const [wide, setWide] = useState(false); // phones (under 768px): the playbook panel is a sheet over an inert page
  useEffect(() => {
    const mq = window.matchMedia?.('(min-width: 768px)');
    if (!mq) return;
    const on = () => setWide(mq.matches);
    on(); mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  const [catalog, setCatalog] = useState(false);
  useEffect(() => { if (drawerMethodId) setCatalog(false); }, [drawerMethodId]); // a pick from search must not open the panel behind the catalog
  const [pbTab, setPbTab] = useState<PlaybookTab>('plan');
  useEffect(() => setPbTab('plan'), [playbookId]);
  const playbook = mode === 'business' && playbookId ? findPlaybook(playbookId) : undefined;
  const recipe = useMemo(() => (playbook ? applyAnswers(playbook, answers) : null), [playbook, answers]);
  // One object per playbook and answer set, so the canvas does not lay out again on every render.
  const lit = useMemo(() => (recipe ? { methods: recipeMethods(recipe), badges: stageBadges(recipe), focus: drawerMethodId ?? undefined } : undefined), [recipe, drawerMethodId]);
  const badges = lit?.badges;
  const from = playbook && recipe && drawerMethodId && lit?.methods.includes(drawerMethodId) && badges
    ? { playbookId: playbook.id, title: playbook.title, stage: badges[drawerMethodId], why: STAGES.flatMap((s) => recipe.stages[s]).find((e) => 'method' in e && e.method === drawerMethodId)?.why ?? '' }
    : undefined;
  const drawerTags = drawerMethodId ? PACKS.flatMap((p) => p.methods).find((m) => m.id === drawerMethodId)?.tags : undefined;
  const flags = useMemo(() => (playbook && profile && drawerTags ? flagsByCheck(verdictFor(drawerTags, profile).flags) : undefined), [playbook, profile, drawerTags]);
  const panelOpen = !!drawerMethodId || !!playbook;
  const index = useMemo(() => buildIndex(PACKS, PLAYBOOKS), []);
  useEffect(() => {
    const open = () => void atlas.initFromHash();
    open();
    window.addEventListener('hashchange', open); // replaceState in the store never fires this, so no loop
    return () => window.removeEventListener('hashchange', open);
  }, []);

  // Keep focus in the open drawer: the page body cannot be reached or clicked meanwhile.
  // The header stays live (search, theme, info); the drawer starts below it, so it is never covered.
  // Layout effect: inert must be gone before the drawer's own cleanup hands focus back to the opening node.
  useLayoutEffect(() => {
    const app = document.querySelector<HTMLElement>('.atlas-app');
    const head = app?.querySelector<HTMLElement>(':scope > header');
    app?.style.setProperty('--atlas-header-h', `${head?.offsetHeight ?? 0}px`);
    const parts = document.querySelectorAll('.atlas-app > main, .atlas-app > footer');
    parts.forEach((el) => el.toggleAttribute('inert', !!drawerMethodId || (!!playbook && !wide)));
    return () => parts.forEach((el) => el.removeAttribute('inert'));
  }, [drawerMethodId, playbook, wide]);

  // A technique opened by a deep link or search leaves focus on the body when it closes: hand it to the panel, a card or the mode switch.
  const hadDrawer = useRef(false);
  useEffect(() => {
    const was = hadDrawer.current; hadDrawer.current = !!drawerMethodId;
    if (!was || drawerMethodId) return;
    const t = requestAnimationFrame(() => {
      const a = document.activeElement;
      if (a && a !== document.body) return;
      const el = document.querySelector<HTMLElement>('[role="dialog"][data-playbook]') ?? document.querySelector<HTMLElement>('[data-playbook-card]') ?? document.getElementById(`mode-${mode}`);
      el?.focus();
    });
    return () => cancelAnimationFrame(t);
  }, [drawerMethodId, mode]);

  const tryScenario = async (text: string) => {
    const r = search(text, index)[0];
    if (!r) return;
    await play(r.path);
    if (r.kind === 'method') openMethod(r.id, r.path);
  };
  const landing = mode === 'business' ? !playbook : openPath.length <= 1;

  return (
    <div className={`atlas-app${panelOpen ? ' has-drawer' : ''}`}>
      <Header onSearch={() => setPalette(true)} mode={mode} onMode={setMode} onCatalog={() => setCatalog(true)} />
      <main className={`atlas-main${landing && mode === 'business' ? ' is-business-start' : ''}`}>
        {landing && <Hero onTry={tryScenario} mode={mode} onPickPlaybook={openPlaybook} />}
        <div className="atlas-canvas"><AtlasCanvas graph={atlasGraph} openPath={openPath} onOpen={openNode} drawerOpen={panelOpen} lit={lit} /></div>
        {openPath.length > 1 && !playbook && (
          <div className="atlas-trail">
            <Trail graph={atlasGraph} path={openPath} onJump={(i) => goTo(openPath.slice(0, i + 1))} />
            <CheckoutVerdict path={openPath} />
          </div>
        )}
      </main>
      <Footer />
      {playbook && recipe && <PlaybookPanel playbook={playbook} recipe={recipe} answers={answers} onAnswer={answer} onOpenMethod={openMethod} onClose={() => openPlaybook(null)} tab={pbTab} onTab={setPbTab} covered={!!drawerMethodId} trap={!wide} profile={profile} datasetLabel={datasetLabel} detected={detected} onProfile={setProfile} onBrowse={() => setCatalog(true)} />}
      {drawerMethodId && <MethodDrawer methodId={drawerMethodId} tab={drawerTab} onTab={setTab} from={from} flags={flags} onOpenMethod={openMethod} onClose={closeDrawer} />}
      {catalog && <CatalogDialog onClose={() => setCatalog(false)} onPick={(id) => { setCatalog(false); openMethod(id); }} />}
      <CommandPalette index={index} />
    </div>
  );
}

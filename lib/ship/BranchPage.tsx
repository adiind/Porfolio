/**
 * A case study (/work/<id>) or a timeline page (/experience/<id>) as its own page.
 *
 * The 3D mat is the site's only home (Adi, 2026-11-24: "this new 3d mat is everything and branches to everything"). These
 * pages used to be drawn as pop-ups on top of the old home, so every one of them first downloaded and drew that whole
 * home underneath (about 3 MB that nobody saw). Here only the page itself is mounted: the same detail components, with
 * the same providers the old home gave them, and nothing else.
 *
 * Leaving works exactly as it did, because the pieces that did it are unchanged: the detail owns one history entry
 * (hooks/useDialogA11y), so Close, Escape and the browser's Back all end at "/" with nothing open, and lib/ship/returnHome
 * then takes the visitor to the home they came from (a step back to the mat as they left it, or the front door).
 */
import React, { useCallback, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import ProjectDetail from '../../components/ProjectDetail';
import ExperienceDetail from '../../components/ExperienceDetail';
import TinkerVerseModal from '../../components/TinkerVerseModal';
import CaseStudyModal from '../../components/CaseStudyModal';
import { ProjectsProvider, useProjects } from '../../context/ProjectsContext';
import { PROJECTS_BY_ID } from '../../data/projects';
import { SOCIAL_POSTS, TIMELINE_DATA } from '../../constants';
import type { CaseStudy, TimelineItem } from '../../types';
import { trackEvent } from '../analytics';
import { INITIAL_EXPERIENCE_ID, INITIAL_WORK_PROJECT_ID } from '../workRoutes';
import { armReturnHome, landHome } from './returnHome';

const known = Boolean(INITIAL_WORK_PROJECT_ID || INITIAL_EXPERIENCE_ID);
// an address that names no project or stop opens nothing: straight to the home
const leaving = known ? false : landHome();
if (known) armReturnHome();

/**
 * The page stays on screen, but takes no more keys or clicks, until the home is there. (It used to be taken down first: a
 * black screen for a third to two thirds of a second whenever the browser had to load the home again.)
 */
let held = false;
function holdPage(): void {
  if (held) return;
  held = true;
  const swallow = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
  for (const name of ['keydown', 'click', 'pointerdown', 'wheel', 'touchmove'] as const) window.addEventListener(name, swallow, { capture: true, passive: false });
  document.getElementById('root')?.setAttribute('inert', '');
  // (closed from two entries deep, e.g. with a picture open over the case study: give back the rest too)
  window.addEventListener('popstate', () => { if (window.history.state?.modal) window.history.back(); });
  // (Escape inside a story's own frame reaches this page through the frame: nothing in it answers either)
  document.querySelectorAll('iframe').forEach((frame) => { frame.style.pointerEvents = 'none'; });
}

const Branch: React.FC = () => {
  const { projects } = useProjects();
  const [caseStudy, setCaseStudy] = useState<CaseStudy | null>(null);
  // Escape reaches every open dialog's listener, the page's own first: while a case study lies on top, that key is the
  // case study's to answer, and the page stays. (On the old home one Escape closed both and left the old home showing.)
  const caseStudyOpen = useRef(false);
  caseStudyOpen.current = caseStudy !== null;
  const close = useCallback(() => {
    if (caseStudyOpen.current) return;
    if (held) return;
    holdPage();
    // give back the page's own history entry: the address is then "/", and returnHome goes to the home from there. (Browser
    // Back has already given it back.)
    if (window.history.state?.modal) window.history.back();
  }, []);
  const openCaseStudy = useCallback((study: CaseStudy) => {
    trackEvent('case_study_opened', { title: study.title, theme: study.themeColor ?? 'none' });
    setCaseStudy(study);
  }, []);

  if (INITIAL_WORK_PROJECT_ID) {
    const project = projects.find((p) => p.id === INITIAL_WORK_PROJECT_ID) ?? PROJECTS_BY_ID.get(INITIAL_WORK_PROJECT_ID);
    return project ? <ProjectDetail project={project} analyticsSource="deep_link" onClose={close} /> : null;
  }
  if (INITIAL_EXPERIENCE_ID === 'tinkerverse') {
    return <TinkerVerseModal item={TIMELINE_DATA.find((item) => item.id === 'tinkerverse')!} posts={SOCIAL_POSTS} onClose={close} />;
  }
  const stop = TIMELINE_DATA.find((item) => item.id === INITIAL_EXPERIENCE_ID);
  if (!stop) return null;
  // (a stop that is also a project carries the project's fuller record, as the old home merged it)
  const rich = projects.find((p) => p.id === stop.id);
  return (
    <>
      <ExperienceDetail
        item={rich ? ({ ...stop, ...rich } as TimelineItem) : stop}
        analyticsSource="deep_link"
        analyticsActive={caseStudy === null}
        onClose={close}
        onOpenCaseStudy={openCaseStudy}
      />
      {caseStudy && <CaseStudyModal caseStudy={caseStudy} onClose={() => setCaseStudy(null)} />}
    </>
  );
};

const BranchPage: React.FC = () => (leaving ? null : (
  <MotionConfig reducedMotion="user">
    <ProjectsProvider>
      <Branch />
    </ProjectsProvider>
  </MotionConfig>
));

export default BranchPage;

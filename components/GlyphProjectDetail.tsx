import React, { useEffect } from 'react';
import { Project } from '../types/Project';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { projectPath } from '../lib/workRoutes';

// The Glyph case study is a standalone scroll story (public/work/glyph-assets/) with its own
// navigation and Back control, so this dialog only frames it and listens for the way back.
const GlyphProjectDetail: React.FC<{ project: Project; onClose: () => void }> = ({ project, onClose }) => {
  const dialogRef = useDialogA11y(onClose, {
    historyTag: 'project',
    historyPath: projectPath(project.id),
    historyBasePath: '/',
  });

  useEffect(() => {
    const closeFromStory = (event: MessageEvent) => {
      const frame = dialogRef.current?.querySelector('iframe');
      if (event.origin === window.location.origin && event.source === frame?.contentWindow
        && event.data?.type === 'glyph-case-close') onClose();
    };
    window.addEventListener('message', closeFromStory);
    return () => window.removeEventListener('message', closeFromStory);
  }, [onClose]);

  return (
    <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={project.hero.title} className="fixed inset-0 z-[100] flex flex-col bg-[#f2f0eb] focus:outline-none">
      <iframe
        tabIndex={0}
        src="/work/glyph-assets/story"
        title={project.hero.title}
        // Hand the keyboard to the story, so arrows, space and Page Down scroll it without a click first.
        onLoad={(event) => event.currentTarget.contentWindow?.focus()}
        className="min-h-0 flex-1 w-full border-0"
      />
    </div>
  );
};

export default GlyphProjectDetail;

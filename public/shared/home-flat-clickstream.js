/**
 * Clickstream instrumentation for the phone / narrow flat home (/home-flat/).
 * Delegates all clicks without modifying layout or scroll smoothness, and tracks
 * scroll-depth milestones + active engaged time.
 */
(function () {
  var analytics = window.__portfolioAnalytics;
  if (!analytics) return;

  function slugFromPath(href, prefix) {
    try {
      var u = new URL(href, window.location.origin);
      if (u.pathname.indexOf(prefix) !== 0) return null;
      return u.pathname.slice(prefix.length).replace(/\/$/, '') || null;
    } catch {
      return null;
    }
  }

  function isExternal(href) {
    try {
      var u = new URL(href, window.location.origin);
      return (u.protocol === 'http:' || u.protocol === 'https:') && u.origin !== window.location.origin;
    } catch {
      return false;
    }
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;

    // 1. Profile photo button
    var profileBtn = target.closest('button.bx-me');
    if (profileBtn) {
      analytics.track('profile_opened', { source: 'home_flat_photo' });
      return;
    }

    // 2. Timeline cards (buttons or anchors inside #timeline)
    var tlCard = target.closest('#timeline [data-id], #timeline .vt-card, .vt-card[data-id]');
    if (tlCard) {
      var stopId = tlCard.getAttribute('data-id') || tlCard.getAttribute('data-stop') || (tlCard.textContent || '').trim().slice(0, 32);
      if (stopId) {
        analytics.track('mat_timeline_stop_opened', { stop_id: stopId, surface: 'home_flat' });
      }
    }

    // 3. Stacked HCD cards (JPMorgan, McDonald's, P&G)
    var hcdCard = target.closest('.bx-card[data-href]');
    if (hcdCard) {
      var hcdHref = hcdCard.getAttribute('data-href') || '';
      var hcdProject = slugFromPath(hcdHref, '/work/');
      if (hcdProject) {
        analytics.track('mat_case_study_opened', { project: hcdProject, surface: 'home_flat_hcd' });
        return;
      }
    }

    // 4. Anchors across the flat home and open story drawers
    var a = target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var fullHref = a.href || href;

    if (/\.pdf($|\?)/i.test(href)) {
      analytics.track('resume_downloaded', { source: 'home_flat' });
      return;
    }

    if (a.classList.contains('bx-gh')) {
      analytics.track('mat_piece_clicked', { piece: 'github', surface: 'home_flat' });
      analytics.track('outbound_link_clicked', { destination: fullHref, label: 'github_repo', surface: 'home_flat' });
      return;
    }

    if (a.classList.contains('bx-b')) {
      var block = a.getAttribute('data-b') || '';
      if (block === 'hcd') {
        var proj = slugFromPath(fullHref, '/work/') || 'familysync-jpmorgan';
        analytics.track('mat_case_study_opened', { project: proj, surface: 'home_flat_wall' });
      } else if (block) {
        analytics.track('mat_poster_opened', { poster: block, surface: 'home_flat_wall' });
      }
      return;
    }

    var workSlug = slugFromPath(fullHref, '/work/');
    if (workSlug) {
      var surface = a.classList.contains('tp-st') ? 'home_flat_tape'
        : a.classList.contains('bx-rec') ? 'home_flat_hero'
          : 'home_flat';
      analytics.track('mat_case_study_opened', { project: workSlug, surface: surface });
      return;
    }

    var bookSlug = slugFromPath(fullHref, '/book/');
    if (bookSlug) {
      analytics.track('flipbook_opened', { book: bookSlug, surface: 'home_flat' });
      return;
    }

    var expSlug = slugFromPath(fullHref, '/experience/');
    if (expSlug) {
      analytics.track('mat_timeline_link_clicked', { stop_id: expSlug, destination: fullHref, kind: 'full_page', surface: 'home_flat' });
      return;
    }

    if (isExternal(fullHref)) {
      var label = /linkedin\.com/i.test(fullHref) ? 'linkedin'
        : /github\.com/i.test(fullHref) ? 'github'
          : (a.textContent || '').trim().slice(0, 48) || 'external_link';
      analytics.track('outbound_link_clicked', { destination: fullHref, label: label, surface: 'home_flat' });
    }
  }, true);

  // Scroll-depth milestones (25%, 50%, 75%, 100%) throttled via requestAnimationFrame.
  var reached = {};
  var ticking = false;
  function checkScroll() {
    ticking = false;
    var doc = document.documentElement;
    var maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    var pct = Math.min(100, Math.round((window.scrollY / maxScroll) * 100));
    var marks = [25, 50, 75, 100];
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      if (pct >= m && !reached[m]) {
        reached[m] = true;
        analytics.track('scroll_depth_reached', { depth_pct: m, surface: 'home_flat' });
      }
    }
  }
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(checkScroll);
    }
  }, { passive: true });

  analytics.trackEngagement('section', 'home_flat', { section: 'flat_home' });
})();

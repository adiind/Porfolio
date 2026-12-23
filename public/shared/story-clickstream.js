/**
 * Lightweight clickstream bridge for framed scroll-story case studies:
 *   - FamilySync (/work/familysync-assets/story.html)
 *   - Glyph      (/work/glyph-assets/story.html)
 *   - Squad Up   (/work/squad-up-assets/story.html)
 *   - Zero       (/work/zero-assets/story.html)
 *   - P&G        (/pg-haircare-story/index.html)
 *
 * Emits scroll-depth milestones (25/50/75/100%), section visibility, and interactive
 * control/link clicks to the parent portfolio window via same-origin postMessage so
 * every story interaction lands in the visitor's single PostHog session without
 * spawning duplicate SDKs or double pageviews.
 */
(function () {
  var script = document.currentScript;
  var projectId = (script && script.getAttribute('data-story-id')) || window.location.pathname;
  var MSG_TYPE = 'portfolio-clickstream';

  function emit(eventName, props) {
    var payload = Object.assign({ project_id: projectId, surface: 'story_iframe' }, props || {});
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: MSG_TYPE, event: eventName, props: payload }, window.location.origin);
        return;
      }
    } catch {
      // fall through
    }
    if (window.__portfolioAnalytics && typeof window.__portfolioAnalytics.track === 'function') {
      window.__portfolioAnalytics.track(eventName, payload);
    }
  }

  // 1. Scroll-depth milestones (25%, 50%, 75%, 100%)
  var reached = {};
  var ticking = false;
  function measureScroll() {
    ticking = false;
    var doc = document.documentElement;
    var body = document.body;
    var scrollH = Math.max(doc ? doc.scrollHeight : 0, body ? body.scrollHeight : 0);
    var viewH = window.innerHeight || (doc ? doc.clientHeight : 0) || 1;
    var maxScroll = Math.max(1, scrollH - viewH);
    var top = window.scrollY || (doc ? doc.scrollTop : 0) || 0;
    var pct = Math.min(100, Math.round((top / maxScroll) * 100));
    var marks = [25, 50, 75, 100];
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      if (pct >= m && !reached[m]) {
        reached[m] = true;
        emit('story_scroll_depth', { depth_pct: m });
      }
    }
  }

  // (four times a second at most, and never again once the end was reached: reading the page's height on every frame of a
  // scroll made the browser lay the page out again there and then)
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.setTimeout(function () {
      measureScroll();
      if (reached[100]) window.removeEventListener('scroll', onScroll);
    }, 250);
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // 2. Section views via IntersectionObserver (deduplicated once per section)
  function observeSections() {
    if (typeof IntersectionObserver === 'undefined') return;
    var sections = document.querySelectorAll('section[id], [data-section], [data-phase], [data-act], main > article[id]');
    if (!sections.length) return;
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        if (!entry.isIntersecting || entry.intersectionRatio < 0.25) continue;
        var el = entry.target;
        var sid = el.getAttribute('id')
          || el.getAttribute('data-section')
          || el.getAttribute('data-phase')
          || el.getAttribute('data-act');
        if (!sid || seen[sid]) continue;
        seen[sid] = true;
        var heading = el.querySelector('h1, h2, h3');
        var label = heading ? (heading.textContent || '').trim().slice(0, 48) : sid;
        emit('story_section_viewed', { section_id: sid, section_label: label });
      }
    }, { threshold: 0.25 });

    for (var j = 0; j < sections.length; j++) {
      io.observe(sections[j]);
    }
  }

  // 3. Interactive story controls & outbound links
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;

    var anchor = target.closest('a[href]');
    if (anchor) {
      var href = anchor.href || anchor.getAttribute('href') || '';
      var label = (anchor.getAttribute('aria-label') || anchor.textContent || '').trim().slice(0, 48) || 'story_link';
      try {
        var u = new URL(href, window.location.origin);
        if ((u.protocol === 'http:' || u.protocol === 'https:') && u.origin !== window.location.origin) {
          emit('outbound_link_clicked', { destination: href, label: label });
          return;
        }
      } catch {
        // ignore invalid href
      }
      if (href.indexOf('#') !== -1) {
        emit('story_interaction', { control: 'anchor', label: label });
      }
      return;
    }

    var control = target.closest('button, [role="tab"]');
    if (control) {
      var ctrlLabel = (control.getAttribute('aria-label') || control.getAttribute('data-tab') || control.textContent || '').trim().slice(0, 48);
      if (!ctrlLabel) return;
      emit('story_interaction', {
        control: control.getAttribute('role') === 'tab' ? 'tab' : 'button',
        label: ctrlLabel,
      });
    }
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observeSections, { once: true });
  } else {
    observeSections();
  }
})();

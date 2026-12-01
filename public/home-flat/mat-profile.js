/* Profile content matches the classic portfolio; the portrait opens it on the narrow mat. */
(function () {
  var button = document.querySelector('.bx-me');
  if (!button) return;
  var dialog = document.createElement('dialog');
  dialog.className = 'mat-profile-dialog';
  dialog.setAttribute('aria-labelledby', 'mat-mobile-profile-title');
  dialog.innerHTML = '<article><header><button type="button" class="profile-back" aria-label="Back from profile">← Back</button><span>PROFILE · ADI AGARWAL</span></header><img src="assets/adi.webp" alt="Adi Agarwal" decoding="async"><h2 id="mat-mobile-profile-title">Hello, I’m Adi.</h2><p class="profile-subtitle">Product Management · AI Product Development · Product Analytics</p><div class="profile-content"></div><h3>Core toolkit</h3><ul class="profile-skills"></ul><div class="profile-actions"></div></article>';
  document.body.appendChild(dialog);
  var loaded = false;
  var pending = false;
  var content = dialog.querySelector('.profile-content');
  var toolkit = dialog.querySelector('h3');
  function node(tag, text) { var e = document.createElement(tag); e.textContent = text; return e; }
  function render(profile) {
    content.replaceChildren();
    profile.bio.forEach(function (p) { content.appendChild(node('p', p)); });
    var skills = dialog.querySelector('.profile-skills'); skills.replaceChildren();
    profile.skills.forEach(function (s) { skills.appendChild(node('li', s)); });
    var actions = dialog.querySelector('.profile-actions'); actions.replaceChildren();
    [['LinkedIn ↗', profile.linkedin], ['View résumé ↗', profile.resume]].forEach(function (item) { var a = node('a', item[0]); a.href = item[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; actions.appendChild(a); });
  }
  async function load() {
    if (loaded || pending) return;
    pending = true;
    toolkit.hidden = true;
    var status = node('p', 'Loading profile…');
    status.className = 'mat-load-status';
    status.setAttribute('role', 'status');
    content.replaceChildren(status);
    try {
      var response = await fetch('/data/mat-profile.json');
      if (!response.ok) throw Error('unavailable');
      render(await response.json());
      toolkit.hidden = false;
      loaded = true;
    } catch (_) {
      status.className = 'mat-load-error';
      status.textContent = 'Couldn’t load the profile. ';
      var retry = node('button', 'Try again');
      retry.type = 'button';
      retry.className = 'mat-load-retry';
      retry.addEventListener('click', function () {
        dialog.querySelector('.profile-back').focus();
        void load();
      });
      status.appendChild(retry);
    } finally {
      pending = false;
    }
  }
  function sync() {
    if (location.hash === '#profile') {
      if (!dialog.open) dialog.showModal();
      void load();
    } else if (dialog.open) {
      dialog.close();
      button.focus({ preventScroll: true });
    }
  }
  function leave() {
    if (history.state && history.state.matProfile) history.back();
    else {
      history.replaceState(history.state, '', location.pathname + location.search);
      sync();
    }
  }
  button.addEventListener('click', function () {
    history.pushState({ matProfile: true }, '', '#profile');
    sync();
  });
  dialog.querySelector('.profile-back').addEventListener('click', leave);
  dialog.addEventListener('cancel', function (event) { event.preventDefault(); leave(); });
  window.addEventListener('popstate', sync);
  sync();
})();

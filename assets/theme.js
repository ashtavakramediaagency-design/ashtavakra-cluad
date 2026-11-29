/* Light / dark theme for the admin and the client dashboard. Loaded early (not deferred) so the page never flashes.
   Light is the default; the choice is remembered on this device. */
(function () {
  var KEY = 'am_app_theme';
  function get() { try { return localStorage.getItem(KEY) || 'light'; } catch (e) { return 'light'; } }
  function apply(t) {
    var el = document.documentElement;
    el.classList.toggle('theme-light', t === 'light');
    el.classList.toggle('theme-dark', t !== 'light');
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', t === 'light' ? '#f6f3ef' : '#0b0a0a');
    document.querySelectorAll('[data-theme-label]').forEach(function (b) { b.textContent = t === 'light' ? 'Dark mode' : 'Light mode'; });
    document.querySelectorAll('[data-theme-icon]').forEach(function (u) { u.setAttribute('href', '/assets/icons.svg#' + (t === 'light' ? 'i-moon' : 'i-sun')); });
  }
  window.AMTheme = {
    get: get,
    set: function (t) { try { localStorage.setItem(KEY, t); } catch (e) {} apply(t); },
    toggle: function () { this.set(get() === 'light' ? 'dark' : 'light'); },
    apply: function () { apply(get()); },
  };
  apply(get());
  document.addEventListener('DOMContentLoaded', function () {
    apply(get());
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-theme-toggle]'); if (b) { e.preventDefault(); window.AMTheme.toggle(); } });
  });
})();

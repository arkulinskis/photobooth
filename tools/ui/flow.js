/* The main user journey, run inside the real app (Anvil App Server) by tools/ui_test.py through tools/live/drive.mjs.
   Chrome runs with a fake camera (a moving test pattern) and SwiftShader WebGL, so the booth really shoots.
   Resolves to {ok, log}. Keep log lines ASCII (the Windows console). */
(async function () {
  const log = [], t0 = Date.now();
  const say = (m) => log.push(((Date.now() - t0) / 1000).toFixed(1) + 's ' + m);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn, what, ms) {
    const end = Date.now() + (ms || 20000);
    while (Date.now() < end) { try { const v = fn(); if (v) return v; } catch (e) {} await sleep(150); }
    throw new Error('timed out waiting for: ' + what);
  }
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const vis = (e) => e && e.getClientRects().length > 0;
  const byText = (sel, text) => $$(sel).find((e) => vis(e) && e.textContent.trim().replace(/\s+/g, ' ') === text);
  const byTextLike = (sel, re) => $$(sel).find((e) => vis(e) && re.test(e.textContent));
  async function click(sel, text) {
    const el = await until(() => (text ? byText(sel, text) : $$(sel).find(vis)), sel + (text ? ' "' + text + '"' : ''));
    el.scrollIntoView({ block: 'center' });
    el.click();
    return el;
  }
  function type(input, value) {
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  async function page(hash, ready, what) {
    if (location.hash !== hash) window.UI_READY = false;  // the old page stays until the router runs
    location.hash = hash;
    await until(() => window.UI_READY && location.hash === hash && ready(), what || hash, 30000);
    await sleep(300);
  }
  const ok = (cond, msg) => { if (!cond) throw new Error('FAILED: ' + msg); say('ok   ' + msg); };
  const resultShown = () => vis($('.bt-result')) && ($$('.bt-result img').some((i) => vis(i) && /^blob:/.test(i.src) && i.naturalWidth > 0)
    || $$('.bt-result video').some((v) => vis(v) && /^blob:/.test(v.src)));
  async function shoot(what) {
    await until(() => { const b = $('.anvil-role-bt-shutter button'); return b && !b.disabled; }, 'shutter ready', 20000);
    $('.anvil-role-bt-shutter button').click();
    await until(resultShown, what + ' result', 60000);
  }
  async function again() {
    await click('.bt-result .anvil-role-btn button', 'Again');
    await until(() => !vis($('.bt-result')), 'result closed');
  }

  try {
    // ---- landing (visitors)
    await page('#landing', () => $('.lp-hero'), 'landing');
    ok($('.lp-hero a[href="#auth/signup"]'), 'landing: hero with a sign-up link');
    ok($$('.lp-pol img').length >= 5, 'landing: the polaroid pile');
    ok($('.ui-header a.ui-btn.primary[href="#booth"]'), 'landing: Open the booth in the header');

    // ---- the booth: camera on, effects, a photo, a boomerang, stop-motion
    await page('#booth', () => $('.pb-view'), 'booth');
    ok($('.ui-shell.no-chrome'), 'booth: full screen, no header or footer');
    await until(() => !vis($('.bt-nocam')), 'the fake camera to start', 20000);
    ok(true, 'booth: the camera starts');
    ok($$('.anvil-role-bt-formats .anvil-role-pb-chip').length === 9, 'booth: nine shot formats');
    await click('.anvil-role-bt-side-btn button');
    await until(() => vis($('.bt-tray')), 'effects tray');
    await click('.anvil-role-bt-cats .anvil-role-pb-chip button', 'Mirrors');
    const fx = await until(() => $$('.anvil-role-bt-effects .anvil-role-pb-chip button').filter(vis), 'mirror effects');
    ok(fx.length > 5, 'booth: Mirrors lists its effects');
    fx[1].click();
    await until(() => $$('.anvil-role-bt-effects .anvil-role-pb-chip.anvil-role-on').length === 1 && !/No effect/.test($('.anvil-role-bt-effects .anvil-role-pb-chip.anvil-role-on').textContent), 'effect picked');
    ok(true, 'booth: picking an effect marks it');
    await shoot('photo');
    ok(/Kept in My photos/.test($('.anvil-role-bt-result-note').textContent), 'booth: a photo comes out, kept on this device');
    await again();
    await click('.anvil-role-bt-formats .anvil-role-pb-chip button', 'Boomerang');
    await until(() => /boomerang/i.test($('.anvil-role-bt-shutter button').textContent), 'boomerang shutter');
    await shoot('boomerang');
    ok(/^blob:/.test($('.bt-result img').src), 'booth: a boomerang GIF comes out');
    await again();
    await click('.anvil-role-bt-formats .anvil-role-pb-chip button', 'Stop-motion');
    for (let i = 0; i < 3; i++) { $('.anvil-role-bt-shutter button').click(); await sleep(350); }
    await until(() => /Done \(3\)/.test($('.anvil-role-bt-done button').textContent), 'three frames');
    $('.anvil-role-bt-done button').click();
    await until(resultShown, 'stop-motion result', 60000);
    ok(true, 'booth: stop-motion makes a GIF from tapped frames');
    await again();
    await click('.anvil-role-ic-dice button');
    await click('.anvil-role-ic-cards button');
    ok(vis($('.bt-card')) && $('.anvil-role-bt-card-text').textContent.length > 8, 'booth: Surprise me and a challenge card');

    // ---- My photos: the three shots, open one, delete it
    await page('#gallery', () => $$('.pb-tile').length >= 3, 'gallery');
    const n = $$('.pb-tile').length;
    ok(n >= 3, 'my photos: the shots are in the album (' + n + ')');
    $$('.pb-tile')[0].click();
    await until(() => $('.shot-view .sv-media img, .shot-view .sv-media video'), 'shot view');
    await click('.shot-view .anvil-role-btn button', 'Delete');
    const yes = await until(() => $$('.anvil-modal-content button').filter((b) => vis(b) && b.textContent.trim() === 'Delete' && !b.closest('.shot-view')).pop(), 'the are-you-sure dialog');
    yes.click();
    await until(() => $$('.pb-tile').length === n - 1, 'one less');
    ok(true, 'my photos: open one and delete it');

    // ---- the demo wall and a party booth for a closed party
    await page('#wall/HELLO', () => $$('.wt').length >= 8 && $('.wl-side svg'), 'demo wall');
    ok($$('.wl-media img').some((i) => vis(i) && i.naturalWidth > 0), 'wall: the big polaroid shows a photo');
    ok(/HELLO/.test($('.anvil-role-wl-code').textContent), 'wall: QR code and the party code');
    await page('#join/HELLO', () => vis($('.anvil-role-bt-pill')), 'join HELLO');
    ok(/wall closed/.test($('.anvil-role-bt-pill').textContent), 'join: the demo party says its wall is closed');
    await page('#p/nope', () => vis($('.empty-state')), 'expired link');
    ok(/expired|removed/.test(document.body.textContent), 'photo link: a gone link says so');

    // ---- a host signs up and starts a party (approve first)
    await page('#auth/signup', () => $$('.au-card input').length >= 3);
    const inputs = $$('.au-card input[type=text], .au-card input[type=email], .au-card input[type=password]').filter(vis);
    type(inputs[0], 'Flow Tester'); type(inputs[1], 'flow' + Date.now() + '@example.com'); type(inputs[2], 'Hb-' + Math.random().toString(36).slice(2) + '-Kq7');
    const tick = $('.au-card input[type=checkbox]');
    if (tick && !tick.checked) tick.click();
    await click('.anvil-role-btn-block button', 'Create account');
    await until(() => location.hash === '#home' && window.UI_READY && vis($('.empty-state')), 'home, no parties yet', 40000);
    ok(true, 'sign-up: lands on Your parties with the first-party prompt');
    await click('.empty-state .anvil-role-btn button', 'Start a party');
    const box = await until(() => $('.new-party input'), 'new party dialog');
    type(box, 'Flow Party');
    await click('.new-party .anvil-role-pb-chip button', 'Office party');
    $('.new-party input[type=checkbox]').click();
    await click('.new-party .anvil-role-btn-primary button');
    await until(() => /^#room\//.test(location.hash) && window.UI_READY && $('.rm-invite svg'), 'room', 40000);
    const room = location.hash, code = $('.anvil-role-rm-code').textContent.trim();
    ok(/^[A-Z2-9]{4,8}$/.test(code), 'party: a room with a QR code and code ' + code);

    // ---- a guest posts from the party booth; the host approves; the wall shows it
    await page('#join/' + code, () => vis($('.anvil-role-bt-pill')), 'party booth');
    ok(/Flow Party/.test($('.anvil-role-bt-pill').textContent), 'party booth: shows the party name');
    await until(() => !vis($('.bt-nocam')), 'camera', 20000);
    await shoot('party photo');
    await click('.bt-result .anvil-role-btn button', 'Post to the party wall');
    await until(() => byTextLike('.bt-result .anvil-role-btn button', /Sent to the host/), 'posted', 30000);
    ok(true, 'party booth: Post sends it to the host first (approve on)');
    await page(room, () => $('.rm-invite svg'), 'room again');
    await until(() => $$('.rs').length === 1 && /Waiting/.test($('.rs-status').textContent), 'one waiting photo');
    ok(true, 'room: the photo waits for the host');
    await click('.rs .anvil-role-btn button', 'Show');
    await until(() => /On the wall/.test(($('.rs-status') || {}).textContent || '') || /No photos|Nothing waiting/.test(document.body.textContent), 'approved', 20000);
    ok(true, 'room: Show puts it on the wall');
    await page('#wall/' + code, () => $$('.wt').length === 1, 'the party wall');
    ok(true, 'wall: the approved photo is on the live wall');

    // ---- settings, then delete the party
    await page(room, () => $('.rm-invite svg'), 'room for settings');
    type($('.rm-settings input[type=text]'), 'Flow Party Renamed');
    await click('.rm-settings .anvil-role-btn-primary button', 'Save settings');
    await until(() => /Flow Party Renamed/.test($('.anvil-role-page-title').textContent), 'renamed');
    ok(true, 'room: settings save');
    await click('.rm-danger .anvil-role-btn button');
    await click('.anvil-modal-content button', 'Delete the party');
    await until(() => location.hash === '#home' && window.UI_READY && vis($('.empty-state')), 'party gone', 30000);
    ok(true, 'room: deleting the party goes back to an empty list');

    // ---- profile, light / dark, sign out
    await page('#profile', () => $('.pf-grid'), 'profile');
    type($('.pf-grid input'), 'Flow Tester Two');
    await click('.pf-grid .anvil-role-btn-primary button', 'Save');
    await until(() => /Flow Tester Two/.test($('.pf-head').textContent), 'name saved');
    ok(true, 'profile: name saved');
    await click('.anvil-role-avatar button');
    await click('.ui-menu .ui-seg button', 'Dark');
    ok(document.documentElement.classList.contains('ui-dark'), 'menu: Dark switches the theme');
    await click('.ui-menu .ui-seg button', 'Auto');
    await click('.ui-menu button', 'Sign out');
    await until(() => location.hash === '#landing' && window.UI_READY && $('.ui-header .ui-btn.primary'), 'signed out');
    ok(true, 'sign out: back to the landing page as a visitor');

    say('PASSED');
    return { ok: true, log: log };
  } catch (e) {
    say(String(e && e.message || e));
    return { ok: false, log: log };
  }
})();

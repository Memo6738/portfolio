/* Compléments : terminal interactif, progression de l'atelier. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = sel => { const el = $(sel); if (el) el.scrollIntoView({ behavior: calm ? 'instant' : 'smooth' }); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* 2. Terminal : un clin d'œil d'informaticien, qui sert aussi à naviguer */
  const T = document.createElement('div'); T.className = 'term'; T.hidden = true;
  T.setAttribute('role', 'dialog'); T.setAttribute('aria-label', 'Terminal MCA');
  T.innerHTML = '<div class="term-bar mono"><span>mca@portfolio : ~</span><button type="button" class="term-x">Fermer ×</button></div><div class="term-out mono" aria-live="polite"></div><label class="term-in mono"><span>mca@portfolio:~$</span><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="Commande"></label>';
  document.body.append(T);
  const out = T.querySelector('.term-out'), input = T.querySelector('input');
  const print = (html, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; out.append(d); out.scrollTop = out.scrollHeight; };
  const sleep = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
  const cmd = c => `<button type="button" class="tc" data-cmd="${c}">${c}</button>`;
  const FORMA = [['ChatGPT', 'chatgpt'], ['Claude', 'claude'], ['Gemini', 'gemini'], ['Mistral', 'mistral'], ['Perplexity', 'perplexity'], ['Copilot', 'copilot'], ['n8n', 'n8n']];
  const C = {
    aide: ['la liste des commandes', () => print(Object.entries(C).filter(([, v]) => v[0]).map(([k, v]) => cmd(k) + ' '.repeat(Math.max(1, 13 - k.length)) + '<span class="d">' + v[0] + '</span>').join('\n'))],
    qui: ['qui je suis', () => print('<b>Mehmet Can Aslan</b>\nFormateur IA et technicien informatique en Alsace.\nAlternant chez Netz Informatique (Haguenau), freelance depuis 2022.')],
    competences: ['ce que je sais faire', () => print([
      ['IA', 'ChatGPT, Claude, Gemini, Mistral, Perplexity, Copilot'],
      ['Automatisation', 'n8n : déclencheurs, données, conditions, validation humaine'],
      ['Réseau', 'routeur, commutateur, Wi-Fi, serveur, postes, caméras IP'],
      ['Web', 'sites vitrines, identité visuelle, réseaux sociaux'],
      ['Formation', 'ateliers concrets, adaptés à votre métier et à votre niveau'],
    ].map(([a, b]) => '<span class="k">' + a.padEnd(16) + '</span>' + b).join('\n'))],
    formations: ['les 7 formations IA', () => print(FORMA.map(([n, s]) => `<a href="formations/${s}/">${n}</a>`).join('  ·  ') + '\n<span class="d">Cliquez sur un nom, ou voyez le</span> ' + cmd('radar'))],
    radar: ['aller au radar des formations', () => { close(); document.querySelector('a[href="#formations"]').click(); }],
    services: ['mes 5 services', () => print(['s1', 's2', 's3', 's4', 's5'].map((id, i) => { const h = $('#' + id + ' h3'); return `<button type="button" class="tc" data-go="#${id}">0${i + 1}  ${esc(h ? h.textContent.trim() : id)}</button>`; }).join('\n'))],
    panne: ['un défi : trouver une panne réseau', () => { close(); go('#reseau'); setTimeout(() => $('#fault:not(:disabled)')?.click(), calm ? 0 : 1800); }],
    atelier: ['l\'atelier interactif (3 exercices)', () => { close(); $('[data-lab="prompt"]')?.click(); }],
    ping: ['ping &lt;hôte&gt; (simulation)', async a => {
      const h = esc(a[0] || 'mca.local'); print(`PING ${h} : 32 octets de données`);
      for (let i = 0; i < 4; i++) { await sleep(420); print(`Réponse de ${h} : octets=32 temps=${Math.round(8 + Math.random() * 14)} ms TTL=${a[0] ? 117 : 128}`); }
      print('<span class="o">4 paquets envoyés, 4 reçus, 0 % de perte.</span>');
    }],
    contact: ['me joindre', () => print('<a href="tel:+33660827913">06 60 82 79 13</a>\n<a href="https://www.linkedin.com/in/mehmet-can-aslan-993233348" target="_blank" rel="noopener">LinkedIn</a>\n<span class="d">ou</span> ' + cmd('devis'))],
    devis: ['demander un devis', () => { close(); go('#contact'); }],
    cv: ['mon CV (PDF)', () => { window.open('cv.pdf', '_blank', 'noopener'); print('CV ouvert dans un nouvel onglet.'); }],
    clear: ['effacer l\'écran', () => { out.innerHTML = ''; }],
    exit: ['fermer le terminal', () => close()],
    date: ['', () => print(new Date().toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' }))],
  };
  const ALIAS = { help: 'aide', '?': 'aide', whoami: 'qui', skills: 'competences', cls: 'clear', quit: 'exit', quitter: 'exit', fermer: 'exit', diag: 'panne', formation: 'formations', service: 'services' };
  const ROUTE = [
    [/automat|n8n|workflow|factur|t[aâ]che|r[ée]p[ée]t/, 'Automatisation : je relie vos outils avec n8n, et je vous apprends à garder le contrôle.', ['services', 'atelier']],
    [/chatgpt|claude|gemini|mistral|perplexity|copilot|\bia\b|prompt|consigne|former|formation|apprendre/, 'Formation IA : des ateliers concrets, adaptés à votre métier.', ['formations', 'atelier']],
    [/wi-?fi|r[ée]seau|internet|cam[ée]ra|serveur|routeur|\bbox\b|panne|lent|connexion/, 'Réseau et dépannage : installation, sécurisation, diagnostic.', ['panne', 'contact']],
    [/site|web|instagram|facebook|linkedin|tiktok|logo|r[ée]seaux sociaux/, 'Web et réseaux sociaux : site vitrine, identité visuelle, présence en ligne.', ['services', 'contact']],
    [/prix|tarif|co[uû]t|combien|devis/, 'Tarifs sur devis, selon votre besoin.', ['devis', 'contact']],
  ];
  const hist = []; let hi = 0, busy = false;
  async function run(raw) {
    const line = raw.trim(); print('<span class="p">mca@portfolio:~$</span> ' + esc(line), 'echo'); if (!line) return;
    hist.push(line); hi = hist.length;
    const [c0, ...args] = line.split(/\s+/), low = c0.toLowerCase(), c = ALIAS[low] || low.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (Object.hasOwn(C,c)) { busy = true; try { await C[c][1](args); } finally { busy = false; } return; }
    if (c === 'sudo') return print('Permission refusée : les droits d\'administrateur se méritent. Je peux vous y former → ' + cmd('contact'));
    if (/^(rm|del|format|shutdown)$/.test(c)) return print('Bien essayé. Ici, rien ne sera supprimé.');
    if (/^(bonjour|salut|hello|coucou|hey)$/.test(c)) return print('Bonjour ! Tapez ' + cmd('aide') + ', ou décrivez votre besoin en une phrase.');
    if (c === 'echo') return print(esc(args.join(' ')));
    const r = ROUTE.find(([re]) => re.test(line.toLowerCase()));
    if (r) return print(r[1] + '\n<span class="d">Pour aller plus loin :</span> ' + r[2].map(cmd).join(' '));
    print('Commande inconnue : « ' + esc(c0) + ' ». Tapez ' + cmd('aide') + '.', 'err');
  }
  let opener = null, booted = false;
  function openT() {
    if (!T.hidden) return input.focus();
    opener = document.activeElement; T.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => T.classList.add('on')));
    if (!booted) { booted = true; print('MCA shell 1.0 · simulation, rien n\'est envoyé', 'd'); print('Tapez ' + cmd('aide') + ', ou décrivez votre besoin en une phrase.'); }
    setTimeout(() => input.focus({ preventScroll: true }), 80);
  }
  function close() {
    if (T.hidden) return; T.classList.remove('on'); document.documentElement.classList.remove('term-hover');
    setTimeout(() => { T.hidden = true; }, calm ? 0 : 330); opener?.focus?.({ preventScroll: true });
  }
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { if (busy) return; const v = input.value; input.value = ''; run(v); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) input.value = hist[--hi]; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; }
    else if (e.key === 'Tab') { e.preventDefault(); const v = input.value.trim().toLowerCase(), m = v ? Object.keys(C).filter(k => k.startsWith(v)) : []; if (m.length === 1) input.value = m[0] + ' '; else if (m.length) print(m.map(cmd).join('  ')); }
  });
  T.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  T.addEventListener('click', e => {
    const b = e.target.closest('[data-cmd]'); if (b) { run(b.dataset.cmd); return input.focus({ preventScroll: true }); }
    const g = e.target.closest('[data-go]'); if (g) {
      close();
      if(/^#s[1-5]$/.test(g.dataset.go)){
        $(g.dataset.go+' h3 button').click();
        return go('#services');
      }
      return go(g.dataset.go);
    }
    if (!e.target.closest('a, button') && getSelection().isCollapsed) input.focus({ preventScroll: true });
  });
  T.addEventListener('pointerenter', () => document.documentElement.classList.add('term-hover'));
  T.addEventListener('pointerleave', () => document.documentElement.classList.remove('term-hover'));
  T.querySelector('.term-x').onclick = close;
  addEventListener('keydown', e => { if ((e.key === '²' || e.key === '`') && !e.target.closest('input, textarea, select, [contenteditable]')) { e.preventDefault(); T.hidden ? openT() : close(); } });
  const tb = document.createElement('button'); tb.type = 'button'; tb.className = 'term-open'; tb.dataset.cur = 'Ouvrir';
  tb.setAttribute('aria-label', 'Ouvrir le terminal (touche ²)'); tb.innerHTML = '<b>&gt;_</b><span>Terminal</span>';
  tb.onclick = () => (T.hidden ? openT() : close());
  const mobileBar=matchMedia('(max-width:820px)');
  function placeTerminal(){
    if(mobileBar.matches)$('#menu').append(tb);
    else $('#snd').before(tb);
  }
  mobileBar.addEventListener('change',placeTerminal);
  placeTerminal();

  /* 3. Atelier : les notions acquises se comptent, et la mini-formation se termine par un bilan */
  const dlg = $('.xp-dialog');
  if (dlg) {
    const got = new Set(), score = document.createElement('span'); score.className = 'xp-score'; score.textContent = 'Exercices terminés 0/3';
    dlg.querySelector('.xp-top')?.firstElementChild?.after(score);
    const done = document.createElement('div'); done.className = 'xp-done'; done.hidden = true; done.setAttribute('role', 'status');
    done.innerHTML = '<b>Vous avez terminé les trois exercices.</b><span>Vous avez précisé une consigne, isolé une panne et testé une automatisation. On peut travailler ensemble sur vos propres cas.</span>';
    dlg.querySelector('.xp-bottom')?.before(done);
    const check = () => {
      if (dlg.querySelectorAll('.xp-chip[aria-pressed="true"]').length === 4) got.add('prompt');
      if (dlg.querySelector('#xp-camera.active')) got.add('network');
      const st = [...dlg.querySelectorAll('.xp-step')]; if (st.length && st.every(s => s.classList.contains('done'))) got.add('workflow');
      got.forEach(m => { const t = dlg.querySelector('#xp-tab-' + m); if (t && !t.classList.contains('xp-got')) t.classList.add('xp-got'); });
      const txt = 'Exercices terminés ' + got.size + '/3'; if (score.textContent !== txt) score.textContent = txt;
      if (got.size === 3 && done.hidden) { done.hidden = false; if (window.MCA?.sfx?.on) MCA.sfx.ping(2, 1); }
    };
    new MutationObserver(check).observe(dlg, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'class'] });
  }
})();

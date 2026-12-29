// Searchable dropdown on top of a normal <select>.
// The <select> stays in the page (hidden) and keeps holding the options and the value, so all code
// that reads or sets select.value, replaces its options or listens to onchange works as before.
//
//   Picker.enhance(select, { placeholder, search, empty, describe(value) -> {title, meta, keys} })
(function () {
  'use strict';
  var ICON = {
    search: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.8 3.8"/></svg>',
    chev: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5.5 8 4.5 4.5L14.5 8"/></svg>',
    check: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.6 3.6 7.4-8"/></svg>',
    clear: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8"/></svg>'
  };
  var valueProp = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  var seq = 0, openPicker = null;

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }

  // Ignore case, Hebrew vowel marks and quote marks (so חו"ל, חו״ל and חול all match).
  // map[i] is the position in the original text of character i of the folded text.
  function fold(s) {
    var out = '', map = [];
    for (var i = 0; i < s.length; i++) {
      var c = s[i].toLowerCase();
      if (/[\u0591-\u05C7"'\u05F3\u05F4\u2018\u2019\u201C\u201D]/.test(c)) continue;
      for (var j = 0; j < c.length; j++) { out += c[j]; map.push(i); }
    }
    return { text: out, map: map };
  }
  function words(q) { return fold(q).text.split(/\s+/).filter(Boolean); }

  // Append text to a node, wrapping the matched parts in <mark>.
  function addMarked(node, text, terms) {
    var f = fold(text), hit = [];
    terms.forEach(function (t) {
      for (var p = f.text.indexOf(t); p >= 0; p = f.text.indexOf(t, p + t.length))
        for (var k = f.map[p]; k <= f.map[p + t.length - 1]; k++) hit[k] = true;
    });
    for (var i = 0; i < text.length;) {
      var on = !!hit[i], j = i;
      while (j < text.length && !!hit[j] === on) j++;
      var part = document.createTextNode(text.slice(i, j));
      if (on) { var m = el('mark'); m.appendChild(part); node.appendChild(m); } else node.appendChild(part);
      i = j;
    }
  }

  function enhance(select, opt) {
    var id = 'pk' + (++seq), label = select.closest('label');
    var name = label ? label.firstChild.textContent.trim() : '';
    var active = -1, shown = [];

    var btn = el('button', 'pk-btn', '<span class="pk-val"></span>' + ICON.chev);
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    select.parentNode.insertBefore(btn, select);
    select.hidden = true;

    // The panel lives in <body>, not inside the <label>, where every click would re-trigger the button.
    var pop = el('div', 'pk-pop');
    pop.hidden = true;
    var bar = el('div', 'pk-bar', ICON.search);
    var input = el('input');
    input.type = 'text';
    input.placeholder = opt.search;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('enterkeyhint', 'done');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', id);
    input.setAttribute('aria-label', opt.search);
    var clear = el('button', 'pk-clear', ICON.clear);
    clear.type = 'button';
    clear.tabIndex = -1;
    clear.setAttribute('aria-label', 'ניקוי החיפוש');
    bar.appendChild(input); bar.appendChild(clear);
    var list = el('div', 'pk-list');
    list.id = id;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', name);
    var foot = el('div', 'pk-foot');
    foot.setAttribute('role', 'status');
    pop.appendChild(bar); pop.appendChild(list); pop.appendChild(foot);
    document.body.appendChild(pop);

    function sync() {
      var o = select.options[select.selectedIndex], text = o ? o.textContent : opt.placeholder;
      btn.firstChild.textContent = text;
      btn.title = o ? text : '';
      btn.classList.toggle('pk-none', !o || !o.value);
      btn.setAttribute('aria-label', name + ': ' + text);
    }

    function setActive(i, scroll) {
      if (shown[active]) shown[active].row.classList.remove('pk-on');
      active = i;
      var it = shown[i];
      if (!it) { input.removeAttribute('aria-activedescendant'); return; }
      it.row.classList.add('pk-on');
      input.setAttribute('aria-activedescendant', it.row.id);
      if (scroll) {
        var r = it.row, top = r.offsetTop, bottom = top + r.offsetHeight;
        if (top < list.scrollTop + 6) list.scrollTop = top - 6;
        else if (bottom > list.scrollTop + list.clientHeight - 6) list.scrollTop = bottom - list.clientHeight + 6;
      }
    }

    function draw(keep) {
      var terms = words(input.value), total = 0;
      list.textContent = ''; shown = []; active = -1;
      Array.prototype.forEach.call(select.options, function (o, n) {
        var d = (o.value && opt.describe && opt.describe(o.value)) || { title: o.textContent };
        if (o.value) total++;
        var hay = fold([d.title, d.meta || '', d.keys || ''].join(' ')).text;
        if (!terms.every(function (t) { return hay.indexOf(t) >= 0; })) return;
        var row = el('div', 'pk-opt' + (o.value ? '' : ' pk-gen')), txt = el('span', 'pk-txt'), t = el('span', 'pk-title');
        row.id = id + '-' + n;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', String(o.selected));
        addMarked(t, d.title, terms);
        txt.appendChild(t);
        if (d.meta) { var m = el('span', 'pk-meta'); addMarked(m, d.meta, terms); txt.appendChild(m); }
        row.appendChild(txt);
        row.insertAdjacentHTML('beforeend', ICON.check);
        var i = shown.length;
        row.addEventListener('mousemove', function () { if (active !== i) setActive(i); });
        row.addEventListener('click', function () { pick(o.value); });
        list.appendChild(row);
        shown.push({ value: o.value, row: row });
      });
      if (!shown.length) {
        var none = el('div', 'pk-empty');
        none.textContent = terms.length ? 'לא נמצאו תוצאות עבור "' + input.value.trim() + '"' : opt.empty;
        list.appendChild(none);
      }
      clear.hidden = !input.value;
      var found = shown.filter(function (s) { return s.value; }).length;
      foot.textContent = terms.length ? found + ' מתוך ' + total : total + ' ברשימה';
      foot.hidden = !total;
      var want = keep === undefined ? (terms.length ? null : select.value) : keep, at = 0;
      shown.forEach(function (s, i) { if (s.value === want) at = i; });
      setActive(shown.length ? at : -1, true);
    }

    function place() {
      var r = btn.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      var w = Math.min(Math.max(r.width, 300), vw - 16);
      pop.style.width = w + 'px';
      // Line up with the right edge (RTL), but stay on the screen.
      pop.style.left = Math.min(Math.max(r.right - w, 8), vw - w - 8) + window.scrollX + 'px';
      pop.style.top = r.bottom + 6 + window.scrollY + 'px';
    }
    function touch() { return !!window.matchMedia && matchMedia('(pointer:coarse)').matches; }

    function open(q) {
      if (btn.disabled || !pop.hidden) return;
      if (openPicker) openPicker.close();
      openPicker = api;
      pop.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      input.value = q || '';
      draw();
      place();
      // Make room under the field, but keep it below the page tabs: for the whole panel, and on phones also for the on-screen keyboard.
      var top = btn.getBoundingClientRect().top, over = pop.getBoundingClientRect().bottom + 12 - window.innerHeight;
      if (touch()) window.scrollBy(0, top - 84);
      else if (over > 0) window.scrollBy(0, Math.min(over, top - 66));
      input.focus({ preventScroll: true });
    }
    function close(refocus) {
      if (pop.hidden) return;
      pop.hidden = true;
      openPicker = null;
      btn.setAttribute('aria-expanded', 'false');
      if (refocus) btn.focus({ preventScroll: true });
    }
    function pick(v) {
      var changed = select.value !== v;
      select.value = v;
      close(true);
      if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
    }

    btn.addEventListener('click', function () { if (pop.hidden) open(); else close(true); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
      else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open(e.key); }
    });
    input.addEventListener('input', function () { draw(); });
    input.addEventListener('keydown', function (e) {
      if (e.isComposing) return;
      var n = shown.length;
      if (e.key === 'ArrowDown') { e.preventDefault(); if (n) setActive((active + 1) % n, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (n) setActive((active - 1 + n) % n, true); }
      else if (e.key === 'Enter') { e.preventDefault(); if (shown[active]) pick(shown[active].value); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(true); // focus returns to the field, then Tab moves on from it
    });
    clear.addEventListener('click', function () { input.value = ''; draw(); input.focus(); });
    // Keep the cursor in the search box while clicking inside the panel.
    pop.addEventListener('mousedown', function (e) { if (e.target !== input) e.preventDefault(); });

    // Setting select.value from code fires no event, so watch it here to keep the button text right.
    Object.defineProperty(select, 'value', {
      configurable: true,
      get: function () { return valueProp.get.call(select); },
      set: function (v) { valueProp.set.call(select, v); sync(); }
    });
    select.addEventListener('change', sync);
    new MutationObserver(function () {
      btn.disabled = select.disabled;
      sync();
      if (pop.hidden) return;
      if (select.disabled) { close(); return; }
      var y = list.scrollTop, cur = shown[active] && shown[active].value;
      draw(cur); // live update from another user: keep the search and the position
      list.scrollTop = y;
      place();
    }).observe(select, { childList: true, attributes: true, attributeFilter: ['disabled'] });

    var api = {
      close: close, place: place,
      holds: function (t) { return pop.contains(t) || (label || btn).contains(t); }
    };
    btn.disabled = select.disabled;
    sync();
    return api;
  }

  document.addEventListener('pointerdown', function (e) { if (openPicker && !openPicker.holds(e.target)) openPicker.close(); });
  window.addEventListener('resize', function () { if (openPicker) openPicker.place(); });

  window.Picker = { enhance: enhance };
})();

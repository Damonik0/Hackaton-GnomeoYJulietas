(function () {
  const books = window.BIBLIOLIBRE_BOOKS || [];
  const params = new URLSearchParams(window.location.search);
  const bookId = params.get('book') || books[0]?.id;
  const fromUpload = params.get('from') === 'upload';
  const course = params.get('course');
  const book = books.find(b => b.id === bookId) || books[0];

  const titleEl = document.getElementById('libro-titulo');
  const metaEl = document.getElementById('libro-meta');
  const contentEl = document.getElementById('contenido-lectura');
  const tocEl = document.getElementById('toc-lista');
  const beforeEl = document.getElementById('vista-antes');
  const viewLabel = document.getElementById('vista-actual');
  const searchInput = document.getElementById('buscar-texto');
  const searchStatus = document.getElementById('estado-busqueda');
  const bookmarkList = document.getElementById('lista-marcadores');
  const noBookmarks = document.getElementById('sin-marcadores');
  const voiceStatus = document.getElementById('estado-voz');
  const epubStatus = document.getElementById('estado-epub');

  const state = {
    view: 'despues',
    bookmarks: [],
    utterance: null,
    speaking: false,
    paused: false,
    chunks: [],
    chunkIndex: 0,
    activeHeadingId: null
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function setStatus(el, msg, type) {
    if (!el) return;
    el.textContent = msg;
    el.dataset.type = type || '';
  }

  function renderMeta() {
    titleEl.textContent = book.title;
    document.title = `BiblioLibre — ${book.title}`;
    const bits = [book.author, book.career, book.course, book.format];
    if (book.processedAt) bits.push(`Procesado: ${book.processedAt}`);
    if (fromUpload) bits.push('Origen: carga simulada bajo demanda');
    if (course) bits.push(`Asignatura indicada: ${course}`);
    metaEl.textContent = bits.join(' · ');
  }

  function renderTOC() {
    tocEl.innerHTML = '';
    book.sections.forEach(sec => {
      const li = document.createElement('li');
      li.className = sec.level === 3 ? 'toc-l3' : sec.level === 2 ? 'toc-l2' : '';
      const a = document.createElement('a');
      a.href = `#${sec.id}`;
      a.textContent = sec.title;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.getElementById(sec.id);
        if (target) {
          target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
          target.focus({ preventScroll: true });
          state.activeHeadingId = sec.id;
          markCurrentToc(sec.id);
          history.replaceState(null, '', `#${sec.id}`);
        }
      });
      li.appendChild(a);
      tocEl.appendChild(li);
    });
  }

  function markCurrentToc(id) {
    tocEl.querySelectorAll('a').forEach(a => {
      const active = a.getAttribute('href') === `#${id}`;
      if (active) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  function renderContent() {
    const parts = [];
    parts.push(`<p class="help-text"><strong>Instrucciones:</strong> Usa el índice para saltar por secciones. Los enlaces de nota al pie llevan a la nota y permiten volver al punto de lectura.</p>`);

    book.sections.forEach(sec => {
      const tag = sec.level === 3 ? 'h3' : 'h2';
      parts.push(`<section aria-labelledby="${sec.id}">`);
      parts.push(`<${tag} id="${sec.id}" tabindex="-1">${escapeHtml(sec.title)}</${tag}>`);

      (sec.paragraphs || []).forEach((p, idx) => {
        let text = escapeHtml(p);
        if (sec.noteRef && idx === (sec.paragraphs.length - 1)) {
          const n = sec.noteRef;
          text += ` <sup><a class="footnote-ref" href="#${n.id}" id="ref-${n.id}" aria-label="Nota al pie ${n.label}">[${n.label}]</a></sup>`;
        }
        parts.push(`<p>${text}</p>`);
      });

      if (sec.list) {
        parts.push('<ul>');
        sec.list.forEach(item => parts.push(`<li>${escapeHtml(item)}</li>`));
        parts.push('</ul>');
      }

      if (sec.table) {
        const t = sec.table;
        parts.push('<table>');
        parts.push(`<caption>${escapeHtml(t.caption)}</caption>`);
        parts.push('<thead><tr>');
        t.headers.forEach(h => parts.push(`<th scope="col">${escapeHtml(h)}</th>`));
        parts.push('</tr></thead><tbody>');
        t.rows.forEach(row => {
          parts.push('<tr>');
          row.forEach((cell, i) => {
            const cellTag = i === 0 ? 'th scope="row"' : 'td';
            const close = i === 0 ? 'th' : 'td';
            parts.push(`<${cellTag}>${escapeHtml(cell)}</${close}>`);
          });
          parts.push('</tr>');
        });
        parts.push('</tbody></table>');
      }

      if (sec.noteRef) {
        const n = sec.noteRef;
        parts.push(`
          <aside class="footnote" id="${n.id}" aria-label="Nota al pie ${n.label}">
            <p><strong>Nota ${escapeHtml(n.label)}.</strong> ${escapeHtml(n.text)}</p>
            <p><a class="footnote-back" href="#ref-${n.id}">Volver al punto de lectura</a></p>
          </aside>
        `);
      }

      parts.push('</section>');
    });

    contentEl.innerHTML = parts.join('\n');
  }

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // Vista antes/después
  function setView(view) {
    state.view = view;
    const isAfter = view === 'despues';
    contentEl.hidden = !isAfter;
    beforeEl.hidden = isAfter;
    viewLabel.textContent = isAfter ? 'Vista: Después (accesible)' : 'Vista: Antes (escaneado)';
    viewLabel.className = isAfter ? 'badge badge-ok' : 'badge badge-sim';
    if (isAfter) contentEl.focus({ preventScroll: true });
  }

  document.querySelectorAll('input[name="vista"]').forEach(r => {
    r.addEventListener('change', (e) => setView(e.target.value));
  });

  // Búsqueda exacta con resaltado simple
  function clearHighlights() {
    contentEl.querySelectorAll('mark.reading-highlight').forEach(mark => {
      const text = document.createTextNode(mark.textContent);
      mark.replaceWith(text);
    });
    contentEl.normalize();
  }

  function highlightTerm(term) {
    stopSpeech(true); // evitar referencias a nodos obsoletos
    clearHighlights();
    if (!term) {
      setStatus(searchStatus, 'Búsqueda limpiada.', '');
      return;
    }

    const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.toLowerCase().includes(term.toLowerCase())) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest('script,style,mark')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let count = 0;

    nodes.forEach(node => {
      const text = node.nodeValue;
      const lower = text.toLowerCase();
      const needle = term.toLowerCase();
      let idx = 0;
      let cursor = 0;
      let localMatches = 0;
      const frag = document.createDocumentFragment();

      while ((idx = lower.indexOf(needle, cursor)) !== -1) {
        if (idx > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, idx)));
        const mark = document.createElement('mark');
        mark.className = 'reading-highlight';
        mark.textContent = text.slice(idx, idx + term.length);
        frag.appendChild(mark);
        count++;
        localMatches++;
        cursor = idx + term.length;
      }
      if (localMatches > 0) {
        if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
        node.replaceWith(frag);
      }
    });

    if (count) {
      setStatus(searchStatus, `Se encontraron ${count} coincidencia(s) para "${term}".`, 'ok');
      const first = contentEl.querySelector('mark.reading-highlight');
      if (first) first.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    } else {
      setStatus(searchStatus, `No se encontraron coincidencias para "${term}".`, 'error');
    }
  }

  document.getElementById('btn-buscar').addEventListener('click', () => {
    if (state.view !== 'despues') setView('despues');
    highlightTerm(searchInput.value.trim());
  });
  document.getElementById('btn-limpiar-busqueda').addEventListener('click', () => {
    searchInput.value = '';
    clearHighlights();
    setStatus(searchStatus, 'Búsqueda limpiada.', '');
    searchInput.focus();
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('btn-buscar').click();
    }
  });

  // Marcadores
  function loadBookmarks() {
    try {
      const raw = localStorage.getItem(`bibliolibre-bookmarks-${book.id}`);
      state.bookmarks = raw ? JSON.parse(raw) : [];
    } catch { state.bookmarks = []; }
  }
  function saveBookmarks() {
    try { localStorage.setItem(`bibliolibre-bookmarks-${book.id}`, JSON.stringify(state.bookmarks)); } catch {}
  }
  function renderBookmarks() {
    bookmarkList.innerHTML = '';
    if (!state.bookmarks.length) {
      bookmarkList.appendChild(noBookmarks);
      noBookmarks.hidden = false;
      return;
    }
    noBookmarks.hidden = true;
    state.bookmarks.forEach((bm, i) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `${i + 1}. ${bm.label}`;
      btn.addEventListener('click', () => {
        const target = document.getElementById(bm.id);
        if (target) {
          target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
          target.focus({ preventScroll: true });
        }
      });
      li.appendChild(btn);
      bookmarkList.appendChild(li);
    });
  }
  function addBookmark() {
    const current = state.activeHeadingId || book.sections[0]?.id;
    const sec = book.sections.find(s => s.id === current) || book.sections[0];
    if (!sec) return;
    const exists = state.bookmarks.some(b => b.id === sec.id);
    if (exists) {
      setStatus(searchStatus, `El marcador para "${sec.title}" ya existe.`, '');
      return;
    }
    state.bookmarks.push({ id: sec.id, label: sec.title });
    saveBookmarks();
    renderBookmarks();
    setStatus(searchStatus, `Marcador agregado: ${sec.title}.`, 'ok');
  }
  document.getElementById('btn-marcador').addEventListener('click', addBookmark);

  // Seguimiento de sección activa para marcador
  const headingObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        state.activeHeadingId = entry.target.id;
        markCurrentToc(entry.target.id);
      }
    });
  }, { rootMargin: '-20% 0px -70% 0px', threshold: 0 });
  function observeHeadings() {
    contentEl.querySelectorAll('h2[id],h3[id]').forEach(h => headingObserver.observe(h));
  }

  // Voz (Web Speech API)
  const speechSupported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const btnRead = document.getElementById('btn-leer');
  const btnPause = document.getElementById('btn-pausar');
  const btnStop = document.getElementById('btn-detener');
  const rateInput = document.getElementById('velocidad-voz');
  const rateValue = document.getElementById('velocidad-valor');
  const modeSelect = document.getElementById('modo-lectura');

  function getChunks() {
    const mode = modeSelect.value;
    const nodes = contentEl.querySelectorAll('h2, h3, p, li, th, td, caption');
    const chunks = [];
    nodes.forEach(node => {
      const text = node.textContent.replace(/\s+/g, ' ').trim();
      if (!text) return;
      if (mode === 'oracion') {
        const parts = text.match(/[^.!?]+[.!?]?/g) || [text];
        parts.map(s => s.trim()).filter(Boolean).forEach(s => chunks.push({ text: s, node }));
      } else {
        chunks.push({ text, node });
      }
    });
    return chunks;
  }

  function clearSpeaking() {
    contentEl.querySelectorAll('.speaking').forEach(n => n.classList.remove('speaking'));
  }

  function updateVoiceButtons() {
    btnRead.disabled = !speechSupported || state.speaking;
    btnPause.disabled = !speechSupported || !state.speaking;
    btnStop.disabled = !speechSupported || (!state.speaking && !state.paused);
    btnPause.textContent = state.paused ? 'Reanudar' : 'Pausar';
  }

  function stopSpeech(silent) {
    if (speechSupported) window.speechSynthesis.cancel();
    state.speaking = false;
    state.paused = false;
    state.chunkIndex = 0;
    clearSpeaking();
    updateVoiceButtons();
    if (!silent) setStatus(voiceStatus, 'Lectura detenida.', '');
  }

  function speakNext() {
    if (!state.speaking || state.chunkIndex >= state.chunks.length) {
      stopSpeech(true);
      setStatus(voiceStatus, 'Lectura finalizada.', 'ok');
      return;
    }
    const chunk = state.chunks[state.chunkIndex];
    clearSpeaking();
    chunk.node.classList.add('speaking');
    chunk.node.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });

    const u = new SpeechSynthesisUtterance(chunk.text);
    u.lang = 'es-CL';
    u.rate = parseFloat(rateInput.value || '1');
    u.onend = () => {
      state.chunkIndex += 1;
      if (state.speaking) speakNext();
    };
    u.onerror = () => {
      stopSpeech(true);
      setStatus(voiceStatus, 'No se pudo reproducir la voz en este navegador.', 'error');
    };
    state.utterance = u;
    window.speechSynthesis.speak(u);
  }

  function startSpeech() {
    if (!speechSupported) {
      setStatus(voiceStatus, 'Este navegador no soporta Web Speech API. Puedes usar NVDA/VoiceOver para leer el contenido semántico.', 'error');
      return;
    }
    if (state.view !== 'despues') setView('despues');
    stopSpeech(true);
    state.chunks = getChunks();
    if (!state.chunks.length) {
      setStatus(voiceStatus, 'No hay contenido para leer.', 'error');
      return;
    }
    state.speaking = true;
    state.paused = false;
    state.chunkIndex = 0;
    updateVoiceButtons();
    setStatus(voiceStatus, `Leyendo en modo ${modeSelect.value} a ${rateInput.value}x.`, 'ok');
    speakNext();
  }

  btnRead.addEventListener('click', startSpeech);
  btnPause.addEventListener('click', () => {
    if (!speechSupported || !state.speaking) return;
    if (state.paused) {
      window.speechSynthesis.resume();
      state.paused = false;
      setStatus(voiceStatus, 'Lectura reanudada.', 'ok');
    } else {
      window.speechSynthesis.pause();
      state.paused = true;
      setStatus(voiceStatus, 'Lectura en pausa.', '');
    }
    updateVoiceButtons();
  });
  btnStop.addEventListener('click', () => stopSpeech(false));
  rateInput.addEventListener('input', () => { rateValue.textContent = parseFloat(rateInput.value).toFixed(1); });
  if (!speechSupported) {
    setStatus(voiceStatus, 'Web Speech API no disponible. El contenido sigue siendo accesible para lectores de pantalla.', 'error');
  }

  // EPUB
  document.getElementById('btn-epub').addEventListener('click', () => {
    setStatus(epubStatus, 'Generando EPUB3...', '');
    try {
      const result = window.BiblioLibreEPUB.generate(book);
      setStatus(epubStatus, `EPUB generado: ${result.filename}.`, 'ok');
    } catch (e) {
      console.error(e);
      setStatus(epubStatus, 'No se pudo generar el EPUB en este navegador.', 'error');
    }
  });

  // Atajos de teclado
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const inInput = ['input', 'textarea', 'select'].includes(tag);
    if (e.ctrlKey && e.key.toLowerCase() === 'm') {
      e.preventDefault();
      addBookmark();
    }
    if (e.ctrlKey && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
    if (e.key === 'Escape' && !inInput) {
      stopSpeech(false);
    }
  });

  // Init
  renderMeta();
  renderTOC();
  renderContent();
  observeHeadings();
  loadBookmarks();
  renderBookmarks();
  updateVoiceButtons();
  if (book.sections[0]) markCurrentToc(book.sections[0].id);
  if (fromUpload) {
    setStatus(searchStatus, 'PDF procesado en modo demo. Revisa la vista accesible, notas al pie y descarga EPUB.', 'ok');
  }
})();

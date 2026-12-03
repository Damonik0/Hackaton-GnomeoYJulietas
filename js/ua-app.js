/* ua-app.js - logica de integracion bibliolibre en demo ua cloud
   comentarios en minusculas y sin tildes ni caracteres especiales */

(function () {
  'use strict';

  var books = window.BIBLIOLIBRE_BOOKS || [];
  var cache = window.BIBLIOLIBRE_CACHE || [];

  // elementos principales
  var openBtn = document.getElementById('open-bibliolibre');
  var backdrop = document.getElementById('bibliolibre-modal');
  var dialog = document.getElementById('bibliolibre-dialog');
  var closeBtn = document.getElementById('close-bibliolibre');
  var lastFocus = null;

  // vistas
  var viewCatalog = document.getElementById('view-catalog');
  var viewReader = document.getElementById('view-reader');

  // catalogo
  var searchInput = document.getElementById('catalog-search');
  var bookList = document.getElementById('book-list');
  var catalogStatus = document.getElementById('catalog-status');
  var uploadForm = document.getElementById('upload-form');
  var pdfInput = document.getElementById('pdf-input');
  var uploadStatus = document.getElementById('upload-status');
  var cacheList = document.getElementById('cache-list');

  // lector
  var backToCatalog = document.getElementById('back-to-catalog');
  var readerTitle = document.getElementById('reader-title');
  var readerMeta = document.getElementById('reader-meta');
  var tocList = document.getElementById('toc-list');
  var rawPane = document.getElementById('raw-pane');
  var cleanPane = document.getElementById('clean-pane');
  var rawContent = document.getElementById('raw-content');
  var cleanContent = document.getElementById('clean-content');
  var btnViewRaw = document.getElementById('btn-view-raw');
  var btnViewClean = document.getElementById('btn-view-clean');
  var viewStatus = document.getElementById('view-status');

  // tts
  var btnSpeak = document.getElementById('btn-speak');
  var btnPause = document.getElementById('btn-pause');
  var btnStop = document.getElementById('btn-stop');
  var btnPrevSection = document.getElementById('btn-prev-section');
  var btnNextSection = document.getElementById('btn-next-section');
  var btnPrevBlock = document.getElementById('btn-prev-block');
  var btnNextBlock = document.getElementById('btn-next-block');
  var rateInput = document.getElementById('speech-rate');
  var rateValue = document.getElementById('rate-value');
  var ttsStatus = document.getElementById('tts-status');

  // busqueda lectora
  var readerSearch = document.getElementById('reader-search');
  var btnSearchText = document.getElementById('btn-search-text');
  var btnClearSearch = document.getElementById('btn-clear-search');
  var searchStatus = document.getElementById('search-status');

  // marcadores y descargas
  var btnBookmark = document.getElementById('btn-bookmark');
  var bookmarksList = document.getElementById('bookmarks-list');
  var bookmarkStatus = document.getElementById('bookmark-status');
  var btnEpub = document.getElementById('btn-download-epub');
  var btnTxt = document.getElementById('btn-download-txt');
  var downloadStatus = document.getElementById('download-status');

  var liveRegion = document.getElementById('bl-live');

  // control de voz al recorrer cuadritos con flechas o foco
  var lastSpokenKey = '';
  var lastSpokenTime = 0;

  var state = {
    currentBook: null,
    currentView: 'catalog',
    bookmarks: [],
    speech: {
      supported: !!(window.speechSynthesis && window.SpeechSynthesisUtterance),
      speaking: false,
      paused: false,
      utterance: null,
      blocks: [],
      index: 0
    },
    searchHits: [],
    searchIndex: -1
  };

  function announce(msg) {
    if (liveRegion) liveRegion.textContent = msg || '';
  }

  function setStatus(el, msg, type) {
    if (!el) return;
    el.textContent = msg || '';
    if (type) el.setAttribute('data-type', type);
    else el.removeAttribute('data-type');
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalize(str) {
    return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  // verifica si el modal bibliolibre esta actualmente abierto
  function isModalOpen() {
    return !!(backdrop && dialog && backdrop.getAttribute('aria-hidden') === 'false');
  }

  // obtiene los elementos enfocables visibles dentro del alcance indicado
  function getFocusable(container) {
    var root = container || document;
    return Array.prototype.slice.call(
      root.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) {
      if (el.offsetParent === null && container !== el) return false;
      var hiddenAncestor = el.closest('[aria-hidden="true"], [hidden]');
      if (hiddenAncestor && hiddenAncestor !== root) return false;
      return true;
    });
  }

  // obtiene los elementos enfocables visibles de la vista activa dentro del modal
  function getModalActiveFocusables() {
    if (!dialog) return [];
    var activeView = (state.currentView === 'reader') ? viewReader : viewCatalog;
    var headerClose = closeBtn ? [closeBtn] : [];
    var viewItems = activeView ? getFocusable(activeView) : [];
    var combined = headerClose.concat(viewItems);
    return combined.filter(function (el, pos) {
      return combined.indexOf(el) === pos;
    });
  }

  // lee en voz alta y anuncia el nombre o accion del elemento activo
  function speakTileLabel(el) {
    if (!el) return;

    // si el modal esta abierto, solo leer elementos que esten dentro del modal
    if (isModalOpen() && !dialog.contains(el)) return;

    var ariaLabel = el.getAttribute('aria-label');
    var text = (ariaLabel || el.innerText || el.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) return;

    // evita repetir el mismo texto si focusin y keydown ocurren casi a la vez
    var now = Date.now();
    var key = text.toLowerCase();
    if (key === lastSpokenKey && now - lastSpokenTime < 700) return;
    lastSpokenKey = key;
    lastSpokenTime = now;

    announce(text);

    // si el lector del libro esta leyendo activamente, no interrumpir la lectura del libro
    if (state.speech.speaking) return;

    if (state.speech.supported) {
      try {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'es-CL';
        u.rate = parseFloat((rateInput && rateInput.value) || '1.05') || 1.05;
        window.speechSynthesis.speak(u);
      } catch (err) {
        // si falla speechSynthesis, queda anunciado en aria-live
      }
    }
  }

  // busca la grilla principal de cajitas visible en pantalla (solo cuando el modal esta cerrado)
  function getMainServiceGrid() {
    if (isModalOpen()) return null;
    var grids = document.querySelectorAll('.ua-grid, .services-grid');
    for (var i = 0; i < grids.length; i++) {
      var items = getFocusable(grids[i]);
      if (items.length) return { grid: grids[i], items: items };
    }
    return null;
  }

  function moveInGrid(items, currentEl, key, allowEscapeEdges) {
    var idx = items.indexOf(currentEl);
    if (idx === -1 || !items.length) return null;

    var currentRect = currentEl.getBoundingClientRect();
    var sameRow = items.filter(function (item) {
      return Math.abs(item.getBoundingClientRect().top - currentRect.top) < 12;
    });
    var cols = Math.max(1, sameRow.length);

    if (allowEscapeEdges) {
      // si esta en el borde superior y aprieta flecha arriba, sale hacia el elemento previo de la pagina
      if (key === 'ArrowUp' && idx - cols < 0) {
        var allFocusable = getFocusable(document);
        var firstGridItem = items[0];
        var globalIdx = allFocusable.indexOf(firstGridItem);
        if (globalIdx > 0) return allFocusable[globalIdx - 1];
        return items[0];
      }

      // si esta en el borde inferior y aprieta flecha abajo, salta al siguiente control fuera de la grilla
      if (key === 'ArrowDown' && idx + cols >= items.length) {
        var allFocusableDown = getFocusable(document);
        var lastGridItem = items[items.length - 1];
        var globalIdxDown = allFocusableDown.indexOf(lastGridItem);
        if (globalIdxDown !== -1 && globalIdxDown + 1 < allFocusableDown.length) {
          return allFocusableDown[globalIdxDown + 1];
        }
        return items[items.length - 1];
      }
    }

    var nextIdx = idx;
    if (key === 'ArrowRight') nextIdx = Math.min(items.length - 1, idx + 1);
    else if (key === 'ArrowLeft') nextIdx = Math.max(0, idx - 1);
    else if (key === 'ArrowDown') nextIdx = Math.min(items.length - 1, idx + cols);
    else if (key === 'ArrowUp') nextIdx = Math.max(0, idx - cols);

    return items[nextIdx] || null;
  }

  // mueve linealmente entre los elementos visibles del modal cuando no esta en una subgrilla
  function moveInModalLinear(currentEl, key) {
    var items = getModalActiveFocusables();
    if (!items.length) return null;
    var idx = items.indexOf(currentEl);
    if (idx === -1) return items[0];

    if (key === 'ArrowDown' || key === 'ArrowRight') {
      return items[Math.min(items.length - 1, idx + 1)];
    }
    if (key === 'ArrowUp' || key === 'ArrowLeft') {
      return items[Math.max(0, idx - 1)];
    }
    return currentEl;
  }

  // modal
  function openModal() {
    lastFocus = document.activeElement;
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    renderCatalog(searchInput.value);
    renderCache();
    showCatalogView();
    setTimeout(function () {
      var focusables = getModalActiveFocusables();
      var firstTarget = focusables[0] || closeBtn;
      firstTarget.focus();
      speakTileLabel(firstTarget);
    }, 0);
    announce('dialogo bibliolibre abierto');
  }

  function closeModal() {
    stopSpeech();
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    announce('dialogo bibliolibre cerrado');
    if (lastFocus && lastFocus.focus) {
      lastFocus.focus();
      speakTileLabel(lastFocus);
    }
  }

  function trapFocus(e) {
    if (!isModalOpen()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') return;
    var focusables = getModalActiveFocusables();
    if (!focusables.length) { e.preventDefault(); return; }
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || document.activeElement === dialog) {
        e.preventDefault(); last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  }

  // vistas
  function showCatalogView() {
    state.currentView = 'catalog';
    viewCatalog.setAttribute('aria-hidden', 'false');
    viewReader.setAttribute('aria-hidden', 'true');
    stopSpeech();
  }

  function showReaderView(book) {
    state.currentBook = book;
    state.currentView = 'reader';
    viewCatalog.setAttribute('aria-hidden', 'true');
    viewReader.setAttribute('aria-hidden', 'false');
    renderReader(book);
    loadBookmarks();
    renderBookmarks();
    setViewMode('clean');
    setTimeout(function () {
      readerTitle.focus();
      speakTileLabel(readerTitle);
    }, 0);
  }

  // catalogo
  function renderCache() {
    if (!cacheList) return;
    cacheList.innerHTML = cache.map(function (c) {
      return '<li><strong>' + esc(c.title) + '</strong><br><span>' + esc(c.course) + ' · ' + esc(c.hits) + ' reutilizaciones</span></li>';
    }).join('');
  }

  function renderCatalog(query) {
    var q = normalize(query || '');
    var filtered = books.filter(function (b) {
      if (!q) return true;
      var hay = normalize([b.title, b.author, b.career, b.course, b.description, (b.tags || []).join(' ')].join(' '));
      return hay.indexOf(q) !== -1;
    });
    setStatus(catalogStatus, filtered.length + ' resultado(s) encontrado(s).' + (q ? ' filtro: ' + query : ''), '');
    if (!filtered.length) {
      bookList.innerHTML = '<li class="book-card"><h3>Sin resultados</h3><p>No se encontraron textos para la busqueda. Prueba con "argumentacion" o "codigo civil".</p></li>';
      return;
    }
    bookList.innerHTML = filtered.map(function (b) {
      var tags = (b.tags || []).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
      var ariaDesc = 'abrir ' + b.title + ', ' + b.career + ', ' + b.course;
      return '<li class="book-card">' +
        '<h3>' + esc(b.title) + '</h3>' +
        '<div class="book-meta">' + esc(b.career) + ' · ' + esc(b.course) + ' · ' + esc(b.status) + '</div>' +
        '<p>' + esc(b.description) + '</p>' +
        '<div class="tag-row" aria-label="etiquetas">' + tags + '</div>' +
        '<div class="book-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" aria-label="' + esc(ariaDesc) + '" data-open-book="' + esc(b.id) + '">Abrir en lector accesible</button>' +
        '</div>' +
      '</li>';
    }).join('');
  }

  // lector
  function buildRawText(book) {
    var lines = [];
    lines.push('UNIVERSIDAD AUTONOMA - BIBLIOTECA DIGITAL - PAGINA 12');
    lines.push(book.title.toUpperCase());
    lines.push('----------------------------------------');
    book.sections.forEach(function (s) {
      lines.push('');
      lines.push(s.title.toUpperCase());
      (s.paragraphs || []).forEach(function (p) {
        // simular ruido de escaneo
        var noisy = p.replace(/cion/g, 'ci-\non').replace(/estudiante/g, 'estu-\ndiante');
        lines.push(noisy);
      });
      if (s.table) {
        lines.push('[TABLA NO ESTRUCTURADA]');
        lines.push(s.table.headers.join(' | '));
        s.table.rows.forEach(function (r) { lines.push(r.join(' | ')); });
      }
      if (s.noteRef) {
        lines.push('nota al pie: ' + s.noteRef.text + ' (sin enlace de retorno)');
      }
      lines.push('--- PAGINA ' + (12 + Math.floor(Math.random() * 3)) + ' / ENCABEZADO REPETIDO ---');
    });
    return lines.join('\n');
  }

  function renderReader(book) {
    readerTitle.textContent = book.title;
    readerMeta.textContent = book.author + ' · ' + book.career + ' · ' + book.course + ' · estado: ' + book.status;

    // toc
    tocList.innerHTML = book.sections.map(function (s) {
      var cls = s.level === 3 ? ' class="toc-h3"' : '';
      return '<li' + cls + '><a href="#' + esc(s.id) + '" data-toc-id="' + esc(s.id) + '">' + esc(s.title) + '</a></li>';
    }).join('');

    // raw
    rawContent.textContent = buildRawText(book);

    // clean
    var html = '<h1 id="book-title-h1" class="reading-block" data-block-index="0" tabindex="-1">' + esc(book.title) + '</h1>';
    var blockIndex = 1;
    var footnotes = [];

    book.sections.forEach(function (s, si) {
      var tag = s.level === 3 ? 'h3' : 'h2';
      html += '<' + tag + ' id="' + esc(s.id) + '" class="reading-block" data-block-index="' + blockIndex + '" data-section-index="' + si + '" tabindex="-1">' + esc(s.title) + '</' + tag + '>';
      blockIndex++;

      (s.paragraphs || []).forEach(function (p, pi) {
        var noteRef = '';
        if (s.noteRef && pi === (s.paragraphs || []).length - 1) {
          var fnId = 'fn-' + s.noteRef.id + '-' + book.id;
          var refId = 'fnref-' + s.noteRef.id + '-' + book.id;
          noteRef = ' <sup class="footnote-ref"><a href="#' + esc(fnId) + '" id="' + esc(refId) + '" aria-label="nota al pie ' + esc(s.noteRef.label) + ', ir a nota">[' + esc(s.noteRef.label) + ']</a></sup>';
          footnotes.push({ id: fnId, refId: refId, label: s.noteRef.label, text: s.noteRef.text });
        }
        html += '<p class="reading-block" data-block-index="' + blockIndex + '" data-section-index="' + si + '">' + esc(p) + noteRef + '</p>';
        blockIndex++;
      });

      if (s.list) {
        html += '<ul class="reading-block" data-block-index="' + blockIndex + '" data-section-index="' + si + '">';
        s.list.forEach(function (item) { html += '<li>' + esc(item) + '</li>'; });
        html += '</ul>';
        blockIndex++;
      }

      if (s.table) {
        html += '<div class="reading-block" data-block-index="' + blockIndex + '" data-section-index="' + si + '">';
        html += '<table><caption>' + esc(s.table.caption) + '</caption><thead><tr>';
        s.table.headers.forEach(function (h) { html += '<th scope="col">' + esc(h) + '</th>'; });
        html += '</tr></thead><tbody>';
        s.table.rows.forEach(function (row) {
          html += '<tr>';
          row.forEach(function (cell, ci) {
            if (ci === 0) html += '<th scope="row">' + esc(cell) + '</th>';
            else html += '<td>' + esc(cell) + '</td>';
          });
          html += '</tr>';
        });
        html += '</tbody></table></div>';
        blockIndex++;
      }
    });

    if (footnotes.length) {
      html += '<aside class="footnotes-aside" aria-labelledby="footnotes-title">';
      html += '<h2 id="footnotes-title">Notas al pie</h2><ol>';
      footnotes.forEach(function (fn) {
        html += '<li id="' + esc(fn.id) + '" tabindex="-1">' + esc(fn.text) +
          ' <a class="footnote-back" href="#' + esc(fn.refId) + '" aria-label="volver a la referencia de nota ' + esc(fn.label) + '">volver a referencia [' + esc(fn.label) + ']</a></li>';
      });
      html += '</ol></aside>';
    }

    cleanContent.innerHTML = html;
    state.speech.blocks = Array.prototype.slice.call(cleanContent.querySelectorAll('.reading-block'));
    state.speech.index = 0;
    clearSearchHits();
  }

  function setViewMode(mode) {
    var isClean = mode === 'clean';
    btnViewClean.setAttribute('aria-pressed', isClean ? 'true' : 'false');
    btnViewRaw.setAttribute('aria-pressed', isClean ? 'false' : 'true');
    cleanPane.classList.toggle('active', isClean);
    rawPane.classList.toggle('active', !isClean);
    cleanPane.hidden = !isClean;
    rawPane.hidden = isClean;
    setStatus(viewStatus, isClean ? 'mostrando version limpia y estructurada.' : 'mostrando version cruda/escaneada simulada.', '');
  }

  // toc navigation
  function cssEscape(id) {
    if (window.CSS && CSS.escape) return CSS.escape(id);
    return String(id).replace(/[^a-zA-Z0-9_\-]/g, function (ch) { return '\\' + ch; });
  }

  function scrollToSection(id) {
    var el = cleanContent.querySelector('#' + cssEscape(id));
    if (!el) return;
    setViewMode('clean');
    el.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
    Array.prototype.forEach.call(tocList.querySelectorAll('a'), function (a) {
      a.setAttribute('aria-current', a.getAttribute('data-toc-id') === id ? 'true' : 'false');
    });
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // busqueda en lector
  function clearSearchHits() {
    state.searchHits = [];
    state.searchIndex = -1;
    var marks = cleanContent.querySelectorAll('mark.search-hit');
    Array.prototype.forEach.call(marks, function (m) {
      var parent = m.parentNode;
      parent.replaceChild(document.createTextNode(m.textContent), m);
      parent.normalize();
    });
  }

  function doSearch() {
    var q = (readerSearch.value || '').trim();
    clearSearchHits();
    if (!q) { setStatus(searchStatus, 'ingresa un termino para buscar.', ''); return; }
    setViewMode('clean');
    var qNorm = normalize(q);
    var walker = document.createTreeWalker(cleanContent, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
        if (!normalize(node.nodeValue).includes(qNorm)) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest('script,style')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue;
      var norm = normalize(text);
      var idx = norm.indexOf(qNorm);
      if (idx === -1) return;
      var before = text.slice(0, idx);
      var match = text.slice(idx, idx + q.length);
      var after = text.slice(idx + q.length);
      var frag = document.createDocumentFragment();
      if (before) frag.appendChild(document.createTextNode(before));
      var mark = document.createElement('mark');
      mark.className = 'search-hit';
      mark.textContent = match;
      frag.appendChild(mark);
      if (after) frag.appendChild(document.createTextNode(after));
      node.parentNode.replaceChild(frag, node);
    });
    state.searchHits = Array.prototype.slice.call(cleanContent.querySelectorAll('mark.search-hit'));
    if (state.searchHits.length) {
      state.searchIndex = 0;
      focusSearchHit(0);
      setStatus(searchStatus, state.searchHits.length + ' coincidencia(s) encontradas.', 'ok');
    } else {
      setStatus(searchStatus, 'sin coincidencias para "' + q + '".', 'error');
    }
  }

  function focusSearchHit(i) {
    state.searchHits.forEach(function (m) { m.classList.remove('current'); });
    var m = state.searchHits[i];
    if (!m) return;
    m.classList.add('current');
    m.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  // marcadores
  function bookmarkKey() {
    return 'bibliolibre_bm_' + (state.currentBook ? state.currentBook.id : 'none');
  }
  function loadBookmarks() {
    try {
      var raw = localStorage.getItem(bookmarkKey());
      state.bookmarks = raw ? JSON.parse(raw) : [];
    } catch (e) { state.bookmarks = []; }
  }
  function saveBookmarks() {
    try { localStorage.setItem(bookmarkKey(), JSON.stringify(state.bookmarks)); } catch (e) {}
  }
  function renderBookmarks() {
    if (!state.bookmarks.length) {
      bookmarksList.innerHTML = '<li>sin marcadores</li>';
      return;
    }
    bookmarksList.innerHTML = state.bookmarks.map(function (bm, i) {
      return '<li><button type="button" class="btn btn-secondary btn-sm" data-goto-bookmark="' + i + '">' + esc(bm.label) + '</button> ' +
        '<button type="button" class="btn btn-danger btn-sm" data-remove-bookmark="' + i + '" aria-label="eliminar marcador ' + esc(bm.label) + '">eliminar</button></li>';
    }).join('');
    Array.prototype.forEach.call(cleanContent.querySelectorAll('.is-bookmarked'), function (el) { el.classList.remove('is-bookmarked'); });
    state.bookmarks.forEach(function (bm) {
      var el = cleanContent.querySelector('[data-block-index="' + bm.blockIndex + '"]');
      if (el) el.classList.add('is-bookmarked');
    });
  }
  function addBookmark() {
    var idx = state.speech.index || 0;
    var block = state.speech.blocks[idx] || state.speech.blocks[0];
    if (!block) return;
    var blockIndex = block.getAttribute('data-block-index');
    var exists = state.bookmarks.some(function (b) { return String(b.blockIndex) === String(blockIndex); });
    if (exists) { setStatus(bookmarkStatus, 'este bloque ya tiene marcador.', ''); return; }
    var label = (block.textContent || '').trim().slice(0, 50);
    state.bookmarks.push({ blockIndex: blockIndex, label: label + (label.length >= 50 ? '...' : '') });
    saveBookmarks();
    renderBookmarks();
    setStatus(bookmarkStatus, 'marcador agregado.', 'ok');
  }

  // tts
  function updateTtsButtons() {
    btnSpeak.disabled = !state.speech.supported;
    btnPause.disabled = !state.speech.speaking;
    btnStop.disabled = !state.speech.speaking && !state.speech.paused;
    btnPrevSection.disabled = !state.currentBook;
    btnNextSection.disabled = !state.currentBook;
    btnPrevBlock.disabled = !state.currentBook;
    btnNextBlock.disabled = !state.currentBook;
    btnPause.textContent = state.speech.paused ? 'reanudar' : 'pausar';
  }

  function clearSpeechHighlight() {
    Array.prototype.forEach.call(cleanContent.querySelectorAll('.is-speaking'), function (el) { el.classList.remove('is-speaking'); });
  }

  function stopSpeech() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    state.speech.speaking = false;
    state.speech.paused = false;
    state.speech.utterance = null;
    clearSpeechHighlight();
    updateTtsButtons();
  }

  function speakFrom(index) {
    if (!state.speech.supported) {
      setStatus(ttsStatus, 'lectura en voz no soportada en este navegador. usa nvda, jaws o voiceover.', 'error');
      return;
    }
    stopSpeech();
    state.speech.blocks = Array.prototype.slice.call(cleanContent.querySelectorAll('.reading-block'));
    if (!state.speech.blocks.length) return;
    state.speech.index = Math.max(0, Math.min(index, state.speech.blocks.length - 1));
    state.speech.speaking = true;
    updateTtsButtons();
    speakCurrent();
  }

  function speakCurrent() {
    if (!state.speech.speaking) return;
    var blocks = state.speech.blocks;
    var i = state.speech.index;
    if (i < 0 || i >= blocks.length) { stopSpeech(); setStatus(ttsStatus, 'lectura finalizada.', 'ok'); return; }
    clearSpeechHighlight();
    var block = blocks[i];
    block.classList.add('is-speaking');
    block.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });

    var text = (block.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) { state.speech.index++; speakCurrent(); return; }
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-CL';
    u.rate = parseFloat(rateInput.value || '1') || 1;
    u.onend = function () {
      if (!state.speech.speaking) return;
      state.speech.index++;
      speakCurrent();
    };
    u.onerror = function () {
      setStatus(ttsStatus, 'error en lectura en voz.', 'error');
      stopSpeech();
    };
    state.speech.utterance = u;
    window.speechSynthesis.speak(u);
    setStatus(ttsStatus, 'leyendo bloque ' + (i + 1) + ' de ' + blocks.length + '.', 'ok');
  }

  function findSectionBlockIndex(direction) {
    var blocks = state.speech.blocks;
    var cur = state.speech.index;
    var headings = [];
    blocks.forEach(function (b, i) { if (/^H[1-3]$/.test(b.tagName)) headings.push(i); });
    if (!headings.length) return cur;
    if (direction > 0) {
      for (var j = 0; j < headings.length; j++) if (headings[j] > cur) return headings[j];
      return headings[headings.length - 1];
    }
    for (var k = headings.length - 1; k >= 0; k--) if (headings[k] < cur) return headings[k];
    return 0;
  }

  // descargas
  function downloadBlob(filename, content, type) {
    var blob = new Blob([content], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function buildPlainText(book) {
    var out = [];
    out.push(book.title);
    out.push(book.author + ' - ' + book.career + ' - ' + book.course);
    out.push('');
    book.sections.forEach(function (s) {
      out.push(s.title);
      (s.paragraphs || []).forEach(function (p) { out.push(p); out.push(''); });
      if (s.list) { s.list.forEach(function (it) { out.push('- ' + it); }); out.push(''); }
      if (s.table) {
        out.push(s.table.caption);
        out.push(s.table.headers.join(' | '));
        s.table.rows.forEach(function (r) { out.push(r.join(' | ')); });
        out.push('');
      }
      if (s.noteRef) { out.push('nota ' + s.noteRef.label + ': ' + s.noteRef.text); out.push(''); }
    });
    out.push('---');
    out.push('generado por bibliolibre (demo). puede contener errores de procesamiento ia/ocr; validar antes de uso academico formal.');
    return out.join('\n');
  }

  // eventos
  if (openBtn) openBtn.addEventListener('click', openModal);
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (backdrop) backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeModal(); });
  document.addEventListener('keydown', trapFocus);

  // lectura en voz al entrar con foco a recuadros o controles (restringida al modal si esta abierto)
  document.addEventListener('focusin', function (e) {
    if (isModalOpen() && !dialog.contains(e.target)) return;
    var target = e.target.closest('.ua-tile, .service-card, .book-card button, .toc-list a, .btn, .ua-tool-btn, .ua-avatar-btn, .ua-fab, #close-bibliolibre, #pdf-input, #catalog-search, #reader-search');
    if (target) {
      speakTileLabel(target);
    }
  });

  // navegacion direccional con flechas: aislada al modal cuando esta abierto, o a las cajitas en el portal
  document.addEventListener('keydown', function (e) {
    var arrows = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (arrows.indexOf(e.key) === -1) return;

    var active = document.activeElement;
    var tag = active && active.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    // si el modal esta abierto, todo movimiento con flechas ocurre solo dentro del modal
    if (isModalOpen()) {
      var subGrid = active && active.closest('.book-list, .toc-list');
      var modalNext = null;

      if (subGrid) {
        var subItems = getFocusable(subGrid);
        modalNext = moveInGrid(subItems, active, e.key, false);
      } else {
        modalNext = moveInModalLinear(active, e.key);
      }

      if (modalNext && modalNext !== active) {
        e.preventDefault();
        modalNext.focus();
        speakTileLabel(modalNext);
      }
      return;
    }

    // si el modal esta cerrado, permite entrar y moverse por las cajitas sin usar tab
    var mainGridInfo = getMainServiceGrid();
    if (!mainGridInfo) return;

    var inServiceGrid = active && active.closest('.ua-grid, .services-grid');
    if (!inServiceGrid) {
      var firstItem = mainGridInfo.items[0];
      if (firstItem) {
        e.preventDefault();
        firstItem.focus();
        speakTileLabel(firstItem);
      }
      return;
    }

    var nextEl = moveInGrid(mainGridInfo.items, active, e.key, true);
    if (nextEl && nextEl !== active) {
      e.preventDefault();
      nextEl.focus();
      speakTileLabel(nextEl);
    }
  });

  if (searchInput) searchInput.addEventListener('input', function (e) { renderCatalog(e.target.value); });

  if (bookList) {
    bookList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-open-book]');
      if (!btn) return;
      var id = btn.getAttribute('data-open-book');
      var book = books.find(function (b) { return b.id === id; });
      if (book) showReaderView(book);
    });
  }

  if (uploadForm) {
    uploadForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var file = pdfInput.files && pdfInput.files[0];
      if (!file) {
        setStatus(uploadStatus, 'selecciona un archivo pdf para simular el procesamiento.', 'error');
        pdfInput.focus();
        return;
      }
      setStatus(uploadStatus, 'procesando pdf: ocr, limpieza estructural y etiquetado semantico (simulado)...', '');
      var btn = uploadForm.querySelector('button[type="submit"]');
      btn.disabled = true;
      setTimeout(function () {
        setStatus(uploadStatus, 'procesamiento completado. abriendo version accesible en cache compartida (simulada).', 'ok');
        btn.disabled = false;
        var demo = books[0];
        showReaderView(demo);
      }, 900);
    });
  }

  if (backToCatalog) {
    backToCatalog.addEventListener('click', function () {
      showCatalogView();
      setTimeout(function () {
        searchInput.focus();
        speakTileLabel(searchInput);
      }, 0);
    });
  }

  if (btnViewClean) btnViewClean.addEventListener('click', function () { setViewMode('clean'); });
  if (btnViewRaw) btnViewRaw.addEventListener('click', function () { setViewMode('raw'); });

  if (tocList) {
    tocList.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-toc-id]');
      if (!a) return;
      e.preventDefault();
      scrollToSection(a.getAttribute('data-toc-id'));
    });
  }

  if (cleanContent) {
    cleanContent.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute('href').slice(1);
      var target = cleanContent.querySelector('#' + cssEscape(id));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        target.focus({ preventScroll: true });
      }
    });
  }

  if (btnSearchText) btnSearchText.addEventListener('click', doSearch);
  if (readerSearch) {
    readerSearch.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
  }
  if (btnClearSearch) {
    btnClearSearch.addEventListener('click', function () {
      readerSearch.value = '';
      clearSearchHits();
      setStatus(searchStatus, 'busqueda limpiada.', '');
      readerSearch.focus();
    });
  }

  if (btnBookmark) btnBookmark.addEventListener('click', addBookmark);
  if (bookmarksList) {
    bookmarksList.addEventListener('click', function (e) {
      var go = e.target.closest('[data-goto-bookmark]');
      var rm = e.target.closest('[data-remove-bookmark]');
      if (go) {
        var bm = state.bookmarks[parseInt(go.getAttribute('data-goto-bookmark'), 10)];
        if (bm) {
          var el = cleanContent.querySelector('[data-block-index="' + bm.blockIndex + '"]');
          if (el) { setViewMode('clean'); el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }); }
        }
      }
      if (rm) {
        var i = parseInt(rm.getAttribute('data-remove-bookmark'), 10);
        state.bookmarks.splice(i, 1);
        saveBookmarks();
        renderBookmarks();
        setStatus(bookmarkStatus, 'marcador eliminado.', 'ok');
      }
    });
  }

  if (rateInput) {
    rateInput.addEventListener('input', function () { rateValue.textContent = parseFloat(rateInput.value).toFixed(1) + 'x'; });
  }
  if (btnSpeak) btnSpeak.addEventListener('click', function () { setViewMode('clean'); speakFrom(state.speech.index || 0); });
  if (btnPause) {
    btnPause.addEventListener('click', function () {
      if (!state.speech.supported) return;
      if (!state.speech.speaking) return;
      if (state.speech.paused) {
        window.speechSynthesis.resume();
        state.speech.paused = false;
        setStatus(ttsStatus, 'lectura reanudada.', 'ok');
      } else {
        window.speechSynthesis.pause();
        state.speech.paused = true;
        setStatus(ttsStatus, 'lectura en pausa.', 'ok');
      }
      updateTtsButtons();
    });
  }
  if (btnStop) btnStop.addEventListener('click', function () { stopSpeech(); setStatus(ttsStatus, 'lectura detenida.', ''); });
  if (btnPrevSection) {
    btnPrevSection.addEventListener('click', function () { var idx = findSectionBlockIndex(-1); state.speech.index = idx; if (state.speech.speaking) speakFrom(idx); else { setViewMode('clean'); state.speech.blocks[idx].scrollIntoView({ block: 'start' }); state.speech.blocks[idx].focus({ preventScroll: true }); } });
  }
  if (btnNextSection) {
    btnNextSection.addEventListener('click', function () { var idx = findSectionBlockIndex(1); state.speech.index = idx; if (state.speech.speaking) speakFrom(idx); else { setViewMode('clean'); state.speech.blocks[idx].scrollIntoView({ block: 'start' }); state.speech.blocks[idx].focus({ preventScroll: true }); } });
  }
  if (btnPrevBlock) {
    btnPrevBlock.addEventListener('click', function () { state.speech.index = Math.max(0, state.speech.index - 1); if (state.speech.speaking) speakFrom(state.speech.index); else { var b = state.speech.blocks[state.speech.index]; if (b) { setViewMode('clean'); b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); } } });
  }
  if (btnNextBlock) {
    btnNextBlock.addEventListener('click', function () { state.speech.index = Math.min(state.speech.blocks.length - 1, state.speech.index + 1); if (state.speech.speaking) speakFrom(state.speech.index); else { var b = state.speech.blocks[state.speech.index]; if (b) { setViewMode('clean'); b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); } } });
  }

  if (btnEpub) {
    btnEpub.addEventListener('click', function () {
      if (!state.currentBook) return;
      try {
        window.BiblioLibreEPUB.generate(state.currentBook);
        setStatus(downloadStatus, 'descarga epub iniciada.', 'ok');
      } catch (e) {
        setStatus(downloadStatus, 'no se pudo generar el epub en este navegador.', 'error');
      }
    });
  }
  if (btnTxt) {
    btnTxt.addEventListener('click', function () {
      if (!state.currentBook) return;
      var txt = buildPlainText(state.currentBook);
      var name = state.currentBook.id + '-texto-limpio.txt';
      downloadBlob(name, txt, 'text/plain;charset=utf-8');
      setStatus(downloadStatus, 'descarga de texto limpio iniciada.', 'ok');
    });
  }

  document.addEventListener('keydown', function (e) {
    if (!isModalOpen()) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'm' || e.key === 'M')) {
      if (state.currentView === 'reader') { e.preventDefault(); addBookmark(); }
    }
  });

  // init
  renderCatalog('');
  renderCache();
  if (!state.speech.supported) {
    setStatus(ttsStatus, 'web speech api no disponible. el contenido es compatible con lectores de pantalla nvda, jaws y voiceover.', 'error');
  }
  updateTtsButtons();
})();
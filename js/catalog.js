(function () {
  const books = window.BIBLIOLIBRE_BOOKS || [];
  const cache = window.BIBLIOLIBRE_CACHE || [];
  const listEl = document.getElementById('lista-libros');
  const countEl = document.getElementById('conteo-resultados');
  const searchEl = document.getElementById('busqueda-catalogo');
  const cacheEl = document.getElementById('lista-cache');
  const form = document.getElementById('form-carga');
  const statusEl = document.getElementById('estado-carga');
  const fileEl = document.getElementById('archivo-pdf');
  const courseEl = document.getElementById('asignatura');
  const processBtn = document.getElementById('btn-procesar');

  function normalize(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function matches(book, query) {
    if (!query) return true;
    const hay = normalize([book.title, book.author, book.career, book.course, book.description, ...(book.tags || [])].join(' '));
    return hay.includes(normalize(query));
  }

  function setStatus(message, type) {
    statusEl.textContent = message;
    statusEl.dataset.type = type || '';
  }

  function renderBooks(query) {
    const filtered = books.filter(b => matches(b, query));
    listEl.innerHTML = '';

    if (countEl) {
      countEl.textContent = filtered.length === books.length
        ? `Mostrando ${filtered.length} texto(s).`
        : `Mostrando ${filtered.length} de ${books.length} texto(s) para "${query}".`;
    }

    if (!filtered.length) {
      const li = document.createElement('li');
      li.className = 'book-card';
      li.innerHTML = '<h3>No se encontraron resultados</h3><p class="book-desc">Prueba con otro título, carrera o asignatura. Ejemplo: "Derecho Civil".</p>';
      listEl.appendChild(li);
      return;
    }

    filtered.forEach(book => {
      const li = document.createElement('li');
      li.className = 'book-card';
      const tags = (book.tags || []).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('');
      const statusBadge = book.status === 'En caché'
        ? '<span class="badge badge-ok">En caché</span>'
        : '<span class="badge badge-sim">Bajo demanda</span>';
      li.innerHTML = `
        <h3>${escapeHtml(book.title)}</h3>
        <p class="book-meta">${escapeHtml(book.author)} · ${escapeHtml(book.career)} · ${escapeHtml(book.course)}</p>
        <p class="book-desc">${escapeHtml(book.description)}</p>
        <div class="tag-row" aria-label="Características">${tags}</div>
        <div class="card-actions">
          ${statusBadge}
          <a class="btn btn-primary" href="lector.html?book=${encodeURIComponent(book.id)}">Abrir en lector accesible</a>
        </div>
      `;
      listEl.appendChild(li);
    });
  }

  function renderCache() {
    if (!cacheEl) return;
    cacheEl.innerHTML = '';
    cache.forEach(item => {
      const li = document.createElement('li');
      li.className = 'cache-item';
      li.innerHTML = `<strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.course)} · ${item.hits} accesos reutilizados</span>`;
      cacheEl.appendChild(li);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  if (searchEl) {
    searchEl.addEventListener('input', (e) => renderBooks(e.target.value.trim()));
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const file = fileEl && fileEl.files ? fileEl.files[0] : null;
      const course = courseEl ? courseEl.value.trim() : '';

      if (!file) {
        setStatus('Selecciona un archivo PDF para simular el procesamiento.', 'error');
        fileEl.focus();
        return;
      }
      if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setStatus('El archivo debe ser PDF.', 'error');
        fileEl.focus();
        return;
      }

      processBtn.disabled = true;
      setStatus('Procesando PDF: detectando texto, estructura y notas al pie...', '');

      // Simulación de pipeline bajo demanda.
      setTimeout(() => {
        setStatus('OCR y refinado semántico completados. Generando versión accesible...', '');
      }, 700);

      setTimeout(() => {
        setStatus('Listo. Abriendo lector accesible con capítulo de muestra procesado.', 'ok');
        const target = 'lector.html?book=arg-juridica&from=upload' + (course ? '&course=' + encodeURIComponent(course) : '');
        window.location.href = target;
      }, 1500);
    });
  }

  renderBooks('');
  renderCache();
})();

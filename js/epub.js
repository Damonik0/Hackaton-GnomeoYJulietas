/**
 * Generador EPUB3 simple en el cliente (demo).
 * Crea un .epub válido básico con HTML semántico, nav y metadatos.
 * No requiere dependencias externas.
 */
(function () {
  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function slug(str) {
    return String(str).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'libro';
  }

  function crc32(buf) {
    let table = crc32.table;
    if (!table) {
      table = crc32.table = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        table[i] = c >>> 0;
      }
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function u16(n) { return [n & 0xFF, (n >> 8) & 0xFF]; }
  function u32(n) { return [n & 0xFF, (n >> 8) & 0xFF, (n >> 16) & 0xFF, (n >> 24) & 0xFF]; }
  function strBytes(s) { return new TextEncoder().encode(s); }
  function concat(arrays) {
    const len = arrays.reduce((a, b) => a + b.length, 0);
    const out = new Uint8Array(len);
    let off = 0;
    arrays.forEach(a => { out.set(a, off); off += a.length; });
    return out;
  }

  function dosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    const dosTime = ((date.getHours() & 0x1F) << 11) | ((date.getMinutes() & 0x3F) << 5) | ((Math.floor(date.getSeconds() / 2)) & 0x1F);
    const dosDate = (((year - 1980) & 0x7F) << 9) | (((date.getMonth() + 1) & 0x0F) << 5) | (date.getDate() & 0x1F);
    return { dosTime, dosDate };
  }

  function makeZip(files) {
    // files: [{name, data(Uint8Array), store?}]
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const now = dosDateTime();

    files.forEach(file => {
      const nameBytes = strBytes(file.name);
      const data = file.data;
      const crc = crc32(data);
      const isStore = !!file.store; // mimetype must be stored
      const method = isStore ? 0 : 0; // keep simple: store all (EPUB allows; small files)
      const flags = 0x0800; // UTF-8

      const localHeader = new Uint8Array([
        0x50,0x4B,0x03,0x04, // local sig
        20,0,                 // version
        ...u16(flags),
        ...u16(method),
        ...u16(now.dosTime),
        ...u16(now.dosDate),
        ...u32(crc),
        ...u32(data.length),
        ...u32(data.length),
        ...u16(nameBytes.length),
        ...u16(0)             // extra len
      ]);
      localParts.push(localHeader, nameBytes, data);

      const centralHeader = new Uint8Array([
        0x50,0x4B,0x01,0x02, // central sig
        20,0,                 // version made by
        20,0,                 // version needed
        ...u16(flags),
        ...u16(method),
        ...u16(now.dosTime),
        ...u16(now.dosDate),
        ...u32(crc),
        ...u32(data.length),
        ...u32(data.length),
        ...u16(nameBytes.length),
        ...u16(0),            // extra
        ...u16(0),            // comment
        ...u16(0),            // disk start
        ...u16(0),            // internal attrs
        ...u32(0),            // external attrs
        ...u32(offset)
      ]);
      centralParts.push(centralHeader, nameBytes);
      offset += localHeader.length + nameBytes.length + data.length;
    });

    const central = concat(centralParts);
    const eocd = new Uint8Array([
      0x50,0x4B,0x05,0x06,
      ...u16(0), ...u16(0),
      ...u16(files.length), ...u16(files.length),
      ...u32(central.length),
      ...u32(offset),
      ...u16(0)
    ]);

    return concat([...localParts, central, eocd]);
  }

  function buildChapterXhtml(book) {
    const body = book.sections.map(sec => {
      const tag = sec.level === 3 ? 'h3' : 'h2';
      let html = `<section aria-labelledby="${escapeXml(sec.id)}">\n`;
      html += `<${tag} id="${escapeXml(sec.id)}">${escapeXml(sec.title)}</${tag}>\n`;
      (sec.paragraphs || []).forEach((p, idx) => {
        let text = escapeXml(p);
        if (sec.noteRef && idx === sec.paragraphs.length - 1) {
          const n = sec.noteRef;
          text += ` <sup><a href="#${escapeXml(n.id)}" id="ref-${escapeXml(n.id)}" epub:type="noteref" aria-label="Nota al pie ${escapeXml(n.label)}">[${escapeXml(n.label)}]</a></sup>`;
        }
        html += `<p>${text}</p>\n`;
      });
      if (sec.list) {
        html += '<ul>\n' + sec.list.map(i => `<li>${escapeXml(i)}</li>`).join('\n') + '\n</ul>\n';
      }
      if (sec.table) {
        const t = sec.table;
        html += `<table>\n<caption>${escapeXml(t.caption)}</caption>\n<thead><tr>`;
        html += t.headers.map(h => `<th scope="col">${escapeXml(h)}</th>`).join('');
        html += '</tr></thead>\n<tbody>\n';
        t.rows.forEach(row => {
          html += '<tr>' + row.map((cell, i) => i === 0 ? `<th scope="row">${escapeXml(cell)}</th>` : `<td>${escapeXml(cell)}</td>`).join('') + '</tr>\n';
        });
        html += '</tbody>\n</table>\n';
      }
      if (sec.noteRef) {
        const n = sec.noteRef;
        html += `<aside id="${escapeXml(n.id)}" epub:type="footnote" aria-label="Nota al pie ${escapeXml(n.label)}">\n`;
        html += `<p><strong>Nota ${escapeXml(n.label)}.</strong> ${escapeXml(n.text)} <a href="#ref-${escapeXml(n.id)}">Volver</a></p>\n</aside>\n`;
      }
      html += '</section>\n';
      return html;
    }).join('\n');

    return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es" xml:lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(book.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
  <main>
    <h1>${escapeXml(book.title)}</h1>
    <p>${escapeXml(book.author)} · ${escapeXml(book.career)} · ${escapeXml(book.course)}</p>
    ${body}
  </main>
</body>
</html>`;
  }

  function buildNav(book) {
    const items = book.sections.map(sec => {
      const cls = sec.level === 3 ? ' class="toc-sub"' : '';
      return `<li${cls}><a href="content.xhtml#${escapeXml(sec.id)}">${escapeXml(sec.title)}</a></li>`;
    }).join('\n');
    return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es" xml:lang="es">
<head><meta charset="utf-8" /><title>Navegación</title></head>
<body>
  <nav epub:type="toc" id="toc" aria-label="Índice">
    <h1>Índice</h1>
    <ol>${items}</ol>
  </nav>
</body>
</html>`;
  }

  function buildOpf(book, uid) {
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    return `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0" xml:lang="es">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${escapeXml(uid)}</dc:identifier>
    <dc:title>${escapeXml(book.title)}</dc:title>
    <dc:language>es</dc:language>
    <dc:creator>${escapeXml(book.author)}</dc:creator>
    <dc:publisher>BiblioLibre (demo hackathon)</dc:publisher>
    <dc:description>${escapeXml(book.description)}</dc:description>
    <meta property="dcterms:modified">${now}</meta>
    <meta property="schema:accessibilityFeature">structuralNavigation</meta>
    <meta property="schema:accessibilityFeature">tableOfContents</meta>
    <meta property="schema:accessibilityFeature">readingOrder</meta>
    <meta property="schema:accessibilityHazard">none</meta>
    <meta property="schema:accessMode">textual</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />
    <item id="content" href="content.xhtml" media-type="application/xhtml+xml" />
    <item id="css" href="styles.css" media-type="text/css" />
  </manifest>
  <spine>
    <itemref idref="content" />
  </spine>
</package>`;
  }

  function generate(book) {
    const uid = `urn:uuid:bibliolibre-${book.id}-${Date.now()}`;
    const container = `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;
    const css = `body{font-family:Georgia,serif;line-height:1.7;margin:1.2em;color:#111}h1,h2,h3{line-height:1.3}table{border-collapse:collapse;width:100%;margin:1em 0}th,td{border:1px solid #555;padding:.4em;text-align:left}th{background:#eee}aside{border-left:4px solid #666;padding:.5em 1em;margin:1em 0;background:#f7f7f7}.toc-sub{margin-left:1em}`;

    const files = [
      { name: 'mimetype', data: strBytes('application/epub+zip'), store: true },
      { name: 'META-INF/container.xml', data: strBytes(container) },
      { name: 'OEBPS/content.opf', data: strBytes(buildOpf(book, uid)) },
      { name: 'OEBPS/nav.xhtml', data: strBytes(buildNav(book)) },
      { name: 'OEBPS/content.xhtml', data: strBytes(buildChapterXhtml(book)) },
      { name: 'OEBPS/styles.css', data: strBytes(css) }
    ];

    const zip = makeZip(files);
    const blob = new Blob([zip], { type: 'application/epub+zip' });
    const filename = `${slug(book.title)}.epub`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return { filename };
  }

  window.BiblioLibreEPUB = { generate };
})();

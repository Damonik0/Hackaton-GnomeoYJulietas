# BiblioLibre - integracion UA Cloud (demo accesible)

prototipo frontend para hackathon tertulias 2026, eje 02: personas con discapacidad.

esta version integra la tarjeta **BiblioLibre** dentro de una grilla "mis servicios" con estilo visual inspirado en ua cloud (colores, tipografia, tarjetas redondeadas, alto contraste).

## como ejecutar

no requiere build ni dependencias.

1. abre `index.html` en chrome o edge (recomendado por web speech api).
2. opcional, servidor local:

```powershell
python -m http.server 8000
# abrir http://localhost:8000
```

## que incluye

### 1) tarjeta en mis servicios
- tarjeta `BiblioLibre - lectura accesible` en la grilla de servicios.
- 100% operable por teclado (`tab`, `enter`, `espacio`).
- `aria-label`, `aria-haspopup="dialog"`, `aria-controls`.
- foco visible de alto contraste (`:focus-visible`).

### 2) vista 1 - catalogo y carga accesible
- busqueda de textos de ejemplo ("argumentacion juridica", "codigo civil - libro i").
- carga/simulacion de pdf escaneado/bloqueado con estado anunciado (`aria-live`).
- cache colaborativa simulada por asignatura.

### 3) vista 2 - visor antes vs despues
- comparacion antes (crudo/escaneado con ruido) vs despues (limpio y estructurado).
- jerarquia semantica estricta `h1`, `h2`, `h3`.
- indice navegable por secciones/capitulos/articulos.
- notas al pie desacopladas en `<aside>` con enlaces de ida y retorno.
- lectura en voz alta con web speech api (`speechSynthesis`): leer, pausar/reanudar, detener, velocidad, salto por seccion/parrafo anterior/siguiente.
- busqueda interna con resaltado y estado anunciado.
- marcadores (boton y `ctrl+m`).
- descarga `.epub` y texto limpio `.txt` (generado en cliente).
- aviso transparente de ia: ocr/limpieza bajo demanda, cache simulada, limites y validacion humana.

## accesibilidad (enfoque wcag / ceguera)

- navegacion completa por teclado y foco visible.
- skip links, landmarks, dialogo modal accesible (`role="dialog"`, `aria-modal`, trampa de foco, escape, retorno de foco).
- etiquetas aria y estados dinamicos (`aria-live`, `aria-pressed`, `aria-current`).
- contenido semantico compatible con lectores de pantalla (nvda, jaws, voiceover).
- soporte `prefers-reduced-motion` y `forced-colors`.
- responsive escritorio/movil/ipad.

## archivos principales

```text
index.html                 # demo ua cloud + tarjeta bibliolibre + modal
css/ua-bibliolibre.css     # estilos ua + componentes accesibles
js/data.js                 # datos de muestra
js/epub.js                 # generador epub3 cliente
js/ua-app.js               # logica modal, catalogo, lector, tts, busqueda, marcadores, descargas
```

## simulado / limites

- **simulado:** integracion real crai/sso, ocr/llm backend real, cache institucional masiva.
- **limites ia:** escaneos complejos, tablas irregulares o formulas pueden requerir revision humana.
- **demo:** sin datos personales; textos de muestra/dominio publico adaptados.
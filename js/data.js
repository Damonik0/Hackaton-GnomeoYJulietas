/**
 * Datos de muestra para BiblioLibre.
 * No contiene datos personales. Textos de ejemplo con fines de demostración.
 */
window.BIBLIOLIBRE_BOOKS = [
  {
    id: "arg-juridica",
    title: "Argumentación jurídica: capítulo de muestra",
    author: "Material didáctico de dominio público (adaptado)",
    career: "Derecho",
    course: "Teoría de la Argumentación",
    format: "PDF escaneado → HTML semántico / EPUB3",
    status: "En caché",
    description: "Capítulo con jerarquía de títulos, tabla accesible, notas al pie desacopladas y búsqueda interna.",
    tags: ["H1-H3", "Notas al pie", "Tabla accesible", "EPUB3"],
    processedAt: "2026-12-02",
    sections: [
      {
        id: "sec-intro",
        level: 2,
        title: "1. Introducción",
        paragraphs: [
          "La argumentación jurídica es la práctica de justificar decisiones y posiciones mediante razones públicamente evaluables. En el contexto universitario, leer estos textos de forma autónoma exige que la estructura del documento sea clara, navegable y compatible con tecnologías de asistencia.",
          "Este capítulo de muestra muestra cómo BiblioLibre transforma un texto escaneado en contenido semántico. Los encabezados permiten saltar por secciones, las notas al pie no interrumpen la lectura y las tablas se exponen con encabezados identificables."
        ]
      },
      {
        id: "sec-fundamentacion",
        level: 2,
        title: "2. Fundamentación y motivación",
        paragraphs: [
          "Una decisión jurídica debe fundamentarse en normas, hechos y razones. La fundamentación indica el marco normativo aplicable; la motivación explica por qué ese marco conduce a una conclusión en el caso concreto.",
          "Cuando un documento no es accesible, el estudiante pierde la posibilidad de recorrer estas partes con rapidez. Un índice semántico permite ir directamente al apartado relevante sin depender de otra persona."
        ],
        noteRef: { id: "fn1", label: "1", text: "En esta demo, la nota al pie se separa del párrafo principal y se vincula mediante un enlace de ida y vuelta para no interrumpir la lectura continua." }
      },
      {
        id: "sec-claridad",
        level: 3,
        title: "2.1 Claridad y orden de lectura",
        paragraphs: [
          "El orden de lectura debe coincidir con el orden visual y lógico del contenido. En PDFs escaneados, columnas, encabezados repetidos y números de página incrustados suelen romper este orden.",
          "La conversión accesible elimina ruido visual, reconstruye párrafos y conserva el significado. En escaneos deteriorados o con fórmulas complejas, se requiere validación humana antes de considerar el texto definitivo."
        ]
      },
      {
        id: "sec-tabla",
        level: 2,
        title: "3. Criterios de evaluación",
        paragraphs: [
          "La siguiente tabla resume criterios básicos para revisar una argumentación. En HTML accesible, se usan encabezados de columna con <th> y una leyenda descriptiva."
        ],
        table: {
          caption: "Tabla 1. Criterios básicos de revisión argumentativa",
          headers: ["Criterio", "Pregunta guía", "Observación accesible"],
          rows: [
            ["Claridad", "¿La tesis se entiende sin ambigüedad?", "Usar frases cortas y definir términos técnicos."],
            ["Coherencia", "¿Las razones apoyan la conclusión?", "Evitar saltos lógicos entre premisas y conclusión."],
            ["Respaldo", "¿Existen normas o evidencias pertinentes?", "Citar fuentes y separar notas al pie del cuerpo principal."],
            ["Contrapeso", "¿Se consideran objeciones razonables?", "Incluir respuestas a contraargumentos relevantes."]
          ]
        }
      },
      {
        id: "sec-conclusion",
        level: 2,
        title: "4. Conclusión",
        paragraphs: [
          "La accesibilidad no es un agregado posterior: es la condición que permite estudiar con autonomía. Para estudiantes ciegos, un libro navegable reduce la dependencia de terceros y acorta el tiempo entre la asignación y el acceso efectivo.",
          "BiblioLibre propone un flujo bajo demanda con caché colaborativa: se procesa lo que se necesita, se valida cuando corresponde y se reutiliza para futuras cohortes."
        ],
        noteRef: { id: "fn2", label: "2", text: "La caché compartida descrita en esta demo es simulada. En producción, operaría dentro de la red autorizada de la universidad con controles de propiedad intelectual." }
      }
    ]
  },
  {
    id: "codigo-civil",
    title: "Código Civil — Libro I (extracto accesible)",
    author: "Texto de dominio público (extracto de muestra)",
    career: "Derecho",
    course: "Derecho Civil I",
    format: "PDF escaneado → HTML semántico / EPUB3",
    status: "En caché",
    description: "Extracto demostrativo con artículos estructurados, navegación por encabezados y nota al pie separada.",
    tags: ["Artículos", "H1-H3", "Búsqueda"],
    processedAt: "2026-12-02",
    sections: [
      {
        id: "cc-intro",
        level: 2,
        title: "Título preliminar",
        paragraphs: [
          "Este extracto es una muestra didáctica de dominio público para demostrar estructuración accesible. No reemplaza la versión oficial ni constituye asesoría legal.",
          "El objetivo es mostrar cómo los artículos pueden exponerse con encabezados y anclas, permitiendo que un lector de pantalla salte directamente a una norma específica."
        ]
      },
      {
        id: "cc-art1",
        level: 3,
        title: "Artículo 1. La ley",
        paragraphs: [
          "La ley es una declaración de la voluntad soberana que, manifestada en la forma prescrita por la Constitución, manda, prohíbe o permite.",
          "En un visor accesible, este artículo debe poder localizarse por índice, por búsqueda exacta y por navegación con encabezados."
        ],
        noteRef: { id: "fn1", label: "1", text: "Extracto adaptado para demostración. La numeración y redacción se presentan con fines de prueba de navegación accesible." }
      },
      {
        id: "cc-art2",
        level: 3,
        title: "Artículo 2. Costumbre",
        paragraphs: [
          "La costumbre no constituye derecho sino en los casos en que la ley se remite a ella.",
          "La separación entre cuerpo y nota permite escuchar el artículo completo sin interrupciones, accediendo a la nota solo cuando el usuario lo decida."
        ]
      },
      {
        id: "cc-accesibilidad",
        level: 2,
        title: "Nota de accesibilidad",
        paragraphs: [
          "En documentos jurídicos, las notas al pie, referencias cruzadas y numeración son frecuentes. BiblioLibre las convierte en enlaces accesibles con retorno al punto de lectura, preservando el contexto."
        ]
      }
    ]
  },
  {
    id: "bio-celula",
    title: "Biología celular: introducción a la membrana",
    author: "Recurso educativo abierto (muestra)",
    career: "Ciencias",
    course: "Biología General",
    format: "PDF escaneado → HTML semántico / EPUB3",
    status: "Procesable bajo demanda",
    description: "Ejemplo de texto científico con lista estructurada y advertencia de límites para fórmulas complejas.",
    tags: ["Ciencias", "Lista semántica", "Límites IA"],
    processedAt: null,
    sections: [
      {
        id: "bio-membrana",
        level: 2,
        title: "1. Membrana celular",
        paragraphs: [
          "La membrana celular delimita la célula y regula el intercambio de sustancias. Su estructura se describe como un mosaico fluido compuesto por lípidos, proteínas y carbohidratos.",
          "Para estudiantes que usan lector de pantalla, es clave que las listas y descripciones se expongan con semántica correcta y no como imágenes."
        ]
      },
      {
        id: "bio-funciones",
        level: 2,
        title: "2. Funciones principales",
        paragraphs: ["Entre sus funciones principales se encuentran:"],
        list: [
          "Barrera selectiva: controla el ingreso y salida de moléculas.",
          "Comunicación: recibe señales mediante receptores.",
          "Reconocimiento: identifica células propias y externas.",
          "Soporte: contribuye a la forma y organización celular."
        ]
      },
      {
        id: "bio-limites",
        level: 2,
        title: "3. Límite declarado",
        paragraphs: [
          "Este prototipo declara un límite: fórmulas químicas complejas, notación matemática avanzada o diagramas pueden requerir revisión humana o representación alternativa. La IA no debe presentarse como infalible en estos casos."
        ],
        noteRef: { id: "fn1", label: "1", text: "En producción, el flujo incluiría validación por pares/ayudantes y marcado explícito de fragmentos generados automáticamente." }
      }
    ]
  }
];

window.BIBLIOLIBRE_CACHE = [
  { title: "Argumentación jurídica: capítulo de muestra", course: "Teoría de la Argumentación", hits: 12 },
  { title: "Código Civil — Libro I (extracto)", course: "Derecho Civil I", hits: 8 },
  { title: "Manual de metodología de estudio", course: "Transversal", hits: 5 }
];

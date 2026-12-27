(function () {
  const $ = id => document.getElementById(id);
  const RAMOS = BANCO.ramos;
  const AREAS = {mate: 'Matemática', fisica: 'Física', info: 'Informática'};
  const BASE = new URL('.', document.currentScript.src); // raíz del sitio, también desde la página de un ramo
  const TIPOS = {PEP: 'PEP', Control: 'Controles', Recuperativa: 'POR y recuperativas', Material: 'Guías y apuntes'};
  const ICONOS = {
    atras: '<svg viewBox="0 0 24 24"><path d="M19 12H5m6-6-6 6 6 6"/></svg>',
    ir: '<svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
    abre: '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>',
    bajar: '<svg viewBox="0 0 24 24"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>',
    enviar: '<svg viewBox="0 0 24 24"><path d="M12 15V3m-5 5 5-5 5 5M5 12v8h14v-8"/></svg>',
    fuera: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6m0-6-9 9M18 14v6H4V6h6"/></svg>',
  };
  const TACTIL = matchMedia('(pointer:coarse)');
  const quieto = matchMedia('(prefers-reduced-motion:reduce)');

  // h('a', {class: 'x', href: '#'}, 'texto', otroNodo): todo texto entra como texto, nunca como HTML
  function h(tag, props, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'icono') e.insertAdjacentHTML('beforeend', ICONOS[v]);
      else e.setAttribute(k, v);
    }
    e.append(...hijos.flat().filter(x => x != null && x !== false));
    return e;
  }
  const icono = n => { const t = document.createElement('template'); t.innerHTML = ICONOS[n]; return t.content.firstChild; };
  const cuantos = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
  const nombrePeriodo = p => p || 'Sin fecha';

  // ---------- Datos ----------
  // Búsqueda: sin tildes, "PEP 2" y "Cálculo III" cuentan como una sola palabra, "1-2023" = "2023-1"
  const ROMANOS = {i: 1, ii: 2, iii: 3};
  const palabras = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b([12])-(20\d\d)\b/g, '$2-$1')
    .replace(/\bcon metodos\b/g, 'conmetodos')
    .replace(/\b([a-z]{2,}) (i{1,3})\b/g, (m, a, r) => a + ROMANOS[r])
    .replace(/\b([a-z]{2,}) (\d)\b(?!-)/g, '$1$2')
    .split(/[^a-z0-9-]+/).filter(p => /[a-z0-9]/.test(p));

  // Una entrada por evaluación ("PEP 1") o por colección de material ("Guías"), con los archivos de todos los semestres
  const porId = new Map();
  for (const r of RAMOS) {
    r.clase = AREAS[r.area] ? r.area : 'otra'; r.area = AREAS[r.area] || 'Módulo básico';
    const propias = new Map();
    for (const g of r.grupos || []) {
      const material = g.tipo === 'Material', nombre = material ? g.detalle : g.nombre, clave = g.tipo + nombre;
      if (!propias.has(clave)) propias.set(clave, {ramo: r, tipo: g.tipo, nombre, material, archivos: []});
      const e = propias.get(clave);
      for (const a of g.archivos) {
        const metodos = g.detalle === 'EDO con métodos';
        const archivo = {...a, entrada: e, periodo: g.periodo, nota: g.nota, metodos,
          etiqueta: material ? g.nombre : (metodos ? 'EDO con métodos · ' : '') + a.etiqueta,
          indice: palabras([r.nombre, g.nombre, g.periodo, g.detalle, g.nota, TIPOS[g.tipo], a.etiqueta].join(' , '))};
        e.archivos.push(archivo); porId.set(a.id, archivo);
      }
    }
    const orden = Object.keys(TIPOS);
    r.entradas = [...propias.values()].sort((a, b) =>
      orden.indexOf(a.tipo) - orden.indexOf(b.tipo) || a.nombre.localeCompare(b.nombre, 'es', {numeric: true}));
    for (const e of r.entradas) if (!e.material)
      e.archivos.sort((a, b) => b.periodo.localeCompare(a.periodo) || a.metodos - b.metodos);
    r.total = r.entradas.reduce((n, e) => n + e.archivos.length, 0);
    const fechas = r.entradas.flatMap(e => e.archivos.map(a => a.periodo)).filter(p => p.includes('-')).sort();
    r.linea = [];
    if (fechas.length) for (let a = +fechas[0].slice(0, 4); a <= +fechas[fechas.length - 1].slice(0, 4); a++) r.linea.push(a + '-1', a + '-2');
  }

  let soloSol = false;
  const pasa = a => !soloSol || a.sol;
  const semestresDe = as => [...new Set(as.map(a => a.periodo))];

  // Nombre corto de una versión, sin repetir si trae solución (eso va aparte)
  function nombreForma(a, unica) {
    const t = a.etiqueta.replace(/(^| · )(Solución|Con solución|Enunciado)$/, '');
    return t || (unica ? 'Prueba completa' : a.sol ? 'Pauta' : 'Prueba');
  }

  const memoria = {
    leer() { try { return JSON.parse(localStorage.getItem('banco.recientes')) || []; } catch { return []; } },
    guardar(id) { try { localStorage.setItem('banco.recientes', JSON.stringify([id, ...this.leer().filter(x => x !== id)].slice(0, 4))); } catch { /* sin almacenamiento */ } },
  };

  // ---------- Portada ----------
  function portada() {
    const niveles = [...new Set(RAMOS.map(r => r.nivel))];
    const malla = h('div', {class: 'malla'}, niveles.map(n => {
      const suyos = RAMOS.filter(r => r.nivel === n);
      return h('section', {class: 'nivel'}, h('h2', {}, 'Nivel ' + n), suyos.map(r => {
        const a = h('a', {class: 'ramo ' + r.clase + (suyos.length === 1 ? ' solo' : ''), ...link('r/' + r.id), 'data-ramo': r.id});
        a.append(h('span', {class: 'dibujo'}, lienzo(r, a)), h('span', {class: 'nombre'}, r.nombre),
          h('small', {}, r.area + ', ' + (r.carpetas ? cuantos(r.carpetas.length, 'carpeta', 'carpetas') : cuantos(r.total, 'archivo', 'archivos'))));
        return a;
      }));
    }));
    const vistos = memoria.leer().map(id => porId.get(id)).filter(Boolean);
    const [a, m, d] = BANCO.actualizado.split('-').map(Number);
    return h('div', {class: 'ancho portada'},
      h('div', {class: 'intro'},
        h('h1', {}, 'Pruebas, controles y pautas del módulo básico'),
        h('p', {}, 'Elige un ramo de la malla o escribe lo que buscas arriba. Todo se ve aquí mismo y se puede descargar.')),
      malla,
      vistos.length > 0 && h('section', {class: 'recientes'}, h('h2', {}, 'Lo último que viste'),
        h('div', {}, vistos.map(v => fila(v, v.entrada.material ? v.etiqueta : v.entrada.nombre + ', ' + nombrePeriodo(v.periodo), v.entrada.ramo.nombre)))),
      h('p', {class: 'pie'}, BANCO.total + ' archivos de Drive, revisados el ' +
        new Date(a, m - 1, d).toLocaleDateString('es-CL', {day: 'numeric', month: 'long', year: 'numeric'}) + '.'));
  }

  const fila = (a, titulo, nota) => h('a', {class: 'linea ' + a.entrada.ramo.clase, ...link(a.id)},
    h('span', {}, titulo, nota && h('small', {}, nota)), icono('ir'));

  // ---------- Página de un ramo ----------
  function paginaRamo(r, conVideos) {
    if (conVideos) soloSol = false; // los videos no cuentan como solución y quedarían ocultos
    const cuerpo = h('div', {class: 'ancho cuerpo ' + r.clase});
    const llenar = () => {
      if (r.carpetas) {
        cuerpo.replaceChildren(h('section', {class: 'toda'}, h('h2', {}, 'Carpetas'),
          h('p', {class: 'vacio', style: 'margin-bottom:16px'}, 'Este ramo tiene guías, laboratorios y código. Por ahora sus carpetas se abren en Drive.'),
          h('div', {class: 'archivos', style: 'padding:0'}, r.carpetas.map(c =>
            h('a', {class: 'linea', href: 'https://drive.google.com/drive/folders/' + c.id, target: '_blank', rel: 'noopener'}, h('span', {}, c.nombre), icono('fuera'))))));
        return;
      }
      let i = 0;
      const abiertas = new Set([...cuerpo.querySelectorAll('details[open]')].map(d => d.dataset.n));
      if (conVideos && !cuerpo.firstChild) abiertas.add(r.videos.nombre);
      const secciones = Object.keys(TIPOS).map(tipo => {
        const suyas = r.entradas.filter(e => e.tipo === tipo).map(e => [e, e.archivos.filter(pasa)]).filter(([, as]) => as.length);
        if (!suyas.length) return null;
        return h('section', {class: tipo === 'Material' ? 'seccion toda' : 'seccion', style: '--n:' + suyas.length}, h('h2', {}, TIPOS[tipo]),
          tipo === 'Material'
            ? suyas.map(([e, as]) => {
                const videos = r.videos?.nombre === e.nombre;
                return h('div', {class: 'coleccion' + (videos ? ' con-boton' : ''), id: videos ? 'videos' : null},
                  h('details', {'data-n': e.nombre, open: abiertas.has(e.nombre) ? '' : null},
                    h('summary', {icono: 'abre'}, h('span', {}, e.nombre), h('small', {}, videos ? cuantos(as.length, 'video', 'videos') : cuantos(as.length, 'archivo', 'archivos'))),
                    h('div', {class: 'archivos'}, as.map(a => fila(a, a.etiqueta, a.nota)))),
                  videos && h('button', {type: 'button', class: 'enviar', icono: 'enviar', title: 'Compartir los videos',
                    onclick: ev => compartir('r/' + r.id + '/videos', e.nombre + ' · ' + r.nombre, ev.currentTarget)}, h('span', {'aria-live': 'polite'}, 'Compartir')));
              })
            : h('div', {class: 'tarjetas'}, suyas.map(([e, as]) => tarjeta(e, as, i++))));
      }).filter(Boolean);
      const interruptor = h('label', {class: 'interruptor'},
        h('input', {type: 'checkbox', role: 'switch', id: 'solo', onchange: ev => { soloSol = ev.target.checked; llenar(); $('solo').focus(); }}), 'Solo con solución');
      interruptor.firstChild.checked = soloSol;
      if (!secciones.length) secciones.push(h('p', {class: 'vacio'}, r.total ? 'No hay archivos con solución en este ramo.' : 'Este ramo todavía no tiene archivos.'));
      cuerpo.replaceChildren(interruptor, ...secciones);
    };
    llenar();
    const rango = r.linea.length ? ', de ' + r.linea[0].slice(0, 4) + ' a ' + r.linea[r.linea.length - 1].slice(0, 4) : '';
    return [
      h('div', {class: 'franja ' + r.clase, style: 'view-transition-name:campo'}, lienzo(r),
        h('div', {class: 'ancho'},
          h('div', {class: 'arriba'}, h('a', {class: 'volver', ...link(''), icono: 'atras'}, 'Malla'),
            h('button', {type: 'button', class: 'volver', icono: 'enviar', onclick: ev => compartir('r/' + r.id, r.nombre, ev.currentTarget)}, h('span', {'aria-live': 'polite'}, 'Compartir'))),
          h('div', {}, h('h1', {}, r.nombre),
            h('p', {}, 'Nivel ' + r.nivel + ', ' + (r.carpetas ? cuantos(r.carpetas.length, 'carpeta', 'carpetas') : cuantos(r.total, 'archivo', 'archivos') + rango))))),
      cuerpo];
  }

  // En el celular abre el menú de compartir; en el computador copia el link
  async function compartir(ruta, titulo, boton) {
    const url = urlDe(ruta), texto = boton.querySelector('span');
    if (TACTIL.matches && navigator.share) return navigator.share({title: titulo, url}).catch(() => {}); // cerró el menú
    try { await navigator.clipboard.writeText(url); texto.textContent = 'Link copiado'; }
    catch { return void prompt('Copia este link:', url); } // el navegador no dejó copiarlo solo
    boton.classList.add('avisa');
    setTimeout(() => { texto.textContent = 'Compartir'; boton.classList.remove('avisa'); }, 2200);
  }

  function tarjeta(e, as, i) {
    const hay = new Set(semestresDe(as)), n = [...hay].filter(p => p.includes('-')).length;
    const linea = e.ramo.linea;
    return h('a', {class: 'tarjeta', ...link(as[0].id), style: '--i:' + i},
      h('span', {class: 'nombre'}, e.nombre, icono('ir')),
      h('p', {}, n ? cuantos(n, 'semestre', 'semestres') + ', ' + cuantos(as.length, 'archivo', 'archivos') : cuantos(as.length, 'archivo', 'archivos')),
      linea.length > 0 && h('div', {class: 'tiempo', 'aria-hidden': 'true'}, linea.map((p, j) => h('i', {class: hay.has(p) ? 'si' : null, style: '--j:' + j, title: p + (hay.has(p) ? '' : ': no hay')}))),
      linea.length > 0 && h('div', {class: 'anos', 'aria-hidden': 'true'}, h('span', {}, linea[0].slice(0, 4)), h('span', {}, linea[linea.length - 1].slice(0, 4))));
  }

  // ---------- Visor ----------
  let actual = null, visor = null;

  function paginaVisor(a) {
    const r = a.entrada.ramo;
    visor = {
      titulo: h('h1', {}), sub: h('p', {}), ajustes: h('div', {class: 'ajustes'}), hoja: h('div', {class: 'hoja'}),
      bajar: h('a', {class: 'accion fuerte', icono: 'bajar'}, 'Descargar'),
      drive: h('a', {class: 'accion', icono: 'fuera', target: '_blank', rel: 'noopener'}, 'Drive'),
    };
    const pagina = h('div', {class: 'visor ' + r.clase},
      h('aside', {class: 'panel'},
        h('div', {class: 'cabeza', style: 'view-transition-name:campo'}, lienzo(r),
          h('a', {class: 'volver', ...link('r/' + r.id), icono: 'atras', 'aria-label': 'Volver a ' + r.nombre}, r.nombre.length > 24 ? 'Volver al ramo' : r.nombre),
          h('div', {}, visor.titulo, visor.sub)),
        visor.ajustes, h('div', {class: 'acciones'}, visor.bajar, visor.drive)),
      visor.hoja);
    mostrar(a);
    return pagina;
  }

  function mostrar(a) {
    const e = a.entrada, foco = visor.ajustes.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    const corrido = Object.fromEntries(['semestres', 'formas'].map(k => [k, visor.ajustes.querySelector('.' + k)?.scrollLeft || 0]));
    actual = a;
    memoria.guardar(a.id);
    visor.titulo.textContent = e.material ? a.etiqueta : e.nombre;
    visor.titulo.classList.toggle('largo', e.material);
    visor.sub.textContent = e.material ? [e.nombre, a.nota].filter(Boolean).join(', ') : nombrePeriodo(a.periodo) + ', ' + e.ramo.nombre;
    document.title = (e.material ? a.etiqueta : e.nombre + ' ' + a.periodo) + ' · ' + e.ramo.nombre;
    visor.bajar.href = 'https://drive.google.com/uc?export=download&id=' + a.id;
    visor.drive.href = 'https://drive.google.com/file/d/' + a.id + '/view';
    visor.ajustes.replaceChildren(...(e.material ? ajustesMaterial(a) : ajustesPrueba(a)));
    for (const k in corrido) { const c = visor.ajustes.querySelector('.' + k); if (c) c.scrollLeft = corrido[k]; }
    if (foco) (visor.ajustes.querySelector(`[data-f="${foco}"][aria-pressed=true]`) || visor.ajustes.querySelector(`[data-f="${foco}"]`))?.focus();
    // hoja de espera mientras Drive entrega el archivo
    visor.hoja.classList.remove('lista');
    const hoja = visor.hoja;
    const marco = h('iframe', {title: document.title, allow: 'autoplay; fullscreen', src: 'https://drive.google.com/file/d/' + a.id + '/preview'});
    marco.addEventListener('load', () => { if (actual === a) setTimeout(() => { if (actual === a) hoja.classList.add('lista'); }, 250); });
    visor.hoja.replaceChildren(h('div', {class: 'papel'}, h('p', {}, 'Abriendo ' + (e.material ? a.etiqueta : e.nombre + ' ' + a.periodo) + '…'),
      [70, 96, 88, 45, 92, 80, 97, 60, 85, 38].map((w, j) => h('i', {style: `width:${w}%;--j:${j}`}))), marco);
    history.replaceState(null, '', urlDe(a.id));
    rutaActual = a.id;
  }

  const opcion = (texto, activo, f, alPulsar, clase, extra) =>
    h('button', {type: 'button', class: 'op ' + (clase || ''), 'aria-pressed': String(activo), 'data-f': f, onclick: alPulsar}, h('span', {}, ...conDetalle(texto).filter(Boolean)), extra);
  // "Forma A · 10156-10164 · Pauta": lo primero grande y el resto como detalle
  const conDetalle = t => { const [x, ...resto] = t.split(' · '); return [x, resto.length > 0 && h('em', {}, resto.join(', '))]; };

  function ajustesPrueba(a) {
    const e = a.entrada, visibles = e.archivos.filter(x => pasa(x) || x === a), del = visibles.filter(x => x.periodo === a.periodo);
    const otras = e.ramo.entradas.filter(x => !x.material);
    const elegir = h('select', {id: 'evaluacion', 'data-f': 'ev', onchange: ev => {
      const x = otras[ev.target.value], as = x.archivos.filter(pasa);
      mostrar(as.find(y => y.periodo === actual.periodo) || as[0] || x.archivos[0]);
    }}, otras.map((x, i) => h('option', {value: i}, x.nombre)));
    elegir.value = otras.indexOf(e);
    return [
      h('div', {}, h('label', {for: 'evaluacion'}, 'Evaluación'), elegir),
      h('section', {}, h('h2', {}, 'Semestre', semestresDe(visibles).length > 1 && h('span', {title: 'También con las flechas del teclado'}, h('kbd', {}, '←'), h('kbd', {}, '→'))),
        h('div', {class: 'semestres'}, semestresDe(visibles).map(p => opcion(nombrePeriodo(p), p === a.periodo, 'sem', () => irASemestre(p))))),
      h('section', {}, h('h2', {}, 'Forma'),
        h('div', {class: 'formas'}, del.map(x => opcion(nombreForma(x, del.length === 1), x === a, 'forma', () => mostrar(x), x.sol ? '' : 'sin',
          h('small', {}, x.sol ? 'Con solución' : 'Enunciado')))))];
  }

  const ajustesMaterial = a => [h('section', {class: 'colec'}, h('h2', {}, a.entrada.nombre),
    h('div', {class: 'formas'}, a.entrada.archivos.map(x => opcion(x.etiqueta, x === a, 'forma', () => mostrar(x)))))];

  // Al cambiar de semestre se mantiene la misma forma, si existe
  function irASemestre(p) {
    const hay = actual.entrada.archivos.filter(a => a.periodo === p && pasa(a));
    const forma = a => (a.etiqueta.match(/Forma \w/) || [''])[0], f = forma(actual);
    mostrar(hay.find(a => a.etiqueta === actual.etiqueta) ||
      f && (hay.find(a => forma(a) === f && a.sol === actual.sol) || hay.find(a => forma(a) === f)) || hay[0]);
  }

  // ---------- Resultados ----------
  function resultados(q) {
    const caja = h('div', {class: 'ancho resultados'});
    let total = 0;
    for (const r of RAMOS) {
      const filas = [];
      for (const e of r.entradas) {
        const as = e.archivos.filter(a => pasa(a) && q.every(p => a.indice.some(w => w.startsWith(p))));
        if (!as.length) continue;
        total += as.length;
        filas.push(h('div', {class: 'hallazgo'}, h('span', {class: 'nombre'}, e.nombre), e.material
          ? h('div', {class: 'archivos', style: 'padding:0'}, as.map(a => fila(a, a.etiqueta, a.nota)))
          : h('div', {class: 'opciones'}, semestresDe(as).map(p => h('a', {class: 'op', ...link(as.find(a => a.periodo === p).id)}, nombrePeriodo(p))))));
      }
      const carpetas = (r.carpetas || []).filter(c => { const w = palabras(r.nombre + ' , ' + c.nombre); return q.every(p => w.some(x => x.startsWith(p))); });
      total += carpetas.length;
      if (carpetas.length) filas.push(h('div', {class: 'archivos', style: 'padding:0'}, carpetas.map(c =>
        h('a', {class: 'linea', href: 'https://drive.google.com/drive/folders/' + c.id, target: '_blank', rel: 'noopener'}, h('span', {}, c.nombre), icono('fuera')))));
      if (filas.length) caja.append(h('section', {class: r.clase}, h('h2', {}, r.nombre), filas));
    }
    caja.prepend(h('h1', {'aria-live': 'polite'}, total ? cuantos(total, 'resultado', 'resultados') : 'Sin resultados'));
    if (!total) caja.append(h('p', {class: 'vacio'}, 'Prueba con menos palabras: el ramo, la evaluación o el año. Por ejemplo, "física 1 control 2" o "pep 2 2024".'));
    return caja;
  }

  // ---------- Navegación ----------
  // Rutas: '' portada, 'r/<ramo>' ramo, 'r/<ramo>/videos' sus videos, '<id de Drive>' archivo.
  // Cada ramo tiene su propia dirección (/fisica1/) para que al compartirla se vea su imagen; el archivo va después del #.
  function urlDe(ruta) {
    const a = porId.get(ruta);
    return new URL(a ? a.entrada.ramo.id + '/#' + a.id : ruta ? ruta.slice(2) + '/' : '.', BASE).href;
  }
  function link(ruta) { return {href: urlDe(ruta), 'data-ruta': ruta}; }
  const esRamo = id => RAMOS.some(r => r.id === id);
  function leerRuta() {
    const tras = location.hash.slice(1), [carpeta, parte] = location.pathname.slice(BASE.pathname.length).split('/');
    if (porId.has(tras) || tras.startsWith('r/') && esRamo(tras.slice(2))) return tras; // '#r/…' son los links antiguos
    return esRamo(carpeta) ? 'r/' + carpeta + (parte === 'videos' && RAMOS.find(r => r.id === carpeta).videos ? '/videos' : '') : '';
  }
  function ir(ruta) {
    if (ruta !== rutaActual) history.pushState(null, '', urlDe(ruta));
    navegar();
  }
  let rutaActual = null;
  const buscar = $('buscar');

  function pintar() {
    const ruta = leerRuta(), q = palabras(buscar.value);
    const archivo = porId.get(ruta), ramo = RAMOS.find(r => ruta.startsWith('r/') && ruta.split('/')[1] === r.id), conVideos = ruta.endsWith('/videos');
    visor = null; actual = null; rutaActual = ruta;
    document.title = 'Banco de evaluaciones' + (ramo ? ' · ' + ramo.nombre + (conVideos ? ', videos de clases' : '') : '');
    document.body.dataset.vista = q.length ? 'busqueda' : archivo ? 'visor' : ramo ? 'ramo' : 'portada';
    $('vista').replaceChildren(...[q.length ? resultados(q) : archivo ? paginaVisor(archivo) : ramo ? paginaRamo(ramo, conVideos) : portada()].flat());
    if (ramo && conVideos && !q.length) $('videos')?.scrollIntoView();
  }

  function navegar() {
    const previa = rutaActual, ruta = leerRuta();
    if (ruta === previa && !buscar.value) return;
    if (hayNuevo && !porId.has(ruta)) return location.reload();
    buscar.value = '';
    const pieza = id => id && document.querySelector(`[data-ramo="${id.split('/')[1]}"]`);
    const marcar = e => { if (e) e.style.viewTransitionName = 'campo'; };
    const cambio = () => { scrollTo(0, 0); pintar(); marcar(pieza(previa)); $('vista').focus({preventScroll: true}); };
    if (!document.startViewTransition || quieto.matches || document.hidden) return cambio();
    marcar(pieza(ruta));
    const paso = document.startViewTransition(cambio);
    paso.ready.catch(() => {}); // si la ventana cambia de tamaño a mitad, el cambio igual se hace
    paso.finished.catch(() => {}).finally(() => {
      for (const e of document.querySelectorAll('[data-ramo]')) e.style.viewTransitionName = '';
    });
  }

  addEventListener('popstate', navegar);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-ruta]');
    if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // abrir en otra pestaña sigue igual
    e.preventDefault(); ir(a.dataset.ruta);
  });
  buscar.addEventListener('input', () => { pintar(); scrollTo(0, 0); });
  $('formulario').addEventListener('submit', e => { e.preventDefault(); document.querySelector('.resultados a')?.focus(); });

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const escribe = e.target.matches('input:not([type=checkbox]), select');
    if (e.key === '/' && !escribe) { e.preventDefault(); buscar.focus(); buscar.select(); }
    else if (e.key === 'Escape') {
      if (buscar.value) { buscar.value = ''; pintar(); }
      else if (actual) ir('r/' + actual.entrada.ramo.id);
      else if (rutaActual) ir('');
      buscar.blur();
    } else if (actual && !actual.entrada.material && !escribe && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const s = semestresDe(actual.entrada.archivos.filter(a => pasa(a) || a === actual));
      const p = s[s.indexOf(actual.periodo) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (p != null) { e.preventDefault(); irASemestre(p); }
    }
  });

  // Revisa cada cierto rato si la lista cambió. Se recarga sola, salvo que estés viendo una prueba o buscando.
  // Compara con lo que se está mostrando, porque el navegador puede haber abierto una copia guardada.
  const huella = ramos => JSON.stringify(ramos.map(r => [r.id, (r.grupos || r.carpetas).map(g => [g.id, g.nombre, g.periodo, (g.archivos || []).map(a => [a.id, a.etiqueta])])]));
  const mostrada = huella(window.BANCO.ramos);
  let hayNuevo = false;
  async function revisar() {
    try {
      const r = await fetch(new URL('data.js', BASE), {cache: 'no-cache'});
      if (!r.ok) return;
      const texto = await r.text();
      const ramos = JSON.parse(texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1)).ramos;
      const nueva = huella(ramos);
      const falta = nueva !== mostrada && sessionStorage.getItem('banco.recarga') !== nueva;
      if (falta) hayNuevo = true;
      if (falta) sessionStorage.setItem('banco.recarga', nueva); // una sola recarga por cada lista nueva
    } catch { return; } // sin conexión: se intenta en la próxima vuelta
    if (hayNuevo && !actual && !buscar.value) location.reload();
  }
  revisar();
  setInterval(revisar, location.hostname === 'localhost' ? 60000 : 300000);

  history.replaceState(null, '', urlDe(leerRuta()));
  pintar();
  // Al cargar la letra cambian los altos: se vuelve a ubicar la sección, salvo que ya hayas movido la página
  if (rutaActual.endsWith('/videos')) {
    let movida = false;
    for (const t of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(t, () => { movida = true; }, {once: true, passive: true});
    const ubicar = () => { if (!movida) $('videos')?.scrollIntoView(); };
    requestAnimationFrame(() => document.fonts.ready.then(ubicar));
    addEventListener('load', ubicar);
  }
})();

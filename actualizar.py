"""Lee la carpeta pública de Drive y genera data.js para la página.

Uso:  python actualizar.py
Solo lee: nunca modifica nada en Drive.

La carpeta principal se toma de la variable DRIVE_RAIZ o del archivo raiz.txt.
"""
import datetime
import html
import json
import os
import re
import time
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

AQUI = Path(__file__).resolve().parent


def leer_raiz():
    guardada = AQUI / "raiz.txt"
    raiz = os.environ.get("DRIVE_RAIZ") or (guardada.read_text(encoding="utf-8") if guardada.exists() else "")
    if not raiz.strip():
        raise SystemExit("Falta la carpeta de Drive: define DRIVE_RAIZ o crea raiz.txt con su id.")
    return raiz.strip()

# clave: texto que identifica la carpeta del ramo
# sol: si el nombre no dice nada, ¿el PDF trae solución?
# modo "carpetas": el ramo se muestra como accesos directos a sus carpetas
RAMOS = [
    {"id": "algebra1", "area": "mate", "nombre": "Álgebra I", "nivel": 1, "clave": "Nivel 1 - Álgebra I", "sol": False},
    {"id": "fisica1", "area": "fisica", "nombre": "Física I", "nivel": 1, "clave": "Nivel 1 - Física I", "sol": False},
    {"id": "algebra2", "area": "mate", "nombre": "Álgebra II", "nivel": 2, "clave": "Nivel 2 - Álgebra 2", "sol": False,
     # los videos tienen su propio link para compartir: /algebra2/videos/
     "videos": {"nombre": "Videos de clases (Michael Yañez)", "profesor": "Michael Yañez",
                "temas": "matrices, determinantes, sistemas de ecuaciones, espacios vectoriales, transformaciones lineales y valores propios"}},
    {"id": "progra", "area": "info", "nombre": "Fundamentos de Programación", "nivel": 2,
     "clave": "Nivel 2 - Fundamentos de Programación", "modo": "carpetas"},
    {"id": "calculo3", "area": "mate", "nombre": "Cálculo III", "nivel": 3, "clave": "Nivel 3 - Calculo III", "sol": True},
    {"id": "electro", "area": "fisica", "nombre": "Electromagnetismo", "nivel": 3, "clave": "Nivel 3 - Electromagnetismo", "sol": False},
    {"id": "edo", "area": "mate", "nombre": "Ecuaciones Diferenciales y Métodos Numéricos", "nivel": 4,
     "clave": "Nivel 4 - Ecuaciones", "sol": True},
]

# Libros completos de editorial: no se publican en la página.
OMITIR = [("electro", "Material")]


def ramo_nuevo(carpeta):
    """Arma un ramo a partir de una carpeta "Nivel 1 - Cálculo I" que no está en RAMOS."""
    m = re.match(r"Nivel (\d+)\s*-\s*(.+)$", carpeta["nombre"])
    if not m:
        return None
    nombre = m[2].strip()
    simple = unicodedata.normalize("NFD", nombre.lower()).encode("ascii", "ignore").decode()
    simple = re.sub(r"\b(i{1,3})$", lambda x: str(len(x[1])), simple)
    area = ("fisica" if re.search(r"fisica|electro|mecanica|termo|ondas", simple)
            else "info" if re.search(r"progra|informatica|algoritmo|computa", simple)
            else "mate" if re.search(r"calculo|algebra|ecuacion|estadistica|probabil|numeric|matematic", simple) else "otra")
    return {"id": re.sub(r"[^a-z0-9]+", "", simple), "nombre": nombre, "nivel": int(m[1]),
            "clave": carpeta["nombre"], "sol": False, "area": area}

ENTRADA = re.compile(
    r'class="flip-entry" id="entry-([\w-]+)".*?<a href="([^"]+)".*?class="flip-entry-title">(.*?)</div>', re.S)


def listar(carpeta):
    pedido = urllib.request.Request(
        f"https://drive.google.com/embeddedfolderview?id={carpeta}", headers={"User-Agent": "Mozilla/5.0"})
    for intento in range(4):
        try:
            with urllib.request.urlopen(pedido, timeout=40) as r:
                pagina = r.read().decode("utf-8")
            break
        except OSError:
            if intento == 3:
                raise
            time.sleep(3 * 2 ** intento)
    if "flip-entries" not in pagina:
        raise RuntimeError(f"Drive no entregó la carpeta {carpeta}; ¿sigue compartida con enlace?")
    return [{"id": i, "nombre": html.unescape(n).strip(), "carpeta": "/folders/" in h}
            for i, h, n in ENTRADA.findall(pagina)]


def recorrer(raiz):
    """Todos los archivos bajo una carpeta, con su ruta."""
    archivos, pendientes = [], [(raiz, [])]
    with ThreadPoolExecutor(6) as pool:
        while pendientes:
            siguientes = []
            for (_, ruta), items in zip(pendientes, pool.map(lambda p: listar(p[0]), pendientes)):
                for it in items:
                    if it["carpeta"]:
                        siguientes.append((it["id"], ruta + [it["nombre"]]))
                    else:
                        archivos.append({**it, "ruta": ruta})
            pendientes = siguientes
    return archivos


EXT = re.compile(r"\.(pdf|png|jpe?g|mp4|pptx|docx)$", re.I)
FORMATO = re.compile(  # los dos formatos que ya se usan en la carpeta
    r"^(PEP( Recuperativa)?|Control|POR|PAS|Prueba Recuperativa|Prueba Final de Reemplazo)( \d)?"
    r"( - 20\d\d-[12]\b| \([12]-20\d\d\))", re.I)


def evaluacion(texto):
    """(tipo, nombre, resto) o None si no es una evaluación."""
    reglas = [
        (r"^(?:PEP|Prueba)\s*Recuperativa\s*(\d)", "Recuperativa", "PEP Recuperativa {}"),
        (r"^Prueba Final de Reemplazo", "Recuperativa", "Prueba Final de Reemplazo"),
        (r"^PEP\s*(\d)", "PEP", "PEP {}"),
        (r"^Control\s*(\d)", "Control", "Control {}"),
        (r"^POR\s+(\d)(?![\d-])", "Recuperativa", "POR {}"),
        (r"^POR(?![a-z])", "Recuperativa", "POR"),
        (r"^PAS(?![a-z])", "Recuperativa", "PAS"),
    ]
    for patron, tipo, nombre in reglas:
        m = re.match(patron, texto, re.I)
        if m:
            return tipo, nombre.format(*m.groups()), texto[m.end():]
    return None


def periodo(resto):
    """(periodo 'AAAA-S' | 'AAAA' | '', resto sin el periodo)."""
    if re.search(r"sin fecha", resto, re.I):
        return "", re.sub(r"\s*-\s*sin fecha(?=\s*-|$)|sin fecha,?\s*", "", resto, flags=re.I)
    m = re.search(r"\((\d)-(20\d\d)\)", resto)
    if m:
        return f"{m[2]}-{m[1]}", resto.replace(m[0], " ", 1)
    m = re.search(r"(20\d\d)[-_]([12])S?(?!\d)", resto)
    if m:
        return f"{m[1]}-{m[2]}", resto.replace(m[0], " ", 1)
    m = re.search(r"(?<!\d)(20\d\d)(?!\d)", resto)
    if m:
        return m[1], resto.replace(m[0], " ", 1)
    return "", resto


def limpiar(resto, sol):
    t = resto.replace("_", " ")
    t = re.sub(r"\(\s*\)", " ", t)
    t = re.sub(r"\bUna Solucion\b", "Solución", t, flags=re.I)
    t = re.sub(r"\bSin Solucion\b", "Enunciado", t, flags=re.I)
    t = re.sub(r"\bPAUTA\b", "Pauta", t)
    t = re.sub(r"\bCinematica\b", "Cinemática", t)
    t = re.sub(r"\bSeccion\b", "Sección", t)
    t = re.sub(r"\bVersion\b", "Versión", t)
    t = re.sub(r"\bU\s?VIRTUAL\b", "UVirtual", t, flags=re.I)
    t = re.sub(r"(\d) paginas?\b", lambda m: f"{m[1]} página" + ("" if m[1] == "1" else "s"), t)
    partes = [p.strip(" ,-") for p in re.split(r"\s+-+\s+|\s+-+$|^-+\s+", " " + t.strip() + " ")]
    partes = [re.sub(r"\s+", " ", p) for p in partes if p.strip(" -,")]
    if not any(re.search(r"soluci|pauta|enunciado|manuscrito", p, re.I) for p in partes):
        partes.append("Con solución" if sol else "Enunciado")
    return " · ".join(partes)


def coleccion(ramo, ruta, ext):
    """Nombre con que se agrupa el material que no es evaluación."""
    carpeta = ruta[0] if ruta else "Otros"
    if re.match(r"clases", carpeta, re.I):
        return ramo.get("videos", {}).get("nombre", "Videos de clases") if ext == "mp4" else "Apuntes de clases"
    return {"Pizarras Ayudantias Online": "Pizarras de ayudantías", "Ayudantias": "Ayudantías",
            "Guías": "Guías", "Ejercicios": "Ejercicios resueltos",
            "EDO Python": "Pautas de Python"}.get(carpeta, carpeta)


def procesar(ramo, archivos):
    grupos, revisar = {}, []
    for a in archivos:
        if any(ramo["id"] == r and a["ruta"] and a["ruta"][0] == c for r, c in OMITIR):
            continue
        base = EXT.sub("", a["nombre"]).strip()
        ext = (EXT.search(a["nombre"]) or [None, "pdf"])[1].lower()
        en_material = a["ruta"] and re.search(r"gu[ií]a|ayudant|pizarra|clases|ejercicio|python", a["ruta"][0], re.I)
        ev = None if en_material else evaluacion(base)
        if ev:
            tipo, nombre, resto = ev
            per, resto = periodo(resto)
            linea = ""
            if ramo["id"] == "edo":
                con = re.search(r"EDO con metodos", resto, re.I)
                linea = "EDO con métodos" if con else "EDO"
                resto = re.sub(r"-?\s*EDO( con metodos)?", " ", resto, flags=re.I)
            if re.search(r"sin soluci", resto, re.I):
                sol = False
            elif re.search(r"soluci|pauta|manuscrito", resto, re.I):
                sol = True
            elif re.search(r"enunciado", resto, re.I):
                sol = False
            else:
                sol = ramo["sol"]
            clave = (tipo, nombre, per, linea)
            etiqueta = limpiar(resto, sol)
            if not FORMATO.match(base):
                revisar.append((a, "nombre fuera de formato" if per else "sin año o semestre"))
            elif re.search(r"copia|archivo \d", base, re.I):
                revisar.append((a, "posible duplicado"))
        else:
            sol = bool(re.search(r"soluci|pauta", base, re.I))
            clave = ("Material", base, " / ".join(a["ruta"]), coleccion(ramo, a["ruta"], ext))
            etiqueta = {"mp4": "Video", "png": "Imagen", "jpg": "Imagen", "jpeg": "Imagen"}.get(ext, "Documento")
            if not en_material:
                revisar.append((a, "no se reconoce qué evaluación es"))
        material = clave[0] == "Material"
        semana = re.search(r"Semana \d+", clave[2]) if material else None
        g = grupos.setdefault(clave, {"tipo": clave[0], "nombre": clave[1], "periodo": "" if material else clave[2],
                                      "detalle": clave[3], "nota": semana[0] if semana else "", "archivos": []})
        g["archivos"].append({"id": a["id"], "etiqueta": etiqueta, "sol": sol, "ext": ext})
    for g in grupos.values():
        # enunciados primero, luego pautas; las copias al final de cada bloque
        g["archivos"].sort(key=lambda f: (f["sol"], bool(re.search(r"copia|archivo \d", f["etiqueta"], re.I)), f["etiqueta"]))
    natural = lambda s: [int(x) if x.isdigit() else x.lower() for x in re.split(r"(\d+)", s)]
    orden = {"PEP": 0, "Control": 1, "Recuperativa": 2, "Material": 3}
    lista = sorted(grupos.values(), key=lambda g: (orden[g["tipo"]], natural(g["detalle"] + g["nota"]) if g["tipo"] == "Material" else [], natural(g["nombre"])))
    lista.sort(key=lambda g: g["periodo"], reverse=True)
    return lista, revisar


def main():
    carpetas = [c for c in listar(leer_raiz()) if c["carpeta"]]
    ramos, informe, total = [], ["# Nombres por revisar", ""], 0
    lista = list(RAMOS)
    for c in carpetas:
        if any(c["nombre"].startswith(r["clave"]) for r in RAMOS):
            continue
        nuevo = ramo_nuevo(c)
        if nuevo and nuevo["id"] not in {r["id"] for r in lista}:
            print("Ramo nuevo:", nuevo["nombre"])
            lista.append(nuevo)
        else:
            print("Carpeta que no se pudo ubicar en la malla:", c["nombre"])
            informe += [f'- Carpeta `{c["nombre"]}`: no sigue el formato `Nivel 1 - Nombre del ramo`', ""]
    lista.sort(key=lambda r: r["nivel"])
    for r in lista:
        c = next((c for c in carpetas if c["nombre"].startswith(r["clave"])), None)
        if not c:
            print("No encontré la carpeta de", r["nombre"])
            continue
        salida = {"id": r["id"], "nombre": r["nombre"], "nivel": r["nivel"], "area": r["area"]}
        if "videos" in r:
            salida["videos"] = r["videos"]
        if r.get("modo") == "carpetas":
            salida["carpetas"] = [{"id": x["id"], "nombre": x["nombre"]} for x in listar(c["id"]) if x["carpeta"]]
            print(f'{r["nombre"]}: {len(salida["carpetas"])} carpetas')
        else:
            salida["grupos"], revisar = procesar(r, recorrer(c["id"]))
            n = sum(len(g["archivos"]) for g in salida["grupos"])
            total += n
            print(f'{r["nombre"]}: {n} archivos en {len(salida["grupos"])} fichas, {len(revisar)} por revisar')
            if revisar:
                informe += [f'## {r["nombre"]}', ""]
                informe += [f'- `{"/".join(a["ruta"] + [a["nombre"]])}`: {motivo}' for a, motivo in revisar] + [""]
        ramos.append(salida)
    datos = {"actualizado": datetime.date.today().isoformat(), "total": total, "ramos": ramos}
    # si de golpe falta casi todo, lo más probable es que Drive haya fallado: se deja la lista anterior
    if (AQUI / "data.js").exists():
        previo = re.search(r'"total": (\d+)', (AQUI / "data.js").read_text(encoding="utf-8"))
        if previo and total < int(previo[1]) * .6:
            raise RuntimeError(f"La lista bajó de {previo[1]} a {total} archivos. No se reemplaza.")
    # se escribe aparte y se cambia de una vez, para que la página nunca lea un archivo a medias
    nuevo = AQUI / "data.js.tmp"
    nuevo.write_text("window.BANCO = " + json.dumps(datos, ensure_ascii=False) + ";\n", encoding="utf-8")
    nuevo.replace(AQUI / "data.js")
    (AQUI / "por-revisar.md").write_text("\n".join(informe), encoding="utf-8")
    print("Total:", total)


if __name__ == "__main__":
    main()

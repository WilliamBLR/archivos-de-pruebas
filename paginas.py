"""Arma el sitio que se publica: la portada y una página por ramo, cada una con su vista previa para compartir.

Uso:  python paginas.py _sitio        arma el sitio completo en esa carpeta
      python paginas.py --imagenes    vuelve a crear todas las imágenes de compartir/
"""
import hashlib
import html
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

AQUI = Path(__file__).resolve().parent
URL = "https://williamblr.github.io/archivos-de-pruebas/"
ARCHIVOS = ["estilo.css", "data.js", "dibujos.js", "app.js"]
IMAGENES = AQUI / "compartir"
MARCA = "<!-- paginas.py agrega aquí el título, el resumen y la imagen que se ven al compartir el link -->"
NAVEGADORES = ["google-chrome", "chromium", "chrome", r"C:\Program Files\Google\Chrome\Application\chrome.exe"]


def leer_banco():
    texto = (AQUI / "data.js").read_text(encoding="utf-8")
    return json.loads(texto[texto.index("{"):texto.rindex("}") + 1])


def enumerar(cosas):
    if len(cosas) < 2:
        return "".join(cosas)
    # "e" antes de una palabra que empieza con i, como en "y Física e Informática"
    return ", ".join(cosas[:-1]) + (" e " if cosas[-1][0] in "IiÍí" else " y ") + cosas[-1]


def resumen(banco, ramo, videos=False):
    """Título y descripción. Lo importante va primero: WhatsApp muestra unas dos líneas."""
    if ramo is None:
        return ("Banco de evaluaciones del módulo básico",
                f'{banco["total"]} archivos para ver y descargar: PEP, controles y pautas de '
                f'{enumerar([r["nombre"] for r in banco["ramos"]])}, ordenados por semestre.')
    if videos:
        suyos = [g for g in ramo["grupos"] if g["detalle"] == ramo["videos"]["nombre"]]
        semanas = sorted({int(g["nota"].split()[-1]) for g in suyos if g["nota"].startswith("Semana ")})
        rango = f", de la semana {semanas[0]} a la {semanas[-1]}" if len(semanas) > 1 else ""
        return (f'Videos de clases de {ramo["nombre"]}',
                f'{len(suyos)} clases del profesor {ramo["videos"]["profesor"]}{rango}: {ramo["videos"]["temas"]}.')
    if "carpetas" in ramo:
        return (f'{ramo["nombre"]}: PEP, laboratorios y guías',
                f'{len(ramo["carpetas"])} carpetas con pruebas, controles, laboratorios y guías. Nivel {ramo["nivel"]} del módulo básico.')
    archivos = [a for g in ramo["grupos"] for a in g["archivos"]]
    anos = sorted({g["periodo"][:4] for g in ramo["grupos"] if g["periodo"]})
    soluciones = sum(a["sol"] for g in ramo["grupos"] if g["tipo"] != "Material" for a in g["archivos"])
    rango = "" if not anos else f" de {anos[0]}" if len(anos) == 1 else f" de {anos[0]} a {anos[-1]}"
    nombres = []
    for tipo, plural in (("PEP", "PEP"), ("Control", "controles")):
        suyos = sorted({g["nombre"] for g in ramo["grupos"] if g["tipo"] == tipo})
        nombres += suyos if len(suyos) < 3 else [f"{len(suyos)} {plural}"]
    if any(g["tipo"] == "Recuperativa" for g in ramo["grupos"]):
        nombres.append("recuperativas")
    partes = [f'{len(archivos)} {"archivo" if len(archivos) == 1 else "archivos"}{rango}' + (f", {soluciones} con solución" if soluciones else "")]
    if not archivos:
        partes = ["Todavía sin archivos"]
    if nombres:
        partes.append(enumerar(nombres))
    return f'{ramo["nombre"]}: PEP, controles y pautas', ". ".join(partes + [f'Nivel {ramo["nivel"]} del módulo básico']) + "."


def huella(archivo):
    return hashlib.sha256(archivo.read_bytes()).hexdigest()[:10]


def pagina(banco, ramo=None, videos=False):
    titulo, texto = resumen(banco, ramo, videos)
    direccion = URL + (ramo["id"] + "/" if ramo else "") + ("videos/" if videos else "")
    raiz = "../../" if videos else "../" if ramo else ""
    imagen = IMAGENES / f'{ramo["id"] if ramo else "general"}{"-videos" if videos else ""}.png'
    if not imagen.exists():
        imagen = IMAGENES / "general.png"
    datos = [("property", "og:type", "website"), ("property", "og:site_name", "Banco de evaluaciones"), ("property", "og:locale", "es_CL"),
             ("property", "og:url", direccion), ("property", "og:title", titulo), ("property", "og:description", texto)]
    if imagen.exists():
        datos += [("property", "og:image", f"{URL}compartir/{imagen.name}?v={huella(imagen)}"), ("property", "og:image:type", "image/png"),
                  ("property", "og:image:width", "1200"), ("property", "og:image:height", "630"), ("property", "og:image:alt", titulo),
                  ("name", "twitter:card", "summary_large_image")]
    cabeza = [f'<meta name="description" content="{html.escape(texto)}">', f'<link rel="canonical" href="{direccion}">']
    cabeza += [f'<meta {tipo}="{nombre}" content="{html.escape(valor)}">' for tipo, nombre, valor in datos]
    p = (AQUI / "index.html").read_text(encoding="utf-8")
    if MARCA not in p:
        raise SystemExit("index.html ya no tiene la marca donde va la vista previa.")
    p = p.replace(MARCA, "\n".join(cabeza))
    if ramo:
        p = p.replace("<title>Banco de evaluaciones</title>", f'<title>Banco de evaluaciones · {html.escape(ramo["nombre"])}</title>')
        p = p.replace('href="./"', f'href="{raiz}"')
    for a in ARCHIVOS:  # con la huella en el nombre, el navegador nunca mezcla archivos viejos con nuevos
        p = p.replace(f'"{a}"', f'"{raiz}{a}?v={huella(AQUI / a)}"')
    return p


def fotografiar(nombre):
    """Crea compartir/<nombre>.png con Chrome. Devuelve False si no se pudo."""
    chrome = next((c for c in map(shutil.which, NAVEGADORES) if c), None)
    if not chrome:
        return False
    IMAGENES.mkdir(exist_ok=True)
    destino = IMAGENES / f"{nombre}.png"
    direccion = (AQUI / "tarjeta.html").as_uri() + ("" if nombre == "general" else "?ramo=" + nombre.replace("-videos", "&parte=videos"))
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as perfil:
        try:
            subprocess.run([chrome, "--headless", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1200,630",
                            "--virtual-time-budget=8000", f"--user-data-dir={perfil}", f"--screenshot={destino}", direccion],
                           check=True, timeout=60, capture_output=True)
        except (subprocess.SubprocessError, OSError) as e:
            print("No se pudo crear la imagen de", nombre, e)
    return destino.exists()


def imagenes(banco):
    return ["general"] + [r["id"] for r in banco["ramos"]] + [r["id"] + "-videos" for r in banco["ramos"] if "videos" in r]


def armar(destino):
    banco = leer_banco()
    for n in imagenes(banco):
        if not (IMAGENES / f"{n}.png").exists():  # ramo nuevo: si falla, usa la imagen general
            print("Imagen nueva:", n, fotografiar(n))
    destino.mkdir(parents=True, exist_ok=True)
    for a in ARCHIVOS:
        shutil.copy(AQUI / a, destino)
    shutil.copytree(IMAGENES, destino / "compartir", dirs_exist_ok=True)
    (destino / "index.html").write_text(pagina(banco), encoding="utf-8")
    for r in banco["ramos"]:
        (destino / r["id"]).mkdir(exist_ok=True)
        (destino / r["id"] / "index.html").write_text(pagina(banco, r), encoding="utf-8")
        if "videos" in r:
            (destino / r["id"] / "videos").mkdir(exist_ok=True)
            (destino / r["id"] / "videos" / "index.html").write_text(pagina(banco, r, True), encoding="utf-8")
    print("Sitio listo:", len(imagenes(banco)), "páginas")


if __name__ == "__main__":
    if sys.argv[1:] == ["--imagenes"]:
        for n in imagenes(leer_banco()):
            print(n, fotografiar(n))
    else:
        armar(Path(sys.argv[1] if len(sys.argv) > 1 else "_sitio"))

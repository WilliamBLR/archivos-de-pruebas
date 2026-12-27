"""Muestra la página en http://localhost:8765 y relee el Drive cada 5 minutos.

Uso:  python servidor.py
"""
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import actualizar
import paginas

CADA = 5 * 60


class Pagina(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        # la portada y cada ramo se arman al momento, igual que en el sitio publicado
        partes = [p for p in self.path.split("?")[0].split("/") if p]
        if len(partes) < 2 or partes[1:] == ["videos"]:
            banco = paginas.leer_banco()
            ramo = next((r for r in banco["ramos"] if partes[:1] == [r["id"]]), None)
            videos = bool(ramo and partes[1:] and "videos" in ramo)
            if ramo and not self.path.split("?")[0].endswith("/"):
                self.send_response(301)
                self.send_header("Location", "/" + "/".join(partes) + "/")
                return self.end_headers()
            if ramo and (videos or not partes[1:]) or not partes:
                cuerpo = paginas.pagina(banco, ramo, videos).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(cuerpo)))
                self.end_headers()
                return self.wfile.write(cuerpo)
        super().do_GET()

    def log_message(self, *args):
        pass


def vigilar():
    while True:
        try:
            print(time.strftime("%H:%M"), "leyendo el Drive", flush=True)
            actualizar.main()
        except Exception as e:  # sin internet o Drive caído: se queda la última lista buena
            print("No se pudo actualizar, sigo con la lista anterior:", e, flush=True)
        time.sleep(CADA)


if __name__ == "__main__":
    threading.Thread(target=vigilar, daemon=True).start()
    ThreadingHTTPServer(("127.0.0.1", 8765), partial(Pagina, directory=str(actualizar.AQUI))).serve_forever()

"""Muestra la página en http://localhost:8765 y relee el Drive cada 5 minutos.

Uso:  python servidor.py
"""
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import actualizar

CADA = 5 * 60


class Pagina(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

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

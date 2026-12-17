"""Deploy the school frontend only. Never sync or delete the document root."""
import io
import json
import os
import secrets
import socket
import ssl
from ftplib import FTP_TLS
from pathlib import Path
from urllib.request import urlopen

HOST = "okulsporlari.orduoryantiring.com.tr"
ROOT = Path("okul-sporlari-ui/dist")


def read(path):
    url = f"https://{HOST}/{path}"
    with urlopen(url, timeout=25) as response:
        if response.url != url:
            raise RuntimeError("Beklenmeyen yönlendirme")
        return response.read()


def deploy(ftp):
    token = secrets.token_hex(16)
    probe = f"okul-{token}.txt"
    ftp.storbinary("STOR " + probe, io.BytesIO(token.encode()))
    try:
        if read(probe) != token.encode():
            raise RuntimeError("FTP dizini okul alt alanıyla eşleşmiyor")
    finally:
        ftp.delete(probe)

    def upload(path):
        # Yarım yüklenen dosyalar, özellikle PHP kaynağı, yayınlanmasın.
        tmp = f".okul-{token}.php" if path.endswith(".php") else f".okul-{token}.tmp"
        with (ROOT / path).open("rb") as source:
            ftp.storbinary("STOR " + tmp, source)
        ftp.rename(tmp, path)

    names = {name.strip("/") for name in ftp.nlst()}
    for folder in ("assets", "api"):
        if folder not in names:
            ftp.mkd(folder)
    for file in sorted((ROOT / "assets").iterdir()):
        upload("assets/" + file.name)
    upload("api/index.php")
    upload("api/.htaccess")
    for route, key in (("home", "events"), ("directory", "districts")):
        data = json.loads(read(f"api/school/{route}?check={token}"))
        if not isinstance(data.get(key), list):
            raise RuntimeError("Okul API yanıtı geçersiz")
    # İlk yayında statik önizleme, sonrakilerde eski sürüm bu adıma kadar kalır.
    upload("index.html")
    if read("?check=" + token) != (ROOT / "index.html").read_bytes():
        raise RuntimeError("Yayınlanan sayfa doğrulanamadı")


if __name__ == "__main__":
    if not all(os.getenv(k) for k in ("FTP_SERVER", "FTP_OKUL_USER", "FTP_OKUL_PASS")):
        raise SystemExit("Okul FTP ayarları eksik")
    ip = socket.gethostbyname(os.environ["FTP_SERVER"])
    if ip not in socket.gethostbyname_ex(HOST)[2]:
        raise SystemExit("FTP ve alt alan IP adresleri farklı")
    with FTP_TLS(context=ssl.create_default_context(), timeout=30) as client:
        client.connect(ip, 21)
        # Paylaşımlı sunucunun önizleme yayınında doğrulanan sertifika adı.
        client.host = "talita.veridyen.com"
        client.login(os.environ["FTP_OKUL_USER"], os.environ["FTP_OKUL_PASS"])
        client.prot_p()
        deploy(client)

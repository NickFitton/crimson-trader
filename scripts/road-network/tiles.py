"""Cache the zoom 16 mainland tiles needed by the road tracer."""

import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests
from PIL import Image
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

X = range(32627, 32687)
Y = range(32575, 32641)
URL = "https://tiles.mapgenie.io/games/crimson-desert/pywel/v5/16/{y}/{x}.jpg"
local = threading.local()


def download(workdir):
    folder = Path(workdir) / "z16"
    folder.mkdir(exist_ok=True, parents=True)

    def fetch(xy):
        x, y = xy
        path = folder / f"{y}_{x}.jpg"
        if path.exists():
            return
        if not hasattr(local, "session"):
            local.session = requests.Session()
            local.session.mount(
                "https://",
                HTTPAdapter(
                    max_retries=Retry(
                        total=3,
                        backoff_factor=1,
                        status_forcelist=[429, 500, 502, 503, 504],
                    )
                ),
            )
        response = local.session.get(URL.format(x=x, y=y), timeout=20)
        response.raise_for_status()
        tmp = path.with_suffix(".part")
        tmp.write_bytes(response.content)
        with Image.open(tmp) as tile:
            tile.load()
            if tile.size != (256, 256):
                raise ValueError(path)
        tmp.replace(path)

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(fetch, [(x, y) for y in Y for x in X]))
    return folder

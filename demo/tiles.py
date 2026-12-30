"""Cuts one cloud-free Sentinel-2 scene into web map tiles for the online demo: python demo/tiles.py <out>
Needs rasterio, pyproj and pillow. Copernicus Sentinel data is free to share with its credit line."""
import json, math, sys
from pathlib import Path
import numpy as np, rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT

SCENE = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/39/S/VB/2026/7/S2B_39SVB_20260703_0_L2A/TCI.tif"
HALF = 20037508.342789244
out = Path(sys.argv[1])
v = json.loads(Path("public/data/village.json").read_text())
xs, ys = [p["c"][0] + v["x0"] for p in v["parcels"]], [p["c"][1] + v["y0"] for p in v["parcels"]]
x, y = Transformer.from_crs(32600 + v["zone"], 3857, always_xy=True).transform((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
R = 4500  # Mercator metres around the middle of the village

with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), rasterio.open(SCENE) as scene:
    z, side = 13, 1024  # as sharp as ordinary tiles of zoom 15
    size = 2 * HALF / 2**z
    a, b = (int((x - R + HALF) // size), int((x + R + HALF) // size)), (int((HALF - y - R) // size), int((HALF - y + R) // size))
    w, h = (a[1] - a[0] + 1) * side, (b[1] - b[0] + 1) * side
    box = (a[0] * size - HALF, HALF - (b[1] + 1) * size, (a[1] + 1) * size - HALF, HALF - b[0] * size)
    with WarpedVRT(scene, crs="EPSG:3857", transform=from_bounds(*box, w, h), width=w, height=h, resampling=Resampling.cubic) as warped:
        photo = np.moveaxis(warped.read(), 0, 2)
photo = (255 * np.clip(photo / 200, 0, 1) ** 0.62).astype("uint8")  # the raw scene is dark
out.mkdir(parents=True, exist_ok=True)
for i in range(a[0], a[1] + 1):
    for j in range(b[0], b[1] + 1):
        r, c = (j - b[0]) * side, (i - a[0]) * side
        Image.fromarray(photo[r : r + side, c : c + side]).save(out / f"{i}-{j}.jpg", quality=82)

# /// script
# requires-python = ">=3.11"
# dependencies = ["rasterio>=1.4", "scipy>=1.14"]
# ///
"""Rebuild the game grids with 'uv run scripts/bay-terrain.py [path-to-tif]'.

Source: USGS 3DEP, 1 arc-second, n38w123 (August 2025), public domain.
https://www.usgs.gov/3dep-product-news
Only the sampled heights are shipped. No download or GIS tools during site builds.
"""
import hashlib
import math
import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlretrieve

import numpy as np
import rasterio
from scipy.ndimage import map_coordinates

URL = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/current/n38w123/USGS_1_n38w123.tif"
SHA256 = "9b00c16eeb5defde2296e103ec7efd126923fc9f3e976b14a79259e301584af8"
OUT = Path(__file__).resolve().parents[1] / "public" / "terrain"
# Local tangent grids, centered on longitude / latitude, with square cells in meters.
COURSES = [("gate", -122.442, 37.789, 35), ("berkeley", -122.271, 37.872, 25),
           ("tam", -122.613, 37.914, 23)]
W, H = 681, 361


def build(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA256:
        raise ValueError("The upstream tile changed. Check the DEM version and holes before rebuilding.")
    OUT.mkdir(parents=True, exist_ok=True)
    with rasterio.open(path) as dem:
        assert dem.crs.to_epsg() == 4269
        grid = dem.read(1)
        for name, lon, lat, step in COURSES:
            dx = step / (111320 * math.cos(math.radians(lat)))
            dy = step / 111000
            west, north = lon - (W // 2) * dx, lat + (H // 2) * dy
            y, x = np.mgrid[:H, :W]
            col, row = ~dem.transform * (west + x * dx, north - y * dy)
            z = map_coordinates(grid, (row - 0.5, col - 0.5), order=1, cval=np.nan)
            assert np.isfinite(z).all() and z.min() > -100 and z.max() < 1000
            # Little endian header followed by row-major decimeters. Sea level is a hazard.
            header = struct.pack("<HHIdddd", W, H, step, west, north, dx, dy)
            data = np.rint(np.maximum(z, 0) * 10).astype("<u2")
            (OUT / f"{name}.bin").write_bytes(header + data.tobytes())


if __name__ == "__main__":
    with TemporaryDirectory() as folder:
        if len(sys.argv) > 1:
            build(Path(sys.argv[1]))
        else:
            tile = Path(folder) / "usgs.tif"
            urlretrieve(URL, tile)
            build(tile)

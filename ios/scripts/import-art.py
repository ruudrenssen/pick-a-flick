"""Builds the asset catalog's artwork and title lettering from the web app's
copies, so both apps show the same pictures.

    pip install Pillow
    python3 ios/scripts/import-art.py

Artwork comes from web/src/assets/art/*-900.webp (as JPEG), lettering from
web/src/assets/titles/*.webp (as PNG, keeping its transparency). The output is
committed; run it again when the web artwork changes.
"""
import json
import os

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
WEB = os.path.join(ROOT, "web", "src", "assets")
OUT = os.path.join(ROOT, "ios", "PickAFlick", "Resources", "Assets.xcassets")


def imageset(name, src):
    folder = os.path.join(OUT, f"{name}.imageset")
    os.makedirs(folder, exist_ok=True)
    image = Image.open(src)
    ext = "png" if image.mode == "RGBA" else "jpg"
    options = {"optimize": True} if ext == "png" else {"quality": 85, "optimize": True}
    image.save(os.path.join(folder, f"{name}.{ext}"), **options)
    with open(os.path.join(folder, "Contents.json"), "w") as contents:
        json.dump({"images": [{"filename": f"{name}.{ext}", "idiom": "universal"}],
                   "info": {"author": "xcode", "version": 1}}, contents, indent=2)
    print(name, image.size, image.mode)


for file in sorted(os.listdir(os.path.join(WEB, "art"))):
    if file.endswith("-900.webp"):
        imageset("art-" + file[: -len("-900.webp")], os.path.join(WEB, "art", file))
for file in sorted(os.listdir(os.path.join(WEB, "titles"))):
    if file.endswith(".webp"):
        imageset("title-" + file[: -len(".webp")], os.path.join(WEB, "titles", file))

"""Fit generated RGBA stickers to LINE's 370x320 canvas, with 10px margins."""
import json
import sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent
for entry in json.loads(Path(sys.argv[1]).read_text()):
    source = Image.open(entry['source']).convert('RGBA')
    # Ignore nearly invisible generation speckles when measuring the artwork.
    bounds = source.getchannel('A').point(lambda value: 255 if value >= 16 else 0).getbbox()
    if not bounds:
        raise ValueError(f"Empty image: {entry['name']}")
    bounds = (max(0, bounds[0]-4), max(0, bounds[1]-4), min(source.width, bounds[2]+4), min(source.height, bounds[3]+4))
    artwork = source.crop(bounds)
    artwork.thumbnail((350, 300), Image.Resampling.LANCZOS)
    output = Image.new('RGBA', (370, 320), (0, 0, 0, 0))
    output.paste(artwork, ((370-artwork.width)//2, (320-artwork.height)//2))
    destination = root / entry['name']
    output.save(destination, optimize=True)
    box = output.getchannel('A').getbbox()
    margins = (box[0], box[1], 370-box[2], 320-box[3])
    assert min(margins) >= 10, margins
    assert output.getchannel('A').getextrema() == (0, 255)
    print(f"{destination.name}: {output.width}x{output.height}, RGBA, margins={margins}, {destination.stat().st_size} bytes")

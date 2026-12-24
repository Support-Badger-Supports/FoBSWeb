#!/usr/bin/env python3
"""FoBS image pipeline: EXIF-correct, resize, responsive variants, ledger rows.
Usage: python3 imgpipe.py <staged_source_dir> <site_images_dir> <page> <section> <alt> [--max 5]
Each processed image emits: name-960.webp, name-480.webp, name.jpg (max 1600w, q82)
and prints a ledger row (id | source | sha256-8 | page | section | alt | provenance=CHECK)."""
import sys, os, hashlib, pathlib
from PIL import Image, ImageOps

def process(src, outdir, stem):
    im = Image.open(src)
    im = ImageOps.exif_transpose(im)          # EXIF rotation corrected
    im = im.convert('RGB')
    w, h = im.size
    def save(scale_w, suffix, fmt, q):
        if w > scale_w:
            r = im.resize((scale_w, int(h*scale_w/w)), Image.LANCZOS)
        else:
            r = im
        p = os.path.join(outdir, f"{stem}{suffix}")
        r.save(p, fmt, quality=q, method=6) if fmt=='WEBP' else r.save(p, fmt, quality=q, optimize=True)
        return p
    save(1600, '.jpg', 'JPEG', 82)
    save(960, '-960.webp', 'WEBP', 80)
    save(480, '-480.webp', 'WEBP', 78)
    return hashlib.sha256(open(src,'rb').read()).hexdigest()[:8]

if __name__ == '__main__':
    srcdir, outdir, page, section, alt = sys.argv[1:6]
    n = int(sys.argv[sys.argv.index('--max')+1]) if '--max' in sys.argv else 999
    done = 0
    for f in sorted(pathlib.Path(srcdir).rglob('*')):
        if f.suffix.lower() not in ('.jpg','.jpeg','.png','.heic'): continue
        if done >= n: break
        stem = f.stem.lower().replace(' ','-')
        h = process(str(f), outdir, stem)
        print(f"| {stem} | {f.name} | {h} | {page} | {section} | {alt} | CHECK |")
        done += 1

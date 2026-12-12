"""Validate the published data, embedded copy and actual image responses."""
import argparse
import io
import json
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAX_BYTES = 12 * 1024 * 1024

def validate_data(data):
    errors = []
    if not isinstance(data, dict):
        return ['Data must be an object']
    regions, places = data.get('regions'), data.get('places')
    if not isinstance(regions, list) or not regions or not all(isinstance(r, str) and r.strip() for r in regions):
        return ['regions must be a nonempty array of strings']
    if len(regions) != len(set(regions)):
        errors.append('Duplicate regions')
    if not isinstance(places, list) or not places:
        return errors + ['places must be a nonempty array']
    seen = set()
    for i, place in enumerate(places):
        label = f'places[{i}]'
        if not isinstance(place, dict):
            errors.append(f'{label}: must be an object')
            continue
        label += ' ' + str(place.get('name', '(unnamed)'))
        for key in ('region', 'name', 'desc', 'image'):
            if not isinstance(place.get(key), str) or not place[key].strip():
                errors.append(f'{label}: {key} must be a nonempty string')
        if type(place.get('indoor')) is not bool:
            errors.append(f'{label}: indoor must be true or false')
        if isinstance(place.get('region'), str) and place['region'] not in regions:
            errors.append(f'{label}: unknown region')
        if all(isinstance(place.get(k), str) for k in ('region', 'name')):
            key = (place['region'], place['name'])
            if key in seen:
                errors.append(f'{label}: duplicate region/name')
            seen.add(key)
    return errors

def decode_image(raw, content_type, label):
    if len(raw) > MAX_BYTES:
        raise ValueError('image exceeds 12 MB')
    if 'svg' in content_type or label.lower().endswith('.svg'):
        svg = ET.fromstring(raw)
        if svg.tag != '{http://www.w3.org/2000/svg}svg':
            raise ValueError('not an SVG image')
    else:
        from PIL import Image
        with Image.open(io.BytesIO(raw)) as image:
            image.verify()
        with Image.open(io.BytesIO(raw)) as image:
            image.load()
            if min(image.size) < 1:
                raise ValueError('empty image')

def check_image(url):
    if url.startswith('https://'):
        error = None
        for attempt in range(3):
            try:
                request = urllib.request.Request(url, headers={'User-Agent': 'WeekendPlacesDataCheck/1.0 (https://github.com/dongrami12341/weekend-places)', 'Accept': 'image/*'})
                with urllib.request.urlopen(request, timeout=20) as response:
                    if not response.headers.get_content_type().startswith('image/'):
                        raise ValueError('response Content-Type is not image/*')
                    decode_image(response.read(MAX_BYTES + 1), response.headers.get_content_type(), url)
                return None
            except Exception as exc:
                error = exc
                if attempt < 2:
                    time.sleep(2 ** attempt)
        return f'{url}: {error}'
    if '://' in url or url.startswith(('/', '//')):
        return f'{url}: use HTTPS or a repository-relative image path'
    try:
        path = (ROOT / url).resolve()
        path.relative_to(ROOT)
        if path.suffix.lower() not in ('.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif'):
            raise ValueError('unsupported image extension')
        decode_image(path.read_bytes(), '', url)
        return None
    except Exception as exc:
        return f'{url}: {exc}'

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--offline', action='store_true', help='Skip external image requests; CI always checks them')
    args = parser.parse_args()
    data = json.loads((ROOT / 'data/places.json').read_text(encoding='utf-8-sig'))
    errors = validate_data(data)
    html = (ROOT / 'index.html').read_text(encoding='utf-8-sig')
    embedded = re.search(r'<script id="places-data" type="application/json">([\s\S]*?)</script>', html)
    if not embedded or json.loads(embedded[1]) != data:
        errors.append('index.html embedded JSON differs from data/places.json; run sync-data.ps1')
    if not errors:
        urls = sorted({p['image'] for p in data['places']})
        selected = [u for u in urls if not (args.offline and u.startswith('https://'))]
        with ThreadPoolExecutor(max_workers=3) as pool:
            errors.extend(error for error in pool.map(check_image, selected) if error)
    if errors:
        for error in errors:
            print('ERROR:', error)
        return 1
    print(f"PASS: {len(data['places'])} places, required fields, indoor flags, unique names, embedded data and images" + (' (external requests skipped)' if args.offline else ''))
    return 0

if __name__ == '__main__':
    sys.exit(main())

"""Build web previews and publish the same photo catalog to both static pages."""

from html import escape
import json
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / 'images'
PHOTOGRAPHY = IMAGES / 'photography'
PHOTO_FORMATS = {'.png', '.jpg', '.jpeg', '.webp'}
GRID_SIZES = '(min-width: 901px) 29vw, (min-width: 581px) 44vw, 90vw'
COVER_SIZES = '(min-width: 761px) 44vw, 88vw'


def url(path):
    return quote(path.relative_to(ROOT).as_posix())


def build_previews(source, widths):
    relative = source.relative_to(IMAGES)
    photo = relative.parts[0] == 'photography'
    name = source.name if photo and source.suffix.lower() != '.png' else source.stem
    folder = IMAGES / 'previews' / relative.parent
    folder.mkdir(parents=True, exist_ok=True)
    modified = source.stat().st_mtime_ns
    with Image.open(source) as original:
        swaps_dimensions = original.getexif().get(274) in {5, 6, 7, 8}
        size = original.size[::-1] if swaps_dimensions else original.size
        image = None
        sources = {}
        for width in widths:
            output = folder / f'{name}-{width}.webp'
            if not output.exists() or output.stat().st_mtime_ns < modified:
                if image is None:
                    image = ImageOps.exif_transpose(original).convert('RGB')
                preview = image.copy()
                preview.thumbnail((width, width), Image.Resampling.LANCZOS)
                preview.save(output, 'WEBP', quality=88, method=6)
                preview_width = preview.width
            else:
                with Image.open(output) as preview:
                    preview_width = preview.width
            sources[width] = (url(output), preview_width)
    return size, sources


def read_albums():
    settings = json.loads((PHOTOGRAPHY / 'albums.json').read_text(encoding='utf-8'))
    folders = {folder.name: folder for folder in sorted(PHOTOGRAPHY.iterdir()) if folder.is_dir()}
    ordered_names = dict.fromkeys([*settings, *folders])
    albums = []
    for name in ordered_names:
        if name not in folders:
            continue
        config = settings.get(name, {})
        cover = config.get('cover')
        metadata = config.get('photos', {})
        photos = []
        for source in sorted(folders[name].iterdir(), key=lambda path: (path.name != cover, path.name)):
            if not source.is_file() or source.suffix.lower() not in PHOTO_FORMATS:
                continue
            size, previews = build_previews(source, (480, 1440))
            photos.append((url(source), size, previews, metadata.get(source.name, {})))
        if photos:
            albums.append((f'album-{quote(name, safe="")}', config.get('title', name), photos))
    return albums


def photo_image(photo, alt, *, css_class='', sizes=''):
    _, (width, height), previews, _ = photo
    class_attr = f' class="{css_class}"' if css_class else ''
    responsive = ''
    if sizes:
        preview_widths = {value: src for src, value in previews.values()}
        srcset = ', '.join(f'{src} {value}w' for value, src in preview_widths.items())
        responsive = f' srcset="{srcset}" sizes="{sizes}"'
    return (f'<img{class_attr} src="{previews[480][0]}"{responsive} alt="{escape(alt)}" '
            f'width="{width}" height="{height}" loading="lazy" decoding="async">')


def album_card(album):
    fragment, title, photos = album
    layers = ['cover', 'middle', 'rear']
    frames = [
        photo_image(photo, '', css_class=f'album-layer album-layer-{layer}',
                    sizes=COVER_SIZES if layer == 'cover' else '')
        for layer, photo in reversed(list(zip(layers, photos)))
    ]
    carousel = []
    if len(photos) > 1:
        carousel = [
            '                    <span class="album-announcement" role="status"></span>',
            '                    <template class="album-photos">',
            *[f'                        {photo_image(photo, "", sizes=COVER_SIZES)}' for photo in photos],
            '                    </template>',
        ]
    return '\n'.join([
        '                <article class="album-card">',
        f'                    <a class="album-entry" href="gallery.html#{quote(fragment)}" draggable="false">',
        '                        <span class="album-stack" aria-hidden="true"><span class="album-frame">',
        *[f'                            {frame}' for frame in frames],
        '                        </span></span>',
        '                        <div class="album-label">',
        f'                            <div><h3>{escape(title)}</h3><span class="album-count">{len(photos)} 张照片</span></div>',
        '                            <span class="album-arrow" aria-hidden="true">↗</span>',
        '                        </div>',
        '                    </a>',
        *carousel,
        '                </article>',
    ])


def gallery_album(album):
    fragment, title, photos = album
    cards = []
    for index, photo in enumerate(photos, start=1):
        source, _, _, info = photo
        photo_title = info.get('title', '')
        caption = info.get('caption', '')
        alt = info.get('alt') or photo_title or f'{title}中的照片'
        label = f'放大查看：{photo_title}' if photo_title else f'放大查看{title}第 {index} 张照片'
        image = photo_image(photo, alt, sizes=GRID_SIZES)
        cards.append(
            f'                <a class="gallery-photo photo-link" href="{source}" '
            f'data-title="{escape(photo_title)}" data-caption="{escape(caption)}" aria-label="{escape(label)}">\n'
            f'                    {image}\n'
            '                    <span class="photo-open" aria-hidden="true">↗</span>\n'
            '                </a>'
        )
    return '\n'.join([
        f'        <section class="gallery-album" id="{escape(fragment)}">',
        f'            <h2 class="gallery-album-title">{escape(title)}</h2>',
        '            <div class="gallery-collection">',
        *cards,
        '            </div>',
        '        </section>',
    ])


def gallery_catalog(albums):
    filters = [
        f'                <a href="#{quote(fragment)}">{escape(title)}</a>'
        for fragment, title, _ in albums
    ]
    total = sum(len(photos) for _, _, photos in albums)
    return '\n'.join([
        '        <div class="gallery-toolbar" id="collection">',
        '            <div class="gallery-filters" role="group" aria-label="浏览相册">',
        '                <a href="#collection">全部影像</a>',
        *filters,
        '            </div>',
        f'            <p class="gallery-total" role="status">{total} 张照片</p>',
        '        </div>',
        *[gallery_album(album) for album in albums],
    ])


def publish(filename, marker, content):
    page = ROOT / filename
    original = page.read_text(encoding='utf-8')
    start = f'<!-- BEGIN GENERATED {marker} -->'
    end = f'<!-- END GENERATED {marker} -->'
    before, generated = original.split(start, 1)
    old_content, after = generated.split(end, 1)
    closing_indent = old_content.rsplit('\n', 1)[-1]
    output = f'{before}{start}\n{content}\n{closing_indent}{end}{after}'
    if output != original:
        page.write_text(output, encoding='utf-8', newline='\n')


def main():
    build_previews(IMAGES / 'avatar.jpg', (480,))
    for folder in ('hero', 'projects'):
        for source in sorted((IMAGES / folder).glob('*.png')):
            build_previews(source, (1920,))
    albums = read_albums()
    publish('code.html', 'ALBUMS', '\n'.join(map(album_card, albums)))
    publish('gallery.html', 'GALLERY', gallery_catalog(albums))
    print(f'{len(albums)} albums, {sum(len(photos) for _, _, photos in albums)} photos')


if __name__ == '__main__':
    main()

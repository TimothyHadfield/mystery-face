"""Build the "things" groups (places, food, stores, cars, animals, consoles: decks/<groupId>/) from
tools/groups/things.txt. Same pipeline as the people groups (tools/groups/sports.py): Wikipedia lead
image, free-licence Wikimedia Commons files only, credit kept, 12-month English Wikipedia pageviews
as fame. No face detection: a thing is cropped to a centred square ("crop"), or shown whole on a
blurred copy of itself ("fit", for wide things like cars, consoles and flags).

Tim, 2026-12-16: "I want to add non-character categories to guess who. things like maybe places,
snacks, stores, cars, etc."

Usage:
  python -I tools/groups/things.py fetch <cache_dir>                 lead images, licences, downloads, pageviews
  python -I tools/groups/things.py build <cache_dir> <sheet_dir> [groupIds...]

things.txt:
  @id | Title | cat | tag | kind | crop|fit|flag [| photo]   (flag = whole picture on a plain light card)
      photo = the article's lead picture is often a logo: use a photo from the article instead
  Wikipedia title | from | name=Shown name | file=Commons file | crop=cx,cy,side | fit=width-fraction
      crop: centre x, y (fractions of width, height) and side (fraction of the width)
      fit:  keep this much of the width (default 1 = the whole picture)
"""
import importlib.util, json, os, re, shutil, sys, time, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
ROOT = os.path.dirname(TOOLS)


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(TOOLS, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


fetch = _load("deckfetch", "deck-fetch.py")
PV_FROM, PV_TO = "2025110100", "2026103100"
LOGO = re.compile(r"(logo|wordmark|emblem|symbol|icon|\.svg$)", re.I)
NOT_PHOTO = re.compile(r"(logo|wordmark|emblem|symbol|icon|map|locator|signature|chart|graph|diagram|flag|seal|\.svg$|\.gif$|\.tiff?$|\.webm$|\.ogg$|\.pdf$)", re.I)
GOOD_PHOTO = re.compile(r"(store|storefront|shop|restaurant|exterior|location|building|front|supercenter|market|branch|outlet|entrance|drive|signage|sign)", re.I)


def load_groups():
    groups, cur = [], None
    for line in open(os.path.join(HERE, "things.txt"), encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("|")]
        if line.startswith("@"):
            cur = {"id": parts[0][1:].strip(), "title": parts[1], "cat": parts[2], "tag": parts[3], "kind": parts[4],
                   "mode": parts[5], "photo": "photo" in parts[6:], "people": []}
            groups.append(cur)
            continue
        title, frm = parts[0], parts[1]
        name = re.sub(r"\s*\(.*\)$", "", title)
        p = {"title": title, "name": name, "from": frm[:40]}
        for extra in parts[2:]:
            if extra.startswith("name="):
                p["name"] = extra[5:]
            elif extra.startswith("file="):
                p["file"] = extra[5:]
            elif extra.startswith("crop="):
                p["crop"] = [float(v) for v in extra[5:].split(",")]
            elif extra.startswith("fit="):
                p["fit"] = float(extra[4:])
        p["id"] = fetch.slug(p["name"])[:40]
        p["photo"] = cur["photo"]
        cur["people"].append(p)
    return groups


def all_items(groups):
    by = {}
    for g in groups:
        for p in g["people"]:
            q = by.setdefault(p["title"], dict(p))
            for k in ("file", "crop", "fit"):
                if k in p:
                    q[k] = p[k]
            q["photo"] = q.get("photo") or p["photo"]
    return by


def commons_info(files):
    """{asked file name: imageinfo dict or None} for up to 40 Commons files (follows redirects)."""
    out = {}
    q = urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "titles": "|".join("File:" + f for f in files),
                                "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 900})
    d = fetch.get("https://commons.wikimedia.org/w/api.php?" + q)["query"]
    alias = {}
    for k in ("normalized", "redirects"):
        for n in d.get(k, []):
            alias[n["from"]] = n["to"]
    pages = {pg["title"]: pg for pg in d["pages"].values()}
    for f in files:
        t = "File:" + f
        while t in alias:
            t = alias[t]
        pg = pages.get(t)
        out[f] = pg["imageinfo"][0] if pg and "imageinfo" in pg else None
    return out


def licence_of(ii):
    em = ii.get("extmetadata", {})
    lic = fetch.text(em.get("LicenseShortName", {}).get("value"))
    nonfree = fetch.text(em.get("NonFree", {}).get("value"))
    ok = nonfree.lower() != "true" and bool(fetch.FREE.match(lic))
    return ok, {"license": lic, "licenseUrl": fetch.text(em.get("LicenseUrl", {}).get("value")),
                "author": fetch.text(em.get("Artist", {}).get("value")) or fetch.text(em.get("Credit", {}).get("value")) or "Unknown",
                "source": ii.get("descriptionurl"), "thumb": ii.get("thumburl") or ii.get("url"),
                "w": ii.get("width"), "h": ii.get("height")}


def article_photo(canon):
    """The best free photo used in the article (for stores and restaurants, whose lead picture is a logo)."""
    q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "images", "imlimit": 100, "titles": canon})
    d = fetch.get("https://en.wikipedia.org/w/api.php?" + q)["query"]["pages"]
    files = [im["title"][5:] for pg in d.values() for im in pg.get("images", [])]
    files = [f for f in files if not NOT_PHOTO.search(f)]
    if not files:
        return None, None
    info = {}
    for i in range(0, len(files), 40):
        info.update(commons_info(files[i:i + 40]))
        time.sleep(0.3)
    best = None
    for f in files:
        ii = info.get(f)
        if not ii:
            continue
        ok, m = licence_of(ii)
        if not ok or not m["w"] or m["w"] < 500 or m["h"] < 350:
            continue
        score = (2 if GOOD_PHOTO.search(f) else 0) + (1 if fetch.slug(canon.split(" (")[0])[:6] in fetch.slug(f) else 0)
        if not best or score > best[0]:
            best = (score, f, m)
    return (best[1], best[2]) if best else (None, None)


def do_fetch(cache):
    os.makedirs(os.path.join(cache, "src"), exist_ok=True)
    meta_path = os.path.join(cache, "meta.json")
    meta = json.load(open(meta_path, encoding="utf-8")) if os.path.exists(meta_path) else {}
    items = all_items(load_groups())
    titles = list(items)

    # 1. canonical title + free lead image (40 titles a request)
    todo = [t for t in titles if t not in meta or meta[t].get("want") != items[t].get("file")]
    for i in range(0, len(todo), 40):
        batch = todo[i:i + 40]
        q = urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "prop": "pageimages",
                                    "piprop": "name", "pilicense": "free", "titles": "|".join(batch)})
        d = fetch.get("https://en.wikipedia.org/w/api.php?" + q)["query"]
        alias = {}
        for k in ("normalized", "redirects"):
            for n in d.get(k, []):
                alias[n["from"]] = n["to"]
        pages = {pg["title"]: pg for pg in d["pages"].values()}
        for t in batch:
            c = t
            while c in alias:
                c = alias[c]
            pg = pages.get(c, {})
            meta[t] = {"canon": c, "missing": "missing" in pg, "want": items[t].get("file"),
                       "file": items[t].get("file") or pg.get("pageimage")}
        time.sleep(0.5)

    # 1b. stores and restaurants: a logo lead picture -> a photo from the article
    for t in titles:
        m = meta[t]
        if items[t]["photo"] and not items[t].get("file") and not m.get("missing") and (not m.get("file") or LOGO.search(m["file"])) and not m.get("photoTried"):
            f, info = article_photo(m["canon"])
            m["photoTried"] = True
            m["logo"] = m.get("file")
            m["file"] = f
            m.pop("license", None)
            print("photo for", t, "->", f, flush=True)
            json.dump(meta, open(meta_path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)

    # 2. Commons licence + thumb url (40 files a request)
    need = [t for t in titles if meta[t].get("file") and "license" not in meta[t]]
    for i in range(0, len(need), 40):
        batch = need[i:i + 40]
        info = commons_info([meta[t]["file"].replace("_", " ") for t in batch])
        for t in batch:
            m = meta[t]
            ii = info.get(m["file"].replace("_", " "))
            if not ii:
                m["license"] = ""
                m["drop"] = "file not on Commons"
                continue
            ok, lic = licence_of(ii)
            m.update(lic)
            m.pop("drop", None)
            if not ok:
                m["drop"] = "licence not free: " + lic["license"]
        time.sleep(0.5)
    for t in titles:
        m = meta[t]
        if m.get("missing"):
            m["drop"] = "no Wikipedia article"
        elif not m.get("file"):
            m["drop"] = "no free picture on Wikipedia"

    # 3. downloads (one at a time)
    for t in titles:
        m = meta[t]
        if m.get("drop"):
            continue
        out = os.path.join(cache, "src", fetch.slug(t) + ".img")
        if os.path.exists(out) and m.get("got") == m["file"]:
            continue
        open(out, "wb").write(fetch.get(m["thumb"], binary=True))
        m["got"] = m["file"]
        print("got", t, m["license"], flush=True)
        time.sleep(0.3)
        json.dump(meta, open(meta_path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)

    # 4. pageviews (12 full months)
    for t in titles:
        m = meta[t]
        if m.get("missing") or "pv" in m:
            continue
        art = urllib.parse.quote(m["canon"].replace(" ", "_"), safe="")
        url = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/%s/monthly/%s/%s"
               % (art, PV_FROM, PV_TO))
        try:
            items_pv = fetch.get(url, tries=3)["items"]
            m["pv"] = int(sum(it["views"] for it in items_pv))
        except Exception as e:
            print("  pv failed", t, e)
        time.sleep(0.2)
    json.dump(meta, open(meta_path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    drops = {t: m["drop"] for t, m in meta.items() if t in items and m.get("drop")}
    print("items", len(titles), "dropped", len(drops))
    for k, v in drops.items():
        print("  DROP", k, "-", v)


def tile_of(im, mode, p):
    """The 256x256 card picture: a centred square, or the whole thing on a blurred copy of itself."""
    from PIL import Image, ImageFilter
    build = _load("deckbuild", "deck-build.py")
    W, H = im.size
    S = build.SIZE
    if "crop" in p:
        cx, cy, side = p["crop"]
        box = build.square(im, cx * W, cy * H, side * W)
        return im.crop(tuple(int(round(v)) for v in box)).resize((S, S), Image.LANCZOS)
    if mode == "crop":
        box = build.square(im, W / 2, H / 2, min(W, H))
        return im.crop(tuple(int(round(v)) for v in box)).resize((S, S), Image.LANCZOS)
    keep = p.get("fit", 1.0)
    if W > H:
        cw = max(H, W * keep)
        im = im.crop((int((W - cw) / 2), 0, int((W + cw) / 2), H))
    W, H = im.size
    k = S / max(W, H)
    fg = im.resize((max(1, round(W * k)), max(1, round(H * k))), Image.LANCZOS)
    # a flag sits on a plain light card; a product shot on a plain backdrop keeps that backdrop
    edge = [im.getpixel((x, y)) for x in range(0, W, max(1, W // 40)) for y in (0, H - 1)] + \
           [im.getpixel((x, y)) for y in range(0, H, max(1, H // 40)) for x in (0, W - 1)]
    mean = tuple(sum(c[i] for c in edge) / len(edge) for i in range(3))
    spread = max((sum((c[i] - mean[i]) ** 2 for c in edge) / len(edge)) ** 0.5 for i in range(3))
    if mode == "flag" or spread < 10:
        bg = Image.new("RGB", (S, S), (228, 232, 238) if mode == "flag" else tuple(int(v) for v in mean))
        bg.paste(fg, ((S - fg.size[0]) // 2, (S - fg.size[1]) // 2))
        return bg
    side = min(W, H)
    bg = im.crop((int((W - side) / 2), int((H - side) / 2), int((W + side) / 2), int((H + side) / 2))).resize((S, S), Image.LANCZOS)
    bg = bg.filter(ImageFilter.GaussianBlur(14))
    bg = Image.blend(bg, Image.new("RGB", (S, S), (255, 255, 255)), 0.25)
    bg.paste(fg, ((S - fg.size[0]) // 2, (S - fg.size[1]) // 2))
    return bg


def do_build(cache, sheets, only):
    build = _load("deckbuild", "deck-build.py")
    os.makedirs(sheets, exist_ok=True)
    meta = json.load(open(os.path.join(cache, "meta.json"), encoding="utf-8"))
    dropped, summary = [], []
    for g in load_groups():
        if only and g["id"] not in only:
            continue
        gdir = os.path.join(ROOT, "decks", g["id"])
        shutil.rmtree(gdir, ignore_errors=True)
        os.makedirs(os.path.join(gdir, "img"))
        people, seen = [], set()
        for p in g["people"]:
            m = meta.get(p["title"], {})
            if p["id"] in seen:
                dropped.append((g["id"], p["name"], "duplicate in group"))
                continue
            seen.add(p["id"])
            if m.get("drop") or "pv" not in m:
                dropped.append((g["id"], p["name"], m.get("drop", "no pageviews")))
                continue
            im = build.load_image(os.path.join(cache, "src", fetch.slug(p["title"]) + ".img"))
            data, _ = build.encode(tile_of(im, g["mode"], p))
            open(os.path.join(gdir, "img", p["id"] + ".webp"), "wb").write(data)
            people.append({"id": p["id"], "name": p["name"], "from": p["from"], "gender": "x", "kind": g["kind"],
                           "tags": [g["cat"], g["tag"]], "pv": m["pv"], "img": "img/%s.webp" % p["id"],
                           "credit": {"author": m["author"], "license": m["license"], "licenseUrl": m.get("licenseUrl", ""),
                                      "source": m["source"]}})
        n = len(people)
        for rank, e in enumerate(sorted(people, key=lambda e: -e["pv"])):
            e["fame"] = round(1 + 99 * (n - 1 - rank) / (n - 1)) if n > 1 else 100
        people.sort(key=lambda e: -e["fame"])
        deck = {"id": g["id"], "title": g["title"], "cat": g["cat"], "people": people}
        json.dump(deck, open(os.path.join(gdir, "deck.json"), "w", encoding="utf-8", newline="\n"), indent=1, ensure_ascii=False)
        summary.append((g["id"], g["title"], n))
        for k in range(0, n, 40):
            build.contact_sheet(os.path.join(ROOT, "decks"), g["id"], "%s %d-" % (g["title"], k), people[k:k + 40],
                                os.path.join(sheets, "sheet-%s-%d.png" % (g["id"], k // 40 + 1)), k)
    for s in summary:
        print("GROUP", *s)
    print("TOTAL", sum(s[2] for s in summary))
    print("DROPPED", len(dropped))
    for r in dropped:
        print("  ", r)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    if sys.argv[1] == "fetch":
        do_fetch(sys.argv[2])
    else:
        do_build(sys.argv[2], sys.argv[3], set(sys.argv[4:]))

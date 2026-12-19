"""Local MySQL catalogue for the Chengli-1 Angular application."""
import argparse
import base64
import binascii
from datetime import date, datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import hmac
from http.cookies import SimpleCookie
import secrets
import re
import tempfile
import time
import math
import mimetypes
import os
from pathlib import Path
import shutil
import subprocess
import sqlite3
from contextlib import closing
from tempfile import TemporaryFile
from zipfile import ZIP_STORED, ZipFile
from xml.etree import ElementTree
from urllib.parse import parse_qs, quote, unquote, urlsplit

PREFIX = "/api/chengli"
REQUEST_ATTACHMENT_LIMIT = 5 * 1024 * 1024
REQUEST_ATTACHMENT_TYPES = {".pdf", ".doc", ".docx", ".png", ".jpg", ".jpeg"}
ADMIN_COOKIE = "chengli_admin_session"
ADMIN_SESSIONS = {}
ADMIN_PASSWORD = os.environ.get("CHENGLI_ADMIN_PASSWORD", "123456")
ADMIN_SESSION_SECONDS = 8 * 60 * 60
USER_COOKIE = "chengli_user_session"
USER_SESSIONS = {}
USER_ACCOUNTS = json.loads(os.environ.get("CHENGLI_USER_ACCOUNTS", '{"admin":"123456"}'))
ROOT = Path(os.environ.get("CHENGLI_DATA_ROOT", Path(__file__).resolve().parents[2])).resolve()
SCHEMA = """
CREATE TABLE IF NOT EXISTS chengli_sar_scene (
    id varchar(128) PRIMARY KEY,
    image_date date NOT NULL,
    footprint polygon NOT NULL SRID 0,
    tif_path text NOT NULL,
    preview_path text NOT NULL,
    bytes bigint NOT NULL CHECK (bytes > 0),
    free_download boolean NOT NULL DEFAULT false,
    SPATIAL INDEX chengli_scene_footprint (footprint),
    INDEX chengli_scene_date (image_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
"""


def announcement_store():
    path = Path(os.environ.get("CHENGLI_ANNOUNCEMENT_DB",
                              ROOT / "chengli-announcements.sqlite3"))
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS announcement (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        date TEXT NOT NULL
    )""")
    return db


def access_store():
    db = announcement_store()
    db.execute("""CREATE TABLE IF NOT EXISTS download_request (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        scene_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL,
        UNIQUE (username, scene_id)
    )""")
    db.execute("""CREATE TABLE IF NOT EXISTS download_request_attachment (
        request_id INTEGER PRIMARY KEY REFERENCES download_request(id),
        name TEXT NOT NULL,
        content BLOB NOT NULL
    )""")
    return db


SCENE_FILTERS = {
    "processinglevel": "product_type",
    "beamMode": "imaging_mode",
    "polarization": "polarization",
    "flightDirection": "orbit_direction",
}


def scene_metadata_store():
    db = announcement_store()
    db.execute("""CREATE TABLE IF NOT EXISTS scene_metadata (
        scene_id TEXT PRIMARY KEY,
        product_type TEXT NOT NULL,
        source_product_type TEXT,
        imaging_mode TEXT,
        polarization TEXT,
        orbit_direction TEXT
    )""")
    return db


def sync_scene_metadata():
    import tifffile

    records = []
    for line in sql("SELECT JSON_ARRAY(id,tif_path) FROM chengli_sar_scene;").splitlines():
        scene, path = json.loads(line)
        tif = ROOT / path
        xml = tif.with_suffix(".xml")
        if not xml.is_file():
            xml = tif.with_suffix(".XML")
        if xml.is_file():
            meta = ElementTree.parse(xml)
            source_type = meta.findtext(".//productVariant") or meta.findtext(".//ProductLevel")
            source_type = "L2" if source_type == "LEVEL2" else source_type
            direction = meta.findtext(".//orbitDirection") or meta.findtext(".//Direction")
            direction = {"A": "ASCENDING", "D": "DESCENDING"}.get(direction, direction)
            mode = meta.findtext(".//imagingMode")
            polarization = meta.findtext(".//polarization") or meta.findtext(".//polarizationMode")
            product = source_type
            if source_type == "SLC":
                with tifffile.TiffFile(tif) as image:
                    if image.pages[0].dtype.kind != "c" and image.pages[0].samplesperpixel == 1:
                        product = "SLC_MAGNITUDE"
            if product:
                records.append((scene, product, source_type, mode, polarization, direction))
        elif tif.is_file():
            with tifffile.TiffFile(tif) as image:
                tag = image.pages[0].tags.get("GDAL_METADATA")
                if tag is None:
                    continue
                items = {item.get("name"): item.text for item in ElementTree.fromstring(tag.value)}
            source = items.get("SOURCE_PRODUCT") or ""
            if source:
                parts = source.split("_")
                mode = next((value for value in ("SMMO", "SSPOT", "STRIP") if value in parts), None)
                if mode is None and "SSMO" in parts:
                    mode = "SSMO"
                source_type = next((value for value in ("EEC", "L2") if value in parts), None)
                records.append((scene, "CROP", source_type, mode, None, None))

    with closing(scene_metadata_store()) as db, db:
        db.executemany("""INSERT INTO scene_metadata VALUES (?,?,?,?,?,?)
            ON CONFLICT(scene_id) DO UPDATE SET product_type=excluded.product_type,
            source_product_type=excluded.source_product_type, imaging_mode=excluded.imaging_mode,
            polarization=excluded.polarization, orbit_direction=excluded.orbit_direction""", records)
    print(f"Registered metadata for {len(records)} scenes")


def approved_scenes(username):
    if not username:
        return set()
    with closing(access_store()) as db:
        return {row[0] for row in db.execute(
            "SELECT scene_id FROM download_request WHERE username=? AND status='approved'",
            (username,))}


def upload_scene(source, scene_id, image_date, free_download):
    import numpy as np
    import tifffile
    from PIL import Image

    with tifffile.TiffFile(source) as tiff:
        page = tiff.pages[0]
        tags = page.geotiff_tags or {}
        if (tags.get("GTRasterTypeGeoKey", 1) != 1 or "ModelTransformation" in tags
                or "ModelTiepoint" not in tags or "ModelPixelScale" not in tags):
            raise ValueError("GeoTIFF must contain a north-up pixel-area grid")
        i, j, _, x, y, _ = tags["ModelTiepoint"]
        dx, dy, _ = tags["ModelPixelScale"]
        west, north = x - i * dx, y + j * dy
        east, south = west + page.imagewidth * dx, north - page.imagelength * dy
        if tags.get("ProjectedCSTypeGeoKey") == 3857:
            west, east = [math.degrees(v / 6378137) for v in (west, east)]
            south, north = [math.degrees(math.atan(math.sinh(v / 6378137))) for v in (south, north)]
        elif not (tags.get("GTModelTypeGeoKey") == 2 and tags.get("GeographicTypeGeoKey") == 4326):
            raise ValueError("GeoTIFF CRS must be EPSG:3857 or EPSG:4326")
        if not (-180 <= west < east <= 180 and -90 <= south < north <= 90):
            raise ValueError("Invalid geographic bounds")
        if math.prod(page.shape) > 100_000_000:
            raise ValueError("Raster is too large to generate a preview")
        pixels = page.asarray()
        if pixels.ndim == 3 and pixels.shape[-1] not in (3, 4):
            pixels = pixels[0]
        if pixels.ndim not in (2, 3):
            raise ValueError("Unsupported band layout")
        if pixels.dtype != np.uint8:
            pixels = np.abs(pixels) if np.iscomplexobj(pixels) else pixels
            lo, hi = np.nanmin(pixels), np.nanmax(pixels)
            if not np.isfinite(lo) or not np.isfinite(hi):
                raise ValueError("Raster does not have finite pixel values")
            pixels = (np.clip(np.nan_to_num((pixels.astype(np.float32) - lo)
                                           / max(float(hi) - float(lo), 1e-12)), 0, 1)
                      * 255).astype(np.uint8)

    # Each upload gets its own directory, so duplicate scene IDs cannot overwrite an original.
    folder = Path(tempfile.mkdtemp(prefix="scene-", dir=source.parent))
    tif = folder / (scene_id + ".tif")
    preview = folder / "preview.jpg"
    try:
        image = Image.fromarray(pixels)
        image.thumbnail((768, 768))
        image.convert("RGB").save(preview, quality=85)
        source.replace(tif)
        sql(f"""INSERT INTO chengli_sar_scene
                 (id,image_date,footprint,tif_path,preview_path,bytes,free_download)
                 VALUES ({literal(scene_id)},'{image_date}',
                   ST_GeomFromText({literal(polygon(west, south, east, north))}),
                   {literal(tif.relative_to(ROOT).as_posix())},
                   {literal(preview.relative_to(ROOT).as_posix())},{tif.stat().st_size},{int(free_download)});""")
    except Exception:
        preview.unlink(missing_ok=True)
        tif.unlink(missing_ok=True)
        folder.rmdir()
        raise


def announcements():
    with closing(announcement_store()) as db:
        return [dict(row) for row in db.execute(
            "SELECT id, title, content, date FROM announcement ORDER BY id DESC"
        )]


def publish_announcement(title, content):
    date = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with closing(announcement_store()) as db, db:
        cursor = db.execute("INSERT INTO announcement(title, content, date) VALUES (?, ?, ?)",
                            (title, content, date))
        return {"id": cursor.lastrowid, "title": title, "content": content, "date": date}


def literal(value):
    # Encode input as hex so it cannot change the SQL statement.
    return "CONVERT(X'" + value.encode("utf-8").hex() + "' USING utf8mb4)"


def sql(statement):
    command = [os.environ.get("MYSQL", "mysql")]
    login_path = os.environ.get("CHENGLI_MYSQL_LOGIN_PATH", "chengli")
    if login_path:
        command.append("--login-path=" + login_path)
    command.extend(["--default-character-set=utf8mb4", "--batch", "--raw",
                    "--skip-column-names", "--database=chengli-data"])
    return subprocess.run(command, input=statement.encode("utf-8"),
                          capture_output=True, check=True).stdout.decode("utf-8").strip()


def polygon(left, bottom, right, top):
    return f"POLYGON(({left} {bottom},{right} {bottom},{right} {top},{left} {top},{left} {bottom}))"


def import_sql():
    import tifffile

    source_dirs = ("贡嘎_成理一号SAR", "吉隆和嘎隆拉_三景")
    paths = sorted(p for name in source_dirs for p in (ROOT / name).rglob("*.tif"))
    if not paths:
        raise ValueError("No GeoTIFFs found in the two SAR source directories")
    statements = [SCHEMA, "START TRANSACTION;"]
    for tif in paths:
        date = datetime.strptime(tif.stem.rsplit("_", 1)[-1], "%Y%m%d").date()
        previews = [p for p in tif.parent.rglob(tif.stem + ".*")
                    if p.suffix.lower() in (".jpg", ".jpeg", ".png")]
        if len(previews) != 1:
            raise ValueError(f"Expected exactly one preview for {tif.name}")
        with tifffile.TiffFile(tif) as image:
            page = image.pages[0]
            tags = page.geotiff_tags or {}
            if (tags.get("ProjectedCSTypeGeoKey") != 3857
                    or tags.get("GTRasterTypeGeoKey") != 1
                    or "ModelTransformation" in tags):
                raise ValueError(f"Unsupported georeference for {tif.name}")
            i, j, _, x, y, _ = tags["ModelTiepoint"]
            dx, dy, _ = tags["ModelPixelScale"]
            left, top = x - i * dx, y + j * dy
            right, bottom = left + page.imagewidth * dx, top - page.imagelength * dy
        west, east = (math.degrees(v / 6378137) for v in (left, right))
        south, north = (math.degrees(math.atan(math.sinh(v / 6378137))) for v in (bottom, top))
        footprint = literal(polygon(west, south, east, north))
        statements.append(f"""
        INSERT INTO chengli_sar_scene (id,image_date,footprint,tif_path,preview_path,bytes)
        VALUES ({literal(tif.stem)}, '{date}', ST_GeomFromText({footprint}),
          {literal(tif.relative_to(ROOT).as_posix())},
          {literal(previews[0].relative_to(ROOT).as_posix())}, {tif.stat().st_size})
          AS incoming
        ON DUPLICATE KEY UPDATE image_date=incoming.image_date,
          footprint=incoming.footprint,tif_path=incoming.tif_path,
          preview_path=incoming.preview_path,bytes=incoming.bytes;
        """)
    return "\n".join([*statements, "COMMIT;"]), len(paths)


def import_scenes():
    statement, count = import_sql()
    sql(statement)
    print(f"Imported {count} scenes")


def search(params, grants=()):
    def param(key):
        return params.get(key, [""])[0]

    filters = ["true"]
    for key, op in (("start", ">="), ("end", "<=")):
        if param(key):
            day = datetime.fromisoformat(param(key)).date()
            filters.append(f"image_date {op} '{day}'")
    if param("bbox"):
        west, south, east, north = map(float, param("bbox").split(","))
        if not (-180 <= west <= 180 and -180 <= east <= 180
                and -90 <= south < north <= 90):
            raise ValueError("Invalid bounding box")
        boxes = [(west, east)] if west <= east else [(west, 180), (-180, east)]
        filters.append("(" + " OR ".join(
            f"ST_Intersects(footprint,ST_GeomFromText({literal(polygon(a, south, b, north))}))"
            for a, b in boxes) + ")")
    if param("intersectsWith"):
        filters.append("ST_Intersects(footprint, ST_GeomFromText("
                       + literal(param("intersectsWith")) + "))")
    for key in ("granule_list", "product_list"):
        if param(key):
            names = [literal(Path(name.strip()).stem if name.lower().endswith(".tif")
                             else name.strip()) for name in param(key).split(",")]
            filters.append("id IN (" + ",".join(names) + ")")
    metadata_filters = []
    metadata_values = []
    for key, column in SCENE_FILTERS.items():
        values = [value.strip().upper() for value in param(key).split(",") if value.strip()]
        if not values or "ALL" in values:
            continue
        if key == "beamMode" and ("STRIP" in values or "SMMO" in values):
            values = sorted(set(values) | {"STRIP", "SMMO", "SSMO"})
        if key == "processinglevel":
            placeholders = ",".join("?" for _ in values)
            metadata_filters.append(f"(product_type IN ({placeholders}) OR source_product_type IN ({placeholders}))")
            metadata_values.extend(values * 2)
        else:
            metadata_filters.append(column + " IN (" + ",".join("?" for _ in values) + ")")
            metadata_values.extend(values)
    if metadata_filters:
        with closing(scene_metadata_store()) as db:
            matches = [literal(row[0]) for row in db.execute(
                "SELECT scene_id FROM scene_metadata WHERE " + " AND ".join(metadata_filters), metadata_values)]
        filters.append("id IN (" + ",".join(matches) + ")" if matches else "false")
    where = " AND ".join(filters)
    output = param("output").upper()
    if output == "COUNT":
        return int(sql(f"SELECT count(*) FROM chengli_sar_scene WHERE {where};"))
    if output == "DATES":
        return {"dates": sorted(json.loads(sql(
            "SELECT coalesce(JSON_ARRAYAGG(d),JSON_ARRAY()) FROM "
            f"(SELECT DISTINCT image_date AS d FROM chengli_sar_scene WHERE {where}) days;"
        )))}
    limit = max(1, min(1000, int(param("maxResults") or "1000")))
    rows = sql(f"""
        SELECT JSON_OBJECT('id',id,'image_date',image_date,'footprint',ST_AsText(footprint),
                           'bytes',bytes,'free_download',free_download)
        FROM chengli_sar_scene WHERE {where}
        ORDER BY image_date DESC,id LIMIT {limit};
    """)
    results = []
    for line in rows.splitlines():
        row = json.loads(line)
        name = row["id"]
        url = f"{PREFIX}/scenes/{name}"
        results.append(dict(gn=name, fn=name + ".tif", pid=name, gid=name, d="CHENGLI-1",
                            du=url + "/download", b=url + "/preview", st=row["image_date"],
                            wu=row["footprint"], s=row["bytes"] / 1_000_000, pt="GeoTIFF",
                            ptd="SAR GeoTIFF", isPublic=bool(row["free_download"]),
                            freeDownload=bool(row["free_download"]) or name in grants))
    return {"results": results}


class Handler(BaseHTTPRequestHandler):
    def admin_token(self):
        cookies = SimpleCookie(self.headers.get("Cookie", ""))
        entry = cookies.get(ADMIN_COOKIE)
        return entry.value if entry else ""

    def admin_signed_in(self):
        return ADMIN_SESSIONS.get(self.admin_token(), 0) > time.monotonic()

    def json_response(self, status, data, cookie=None):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        path = urlsplit(self.path).path
        if path == PREFIX + "/admin/upload":
            self.receive_upload()
            return
        if path not in (PREFIX + "/scenes", PREFIX + "/admin/login", PREFIX + "/admin/logout",
                        PREFIX + "/admin/download-permission", PREFIX + "/admin/announcements", PREFIX + "/user/login",
                        PREFIX + "/user/logout", PREFIX + "/requests",
                        PREFIX + "/admin/request-decision"):
            self.send_error(404)
            return
        if path == PREFIX + "/requests" and not self.current_user():
            self.json_response(401, {"error": "Sign in first"})
            return
        if self.headers.get_content_type() != "application/json":
            self.json_response(415, {"error": "Expected JSON"})
            return
        try:
            size = int(self.headers.get("Content-Length", 0))
            limit = 2_000_000 if path == PREFIX + "/scenes" else 65536
            if path == PREFIX + "/requests":
                limit = ((REQUEST_ATTACHMENT_LIMIT + 2) // 3) * 4 + 8192
            if size > limit:
                self.json_response(413, {"error": "Request too large"})
                return
            if size <= 0:
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError()
        except (ValueError, UnicodeError):
            self.json_response(400, {"error": "Invalid request"})
            return

        if path == PREFIX + "/scenes":
            if not all(isinstance(value, str) for value in data.values()):
                self.json_response(400, {"error": "Invalid search parameter"})
                return
            self.send_scenes({key: [value] for key, value in data.items()})
            return

        if path.startswith(PREFIX + "/user/"):
            self.user_auth(path, data)
            return
        if path == PREFIX + "/requests":
            try:
                self.save_request(data)
            except (sqlite3.Error, subprocess.CalledProcessError):
                self.json_response(503, {"error": "Request store unavailable"})
            return
        policy = f"Path={PREFIX}/admin; HttpOnly; SameSite=Strict"
        if path.endswith("/login"):
            password = data.get("password")
            if (data.get("username") != "supadmin" or not isinstance(password, str)
                    or not hmac.compare_digest(password.encode(), ADMIN_PASSWORD.encode())):
                self.json_response(401, {"error": "Incorrect account or password"})
                return
            now = time.monotonic()
            for old_token, expiry in ADMIN_SESSIONS.copy().items():
                if expiry <= now:
                    ADMIN_SESSIONS.pop(old_token, None)
            ADMIN_SESSIONS.pop(self.admin_token(), None)
            token = secrets.token_urlsafe(32)
            ADMIN_SESSIONS[token] = now + ADMIN_SESSION_SECONDS
            self.json_response(200, {"username": "supadmin"},
                               f"{ADMIN_COOKIE}={token}; Max-Age={ADMIN_SESSION_SECONDS}; {policy}")
            return

        if path.endswith("/logout"):
            ADMIN_SESSIONS.pop(self.admin_token(), None)
            self.json_response(200, {}, f"{ADMIN_COOKIE}=; Max-Age=0; {policy}")
            return
        if not self.admin_signed_in():
            self.json_response(403, {"error": "Administrator sign-in required"})
            return
        if path == PREFIX + "/admin/request-decision":
            request_id, status = data.get("id"), data.get("status")
            if type(request_id) is not int or status not in ("approved", "rejected"):
                self.json_response(400, {"error": "Invalid decision"})
                return
            try:
                with closing(access_store()) as db, db:
                    changed = db.execute(
                        "UPDATE download_request SET status=? WHERE id=? AND status='pending'",
                        (status, request_id)).rowcount
            except sqlite3.Error:
                self.json_response(503, {"error": "Request store unavailable"})
                return
            self.json_response(200 if changed else 409, {"status": status} if changed
                               else {"error": "Request no longer pending"})
            return
        if path == PREFIX + "/admin/announcements":
            title, content = data.get("title"), data.get("content")
            if (not isinstance(title, str) or not isinstance(content, str)
                    or not 1 <= len(title.strip()) <= 100
                    or not 1 <= len(content.strip()) <= 4000):
                self.json_response(400, {"error": "Invalid announcement"})
                return
            try:
                self.json_response(201, publish_announcement(title.strip(), content.strip()))
            except sqlite3.Error:
                self.json_response(503, {"error": "Announcement store unavailable"})
            return
        scene_id = data.get("id")
        allowed = data.get("freeDownload")
        if not isinstance(scene_id, str) or not 1 <= len(scene_id) <= 128 or type(allowed) is not bool:
            self.json_response(400, {"error": "Invalid permission update"})
            return
        try:
            with_id = " WHERE id=" + literal(scene_id)
            value = sql(f"UPDATE chengli_sar_scene SET free_download={int(allowed)}{with_id}; "
                        f"SELECT free_download FROM chengli_sar_scene{with_id};")
            if value not in ("0", "1"):
                self.json_response(404, {"error": "Scene not found"})
                return
            self.json_response(200, {"freeDownload": value == "1"})
        except subprocess.CalledProcessError as error:
            if b"ERROR 1142" in error.stderr or b"ERROR 1143" in error.stderr:
                self.json_response(503, {"error": "Database account lacks UPDATE permission"})
            else:
                self.json_response(503, {"error": "Catalogue database unavailable"})

    def user_token(self):
        entry = SimpleCookie(self.headers.get("Cookie", "")).get(USER_COOKIE)
        return entry.value if entry else ""

    def current_user(self):
        username, expires = USER_SESSIONS.get(self.user_token(), ("", 0))
        return username if expires > time.monotonic() else ""

    def user_auth(self, path, data):
        policy = f"Path={PREFIX}; HttpOnly; SameSite=Strict"
        if path.endswith("/logout"):
            USER_SESSIONS.pop(self.user_token(), None)
            self.json_response(200, {}, f"{USER_COOKIE}=; Max-Age=0; {policy}")
            return
        username, password = data.get("username"), data.get("password")
        expected = USER_ACCOUNTS.get(username) if isinstance(username, str) and username != "supadmin" else None
        if not isinstance(expected, str) or not isinstance(password, str) or not hmac.compare_digest(expected.encode(), password.encode()):
            self.json_response(401, {"error": "Incorrect account or password"})
            return
        now = time.monotonic()
        for key, (_, expires) in USER_SESSIONS.copy().items():
            if expires <= now:
                USER_SESSIONS.pop(key, None)
        USER_SESSIONS.pop(self.user_token(), None)
        token = secrets.token_urlsafe(32)
        USER_SESSIONS[token] = (username, now + ADMIN_SESSION_SECONDS)
        self.json_response(200, {"username": username},
                           f"{USER_COOKIE}={token}; Max-Age={ADMIN_SESSION_SECONDS}; {policy}")

    def save_request(self, data):
        username = self.current_user()
        if not username:
            self.json_response(401, {"error": "Sign in first"})
            return
        scene, reason = data.get("id"), data.get("reason")
        if (not isinstance(scene, str) or not re.fullmatch(r"[A-Za-z0-9_.-]{1,128}", scene)
                or not isinstance(reason, str) or not 1 <= len(reason.strip()) <= 500):
            self.json_response(400, {"error": "Invalid application"})
            return
        attachment = data.get("attachment")
        if attachment is not None:
            try:
                if not isinstance(attachment, dict):
                    raise ValueError()
                name, encoded = attachment.get("name"), attachment.get("content")
                if (not isinstance(name, str) or not 1 <= len(name) <= 200
                        or re.search(r'[/\\\x00-\x1f\x7f]', name)
                        or Path(name).suffix.lower() not in REQUEST_ATTACHMENT_TYPES
                        or not isinstance(encoded, str)):
                    raise ValueError()
                blob = base64.b64decode(encoded, validate=True)
                if not blob:
                    raise ValueError()
            except (ValueError, binascii.Error):
                self.json_response(400, {"error": "Invalid attachment"})
                return
            if len(blob) > REQUEST_ATTACHMENT_LIMIT:
                self.json_response(413, {"error": "Attachment too large"})
                return
        state = sql("SELECT free_download FROM chengli_sar_scene WHERE id=" + literal(scene))
        if not state:
            self.json_response(404, {"error": "Scene not found"})
            return
        if state == "1":
            self.json_response(409, {"error": "Already public"})
            return
        with closing(access_store()) as db, db:
            changed = db.execute("""INSERT INTO download_request(username,scene_id,reason,created_at)
                          VALUES (?,?,?,?) ON CONFLICT(username,scene_id) DO UPDATE SET
                          reason=excluded.reason,created_at=excluded.created_at,status='pending'
                          WHERE download_request.status='rejected'""",
                       (username, scene, reason.strip(), datetime.now(timezone.utc).isoformat(timespec="seconds"))).rowcount
            row = db.execute("SELECT id,status FROM download_request WHERE username=? AND scene_id=?",
                             (username, scene)).fetchone()
            if changed:
                if attachment is None:
                    db.execute("DELETE FROM download_request_attachment WHERE request_id=?", (row["id"],))
                else:
                    db.execute("INSERT OR REPLACE INTO download_request_attachment VALUES (?,?,?)",
                               (row["id"], name, blob))
        if not changed and attachment is not None:
            self.json_response(409, {"error": "Application already submitted", "status": row["status"]})
        else:
            self.json_response(200, {"status": row["status"]})

    def send_request_attachment(self, request_id, admin):
        username = self.current_user()
        if not (self.admin_signed_in() if admin else username):
            self.json_response(403, {"error": "Sign in first"})
            return
        with closing(access_store()) as db:
            query = """SELECT a.name,a.content FROM download_request_attachment a
                       JOIN download_request r ON r.id=a.request_id WHERE r.id=?"""
            row = db.execute(query if admin else query + " AND r.username=?",
                             (request_id,) if admin else (request_id, username)).fetchone()
        if row is None:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/octet-stream")
        self.send_header("Content-Disposition", "attachment; filename*=UTF-8''" + quote(row["name"], safe=""))
        self.send_header("Content-Length", str(len(row["content"])))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(row["content"])

    def receive_upload(self):
        if not self.admin_signed_in():
            self.json_response(403, {"error": "Administrator sign-in required"})
            return
        if self.headers.get_content_type() != "application/octet-stream":
            self.json_response(415, {"error": "Expected GeoTIFF binary"})
            return
        params = parse_qs(urlsplit(self.path).query)
        try:
            scene_id = params["id"][0]
            image_date = date.fromisoformat(params["date"][0])
            size = int(self.headers.get("Content-Length", 0))
            public = params.get("public", ["0"])[0]
            if (not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", scene_id)
                    or not 0 < size <= 512 * 1024 * 1024 or public not in ("0", "1")):
                raise ValueError()
        except (ValueError, KeyError):
            self.json_response(400, {"error": "Check scene ID, date and file size (max 512 MB)"})
            return
        folder = ROOT / "uploaded-sar"
        folder.mkdir(exist_ok=True)
        source = None
        try:
            with tempfile.NamedTemporaryFile(dir=folder, suffix=".tif", delete=False) as file:
                source = Path(file.name)
                remaining = size
                while remaining:
                    chunk = self.rfile.read(min(remaining, 1024 * 1024))
                    if not chunk:
                        raise ValueError("Incomplete upload")
                    file.write(chunk)
                    remaining -= len(chunk)
            upload_scene(source, scene_id, image_date, public == "1")
            self.json_response(201, {"id": scene_id})
        except subprocess.CalledProcessError as error:
            if b"ERROR 1062" in error.stderr:
                self.json_response(409, {"error": "Scene ID already exists"})
            elif b"ERROR 1142" in error.stderr or b"ERROR 1143" in error.stderr:
                self.json_response(503, {"error": "Database account lacks INSERT permission"})
            else:
                self.json_response(503, {"error": "Catalogue database unavailable"})
        except (ValueError, OSError, ImportError) as error:
            self.json_response(400, {"error": str(error)})
        finally:
            if source:
                source.unlink(missing_ok=True)

    def send_scenes(self, params):
        try:
            result = search(params, approved_scenes(self.current_user()))
        except ValueError:
            self.json_response(400, {"error": "Invalid search parameter"})
        except sqlite3.Error:
            self.json_response(503, {"error": "Request store unavailable"})
        except subprocess.CalledProcessError as error:
            if b"ERROR 3037" in error.stderr:
                self.json_response(400, {"error": "Invalid WKT"})
            else:
                self.json_response(503, {"error": "Catalogue database unavailable"})
        else:
            self.json_response(200, result)

    def do_GET(self):
        parsed = urlsplit(self.path)
        try:
            if parsed.path == PREFIX + "/announcements":
                try:
                    self.json_response(200, {"results": announcements()})
                except sqlite3.Error:
                    self.json_response(503, {"error": "Announcement store unavailable"})
                return
            if parsed.path == PREFIX + "/admin/session":
                if self.admin_signed_in():
                    self.json_response(200, {"username": "supadmin"})
                else:
                    self.json_response(401, {"error": "Administrator sign-in required"})
                return
            if parsed.path == PREFIX + "/user/session":
                username = self.current_user()
                self.json_response(200 if username else 401, {"username": username})
                return
            attachment = re.fullmatch(PREFIX + r"/(admin/)?requests/([0-9]{1,18})/attachment", parsed.path)
            if attachment:
                self.send_request_attachment(int(attachment[2]), bool(attachment[1]))
                return
            if parsed.path in (PREFIX + "/requests", PREFIX + "/admin/requests"):
                admin = parsed.path.endswith("/admin/requests")
                username = self.current_user()
                if not (self.admin_signed_in() if admin else username):
                    self.json_response(403, {"error": "Sign in first"})
                    return
                with closing(access_store()) as db:
                    query = """SELECT r.*,a.name AS attachment_name FROM download_request r
                               LEFT JOIN download_request_attachment a ON a.request_id=r.id"""
                    rows = db.execute(query + (" ORDER BY id DESC" if admin else
                                               " WHERE username=? ORDER BY id DESC"), () if admin else (username,))
                    self.json_response(200, {"results": [dict(row) for row in rows]})
                return
            if parsed.path == PREFIX + "/scenes":
                self.send_scenes(parse_qs(parsed.query))
                return
            if parsed.path == PREFIX + "/download":
                self.send_archive(parse_qs(parsed.query).get("id", []))
                return
            segments = parsed.path.split("/")
            if (len(segments) != 6 or "/".join(segments[:4]) != PREFIX + "/scenes"
                    or segments[5] not in ("preview", "download")):
                self.send_error(404)
                return
            self.send_asset(unquote(segments[4]), segments[5] == "download")
        except (BrokenPipeError, ConnectionResetError):
            pass
        except sqlite3.Error:
            self.json_response(503, {"error": "Request store unavailable"})
        except ValueError:
            self.send_error(400, "Invalid search parameter")
        except subprocess.CalledProcessError as error:
            if b"ERROR 3037" in error.stderr:
                self.send_error(400, "Invalid WKT")
            else:
                self.log_error("MySQL query failed")
                self.send_error(503, "Catalogue database unavailable")

    def send_archive(self, requested):
        ids = list(dict.fromkeys(requested))
        if not 1 <= len(ids) <= 100:
            raise ValueError("Select between 1 and 100 products")

        query = ",".join(map(literal, ids))
        rows = sql("SELECT JSON_OBJECT('id',id,'path',tif_path,'free',free_download)"
                   f" FROM chengli_sar_scene WHERE id IN ({query});")
        scenes = {scene["id"]: scene for scene in map(json.loads, rows.splitlines())}
        if len(scenes) != len(ids):
            self.send_error(404, "One or more products do not exist")
            return

        files = []
        grants = approved_scenes(self.current_user())
        for scene_id in ids:
            scene = scenes[scene_id]
            if not scene["free"] and scene_id not in grants:
                self.send_error(403, "One or more products are not enabled for download")
                return
            file = (ROOT / scene["path"]).resolve()
            if not file.is_relative_to(ROOT) or not file.is_file():
                self.send_error(404, "One or more product files are missing")
                return
            files.append(file)

        # SAR TIFFs are already compressed. Spool to disk to bound memory use.
        with TemporaryFile() as payload:
            with ZipFile(payload, "w", compression=ZIP_STORED) as archive:
                for file in files:
                    archive.write(file, arcname=file.name)
            size = payload.tell()
            payload.seek(0)
            self.send_response(200)
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Disposition", 'attachment; filename="chengli-sar.zip"')
            self.send_header("Content-Length", str(size))
            self.send_header("Cache-Control", "private, no-store")
            self.end_headers()
            shutil.copyfileobj(payload, self.wfile)

    def send_asset(self, scene_id, download):
        row = sql("SELECT JSON_OBJECT('tif_path',tif_path,'preview_path',preview_path,"
                  "'free_download',free_download) FROM chengli_sar_scene WHERE id="
                  + literal(scene_id) + ";")
        if not row:
            self.send_error(404)
            return
        scene = json.loads(row)
        if download and not scene["free_download"] and scene_id not in approved_scenes(self.current_user()):
            self.send_error(403, "This product is not enabled for free download")
            return
        file = (ROOT / scene["tif_path" if download else "preview_path"]).resolve()
        if not file.is_relative_to(ROOT) or not file.is_file():
            self.send_error(404)
            return
        with file.open("rb") as stream:
            self.send_response(200)
            self.send_header("Content-Type", mimetypes.guess_type(file.name)[0]
                             or "application/octet-stream")
            self.send_header("Content-Length", str(file.stat().st_size))
            self.send_header("X-Content-Type-Options", "nosniff")
            if download:
                self.send_header("Cache-Control", "private, no-store")
                self.send_header("Content-Disposition",
                                 f'attachment; filename="{scene_id}.tif"')
            self.end_headers()
            shutil.copyfileobj(stream, self.wfile)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", nargs="?", default="serve",
                        choices=("import", "export", "metadata", "serve"),
                        help="Action to run (default: serve)")
    args = parser.parse_args()
    try:
        if args.action == "import":
            import_scenes()
        elif args.action == "metadata":
            sync_scene_metadata()
        elif args.action == "export":
            print("USE `chengli-data`;")
            print(import_sql()[0])
        else:
            sql("SELECT 1 FROM chengli_sar_scene LIMIT 1;")
            with ThreadingHTTPServer(("127.0.0.1", 8765), Handler) as server:
                print("Chengli SAR API listening on 127.0.0.1:8765", flush=True)
                server.serve_forever()
    except subprocess.CalledProcessError as exc:
        parser.exit(1, exc.stderr.decode("utf-8", errors="replace"))


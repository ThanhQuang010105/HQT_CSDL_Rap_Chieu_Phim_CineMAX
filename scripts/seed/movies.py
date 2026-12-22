"""Seed 40 movies with posters from the supplied collector export."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess

import boto3
from botocore.exceptions import ClientError
from PIL import Image

from services import ROOT, literal, settings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path)
    parser.add_argument("--limit", type=int, default=40)
    parser.add_argument("--unrated-age", type=int, choices=(0, 13, 16, 18), default=18,
                        help="Provisional test rating for unrated NEW movies; default 18.")
    args = parser.parse_args()
    if args.limit <= 0:
        raise ValueError("Limit must be positive")
    root = args.source.resolve()
    if (root / "cinemax_data").exists():
        root = root / "cinemax_data"
    data = json.loads((root / "movies.json").read_text(encoding="utf-8-sig"))
    cfg = settings()
    selected = []
    seen = set()
    for movie in data["movies"]:
        identity = str(movie["TmdbId"])
        poster = root / "movies" / ("tmdb-" + identity) / "poster.jpg"
        if identity in seen or not movie.get("ThoiLuong") or movie["ThoiLuong"] <= 0 or not poster.exists():
            continue
        if any(len(movie.get(field) or "") > size for field, size in
               (("TenPhim", 200), ("DaoDien", 100), ("TheLoai", 100),
                ("LinkTrailer", 2048), ("NgonNgu", 200), ("QuocGia", 200))):
            continue
        with Image.open(poster) as image:
            image.verify()
        with Image.open(poster) as image:
            width, height = image.size
            mime = Image.MIME[image.format]
        selected.append((movie, poster, width, height, mime))
        seen.add(identity)
        if len(selected) == args.limit:
            break
    if len(selected) != args.limit:
        raise ValueError("Not enough movies with valid duration and posters")
    client = boto3.client("s3", endpoint_url="https://" + cfg["R2__AccountId"] + ".r2.cloudflarestorage.com",
                          aws_access_key_id=cfg["R2__AccessKeyId"], aws_secret_access_key=cfg["R2__SecretAccessKey"],
                          region_name="auto")
    statements = [
        "SET NOCOUNT ON; SET QUOTED_IDENTIFIER ON; SET XACT_ABORT ON; BEGIN TRANSACTION;",
        "DECLARE @Lock INT; EXEC @Lock=sys.sp_getapplock @Resource='seed:tmdb:movies',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000;",
        "IF @Lock<0 THROW 51000,'Movie seed already running',1;",
        "DECLARE @Image INT,@Movie INT;",
    ]
    for movie, poster, width, height, mime in selected:
        content = poster.read_bytes()
        digest = hashlib.sha256(content).hexdigest()
        key = "seed/tmdb/movies/" + str(movie["TmdbId"]) + "-" + digest[:16] + ".jpg"
        try:
            remote = client.head_object(Bucket=cfg["R2__BucketName"], Key=key)
            if remote.get("Metadata", {}).get("sha256") != digest:
                raise ValueError("Existing poster content mismatch")
        except ClientError as error:
            if str(error.response["Error"]["Code"]) not in ("404", "NoSuchKey", "NotFound"):
                raise
            client.put_object(Bucket=cfg["R2__BucketName"], Key=key, Body=content, ContentType=mime,
                              Metadata={"sha256": digest}, CacheControl="public, max-age=31536000, immutable")
        bucket, object_key = literal(cfg["R2__BucketName"]), literal(key)
        statements += [
            "SET @Image=NULL; SELECT @Image=MaAnh FROM dbo.TEP_ANH WHERE Bucket=" + bucket + " AND ObjectKey=" + object_key + ";",
            "IF @Image IS NULL BEGIN INSERT dbo.TEP_ANH(Bucket,ObjectKey,LoaiMime,DungLuongByte,ChieuRongPx,ChieuCaoPx,TenTepGoc) VALUES(" +
            ",".join([bucket, object_key, literal(mime), str(len(content)), str(width), str(height),
                      literal("tmdb-" + str(movie["TmdbId"]) + "-poster.jpg")]) +
            "); SET @Image=CONVERT(INT,SCOPE_IDENTITY()); END;",
        ]
        name = literal(movie["TenPhim"])
        statements += [
            "SET @Movie=NULL;",
            "IF (SELECT COUNT(*) FROM dbo.PHIM WHERE MaAnhPoster=@Image OR TenPhim=" + name + ")>1 THROW 51001,'Ambiguous movie identity',1;",
            "SELECT @Movie=MaPhim FROM dbo.PHIM WHERE MaAnhPoster=@Image OR TenPhim=" + name + ";",
        ]
        fields = ("DaoDien", "TheLoai", "MoTa", "LinkTrailer", "NgonNgu", "QuocGia", "DienVien")
        values = [literal(movie[field]) if movie.get(field) else "NULL" for field in fields]
        rating = movie.get("GioiHanTuoi")
        if rating not in (0, 13, 16, 18):
            rating = args.unrated_age
        statements.append("IF @Movie IS NULL INSERT dbo.PHIM(TenPhim,ThoiLuong,GioiHanTuoi,MaAnhPoster," +
                          ",".join(fields) + ") VALUES(" +
                          ",".join([name, str(movie["ThoiLuong"]), str(rating), "@Image"] + values) + ");")
        # Keep existing runtime, age rating, IDs and showtimes when enriching existing movies.
        updates = ["MaAnhPoster=@Image"] + [field + "=COALESCE(" + value + "," + field + ")" for field, value in zip(fields, values)]
        statements.append("ELSE UPDATE dbo.PHIM SET " + ",".join(updates) + " WHERE MaPhim=@Movie;")
    statements += ["COMMIT TRANSACTION;",
                   "SELECT COUNT(*) AS SeedMovies FROM dbo.PHIM p JOIN dbo.TEP_ANH a ON a.MaAnh=p.MaAnhPoster WHERE a.ObjectKey LIKE 'seed/tmdb/movies/%';"]
    sql = "\n".join(statements)
    env = dict(os.environ, CINEMAX_SEED_CONNECTION_STRING=cfg["CINEMAX_SEED_CONNECTION_STRING"])
    result = subprocess.run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
                             str(Path(__file__).with_name("execute-sql.ps1"))],
                            input=sql, encoding="utf-8", capture_output=True, env=env)
    if result.returncode:
        raise RuntimeError("Movie SQL import failed; uploaded posters can be reused.\n" + result.stderr)
    print("Movie seed count:", result.stdout.strip())
    print("Unrated new movies use provisional test age", args.unrated_age)
    print("Poster uploads verified by SHA256; existing movie IDs and ratings preserved.")


if __name__ == "__main__":
    main()

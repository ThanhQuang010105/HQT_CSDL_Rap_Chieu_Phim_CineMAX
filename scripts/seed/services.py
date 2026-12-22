"""Import the supplied service export into SQL Server and upload its images to R2.

Usage: python scripts/seed/services.py --source <export directory>
Requires boto3, Pillow and CINEMAX_SEED_CONNECTION_STRING (Windows SQL client).
R2 settings are read from environment or the ignored repository .env.
"""
import argparse
import csv
import hashlib
import json
import os
import re
from pathlib import Path
import subprocess

import boto3
from botocore.exceptions import ClientError
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]


def literal(value):
    return "N'" + str(value).replace("'", "''") + "'"


def settings():
    values = {}
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8-sig").splitlines():
            if line.strip() and not line.lstrip().startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip().strip('"').strip("'")
    values.update(os.environ)
    for key in ("R2__AccountId", "R2__AccessKeyId", "R2__SecretAccessKey", "R2__BucketName",
                "CINEMAX_SEED_CONNECTION_STRING"):
        if not values.get(key):
            raise ValueError("Missing setting " + key)
    return values


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path)
    args = parser.parse_args()
    source = args.source.resolve()
    config = settings()
    rows = json.loads((source / "services.json").read_text(encoding="utf-8-sig"))
    with (source / "CHI_TIET_COMBO.csv").open(encoding="utf-8-sig", newline="") as handle:
        components = list(csv.DictReader(handle))
    if len({r["SourceId"] for r in rows}) != len(rows):
        raise ValueError("Duplicate source IDs")
    # Validate all local files before changing remote storage or database.
    images = {}
    for row in rows:
        if row["Loai"] not in ("product", "combo") or not re.fullmatch(r"[a-z0-9-]+", row["SourceId"]):
            raise ValueError("Invalid item type or source ID")
        if not 0 < row["GiaBan"] or len(row["Ten"]) > 100 or len(row["MoTa"]) > 300:
            raise ValueError("Invalid price/name/description")
        category = "products" if row["Loai"] == "product" else "combos"
        matches = list((source / "images" / "services" / category).glob("cinestar-" + row["SourceId"] + ".*"))
        if len(matches) != 1:
            raise ValueError("Expected one local image for " + row["SourceId"])
        image_path = matches[0]
        data = image_path.read_bytes()
        with Image.open(image_path) as image:
            image.verify()
        with Image.open(image_path) as image:
            mime = Image.MIME[image.format]
            width, height = image.size
        digest = hashlib.sha256(data).hexdigest()
        object_key = "seed/cinestar/services/" + category + "/" + row.get("ObjectName", row["SourceId"]) + "-" + digest[:16] + image_path.suffix.lower()
        images[row["SourceId"]] = (image_path, data, mime, width, height, digest, object_key)

    client = boto3.client("s3", endpoint_url="https://" + config["R2__AccountId"] + ".r2.cloudflarestorage.com",
                          aws_access_key_id=config["R2__AccessKeyId"],
                          aws_secret_access_key=config["R2__SecretAccessKey"], region_name="auto")
    bucket = config["R2__BucketName"]
    sql = [
        "SET NOCOUNT ON; SET QUOTED_IDENTIFIER ON; SET XACT_ABORT ON; BEGIN TRANSACTION;",
        "DECLARE @LockResult INT; EXEC @LockResult=sys.sp_getapplock @Resource='seed:cinestar:services', @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=10000;",
        "IF @LockResult<0 THROW 51000,'Seed already running',1;",
        "DECLARE @Image INT, @Product INT, @Combo INT;",
        "DECLARE @Products TABLE(SourceId VARCHAR(80) PRIMARY KEY, MaSanPham INT);",
    ]
    for row in rows:
        path, data, mime, width, height, digest, object_key = images[row["SourceId"]]
        try:
            remote = client.head_object(Bucket=bucket, Key=object_key)
            if remote.get("Metadata", {}).get("sha256") != digest:
                raise ValueError("Existing R2 object does not match source image")
        except ClientError as error:
            if str(error.response["Error"]["Code"]) not in ("404", "NoSuchKey", "NotFound"):
                raise
            client.put_object(Bucket=bucket, Key=object_key, Body=data, ContentType=mime,
                              CacheControl="public, max-age=31536000, immutable", Metadata={"sha256": digest})
        # Never trust placeholder bucket names or image dimensions in exported CSV.
        sql += [
            "SET @Image=NULL; SELECT @Image=MaAnh FROM dbo.TEP_ANH WHERE Bucket=" + literal(bucket) + " AND ObjectKey=" + literal(object_key) + ";",
            "IF @Image IS NULL BEGIN INSERT dbo.TEP_ANH(Bucket,ObjectKey,LoaiMime,DungLuongByte,ChieuRongPx,ChieuCaoPx,TenTepGoc) VALUES(" +
            ",".join([literal(bucket), literal(object_key), literal(mime), str(len(data)), str(width), str(height), literal(path.name)]) +
            "); SET @Image=CONVERT(INT,SCOPE_IDENTITY()); END;",
        ]
        # Match by image identity first, then an unambiguous exact name. Preserve existing IDs/history.
        table = "SAN_PHAM" if row["Loai"] == "product" else "COMBO"
        name_col = "TenSanPham" if row["Loai"] == "product" else "TenCombo"
        id_col = "MaSanPham" if row["Loai"] == "product" else "MaCombo"
        variable = "@Product" if row["Loai"] == "product" else "@Combo"
        name = literal(row["Ten"])
        sql += [
            "SET " + variable + "=NULL;",
            "IF (SELECT COUNT(*) FROM dbo." + table + " WHERE MaAnhDaiDien=@Image OR " + name_col + "=" + name + ")>1 THROW 51001,'Ambiguous existing seed item',1;",
            "SELECT " + variable + "=" + id_col + " FROM dbo." + table + " WHERE MaAnhDaiDien=@Image OR " + name_col + "=" + name + ";",
        ]
        if row["Loai"] == "product":
            drink = row["SourceGroupId"] in ("614", "611", "612")
            unit = "Hộp" if row["SourceGroupId"] == "popcorn" else "Ly" if row["SourceGroupId"] == "614" else "Chai" if drink else "Hộp" if row["SourceId"] == "401" else "Gói"
            sql += ["IF @Product IS NULL INSERT dbo.SAN_PHAM(TenSanPham,LoaiSanPham,DonViTinh,DonGia,MaAnhDaiDien) VALUES(" +
                    ",".join([name, literal("Nước" if drink else "Bắp" if row["SourceGroupId"] == "popcorn" else "Khác"), literal(unit), str(row["GiaBan"]), "@Image"]) + "); SET @Product=COALESCE(@Product,CONVERT(INT,SCOPE_IDENTITY()));",
                    "IF @Product IS NOT NULL UPDATE dbo.SAN_PHAM SET MaAnhDaiDien=@Image WHERE MaSanPham=@Product;"]
            sql.append("INSERT @Products VALUES(" + literal(row["SourceId"]) + ",@Product);")
        else:
            missing = [c["TenThanhPhan"] for c in components if c["ComboSourceId"] == row["SourceId"] and c["CanBoSung"] == "yes"]
            sql += ["IF @Combo IS NULL INSERT dbo.COMBO(TenCombo,GiaCombo,MoTa,TrangThai,MaAnhDaiDien) VALUES(" +
                    ",".join([name, str(row["GiaBan"]), literal(row["MoTa"]), "N'Ngừng bán'", "@Image"]) + ");",
                    "ELSE UPDATE dbo.COMBO SET MaAnhDaiDien=@Image WHERE MaCombo=@Combo;"]
            if missing:
                print("Pending combo recipe:", row["Ten"], "— missing", ", ".join(missing))
    for row in rows:
        if row["Loai"] != "combo":
            continue
        recipe = [c for c in components if c["ComboSourceId"] == row["SourceId"]]
        if not recipe or any(c["CanBoSung"] == "yes" for c in recipe):
            continue
        known = {r["SourceId"] for r in rows if r["Loai"] == "product"}
        if any(c["ProductSourceId"] not in known or int(c["SoLuong"]) <= 0 for c in recipe):
            raise ValueError("Invalid combo recipe")
        sql += ["SELECT @Combo=MaCombo FROM dbo.COMBO WHERE TenCombo=" + literal(row["Ten"]) + ";",
                "IF NOT EXISTS(SELECT 1 FROM dbo.CHI_TIET_COMBO WHERE MaCombo=@Combo) BEGIN"]
        for part in recipe:
            sql.append("INSERT dbo.CHI_TIET_COMBO(MaCombo,MaSanPham,SoLuong) SELECT @Combo,MaSanPham," +
                       part["SoLuong"] + " FROM @Products WHERE SourceId=" + literal(part["ProductSourceId"]) + ";")
        sql.append("UPDATE dbo.COMBO SET TrangThai=N'Đang bán' WHERE MaCombo=@Combo; END;")
    sql += ["COMMIT TRANSACTION;",
            "SELECT N'Seed image metadata',COUNT(*) FROM dbo.TEP_ANH WHERE ObjectKey LIKE 'seed/cinestar/services/%';",
            "SELECT N'Seed products',COUNT(*) FROM dbo.SAN_PHAM p JOIN dbo.TEP_ANH a ON a.MaAnh=p.MaAnhDaiDien WHERE a.ObjectKey LIKE 'seed/cinestar/services/products/%';",
            "SELECT N'Seed combos',COUNT(*) FROM dbo.COMBO c JOIN dbo.TEP_ANH a ON a.MaAnh=c.MaAnhDaiDien WHERE a.ObjectKey LIKE 'seed/cinestar/services/combos/%';"]
    env = dict(os.environ, CINEMAX_SEED_CONNECTION_STRING=config["CINEMAX_SEED_CONNECTION_STRING"])
    result = subprocess.run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
                             str(Path(__file__).with_name("execute-sql.ps1"))],
                            input="\n".join(sql), encoding="utf-8", capture_output=True, env=env)
    if result.returncode:
        raise RuntimeError("Database import failed. Uploaded images can be reused on retry.\n" + result.stderr)
    print(result.stdout.strip())
    print("No stock quantities were generated. Existing item prices and stock were preserved; empty complete recipes were initialized.")


if __name__ == "__main__":
    main()

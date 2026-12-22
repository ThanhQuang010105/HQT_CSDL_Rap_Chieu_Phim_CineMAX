"""Build a UTF-8 SQL batch from the checked-in exports. No live API or R2 calls."""
import csv
import json
from contextlib import redirect_stdout
from pathlib import Path

from PIL import Image

data = Path("data")


def sql(value):
    if value is None:
        return "NULL"
    return "N'" + str(value).replace("'", "''") + "'"


def image(file, root):
    key = "seed/" + file.relative_to(root).as_posix()
    with Image.open(file) as picture:
        width, height = picture.size
        mime = Image.MIME[picture.format]
        picture.verify()
    print(f"""INSERT dbo.TEP_ANH(Bucket,ObjectKey,LoaiMime,DungLuongByte,ChieuRongPx,ChieuCaoPx,TenTepGoc)
VALUES('cinemax-demo',{sql(key)},'{mime}',{file.stat().st_size},{width},{height},{sql(file.name)});
SET @image=CONVERT(int,SCOPE_IDENTITY());""")


print("""DECLARE @combo int, @image int, @today date=CONVERT(date,quay.fn_BayGio());
DECLARE @items TABLE(sourceId varchar(64) PRIMARY KEY, id int);""")
for name, filename, address in [
    ("CineMax TP.HCM", "lobby", "126 Hùng Vương, Quận 5, TP.HCM"),
    ("CineMax Quận 1", "mall", "72 Lê Thánh Tôn, Quận 1, TP.HCM"),
    ("CineMax Hà Nội", "city", "191 Bà Triệu, Hai Bà Trưng, Hà Nội"),
]:
    image(data / "cinemas" / (filename + ".jpg"), data)
    print(f"""UPDATE dbo.CUM_RAP SET MaAnhDaiDien=@image,DiaChi={sql(address)}
WHERE TenCumRap={sql(name)};""")

# Shared by new installations and the one-time upgrade of existing demo volumes.
# Use the original carousel order and trailer without the expired campaign dates.
with Path("banners.sql").open("w", encoding="utf-8") as out, redirect_stdout(out):
    print("DECLARE @image int;")
    for title, filename, link, hour in [
        ("Phim hot tháng 12", "december-movies", "https://www.youtube.com/watch?v=Q1n2e5aHpZk", 8),
        ("Ưu đãi đặc biệt", "special-offer", None, 12),
    ]:
        image(data / "banners" / (filename + ".webp"), data)
        print(f"""INSERT dbo.BANNER(MaAnh,TieuDe,LinkLienKet,TrangThai,ThoiGianBatDau)
VALUES(@image,{sql(title)},{sql(link)},N'Hiển thị',DATEADD(hour,{hour}-24,CONVERT(datetime2,@today)));""")

films = data / "movies"
movies = json.loads((films / "movies.json").read_text(encoding="utf-8-sig"))["movies"]
fields = "TenPhim,TenGoc,ThoiLuong,DaoDien,TheLoai,MoTa,LinkTrailer,NgonNgu,QuocGia,DienVien"
for index, film in enumerate(movies):
    image(films / "movies" / f"tmdb-{film['TmdbId']}" / "poster.jpg", films)
    values = ",".join(sql(film.get(field)) for field in fields.split(","))
    # Simulated release calendar. The export has no official age ratings.
    offset = -21 + index % 14 if index < 32 else (index - 31) * 4
    age = film.get("GioiHanTuoi")
    if age is None:
        age = 13 if "Hoạt Hình" in (film.get("TheLoai") or "") else 18
    print(f"""INSERT dbo.PHIM({fields},GioiHanTuoi,MaAnhPoster,ChoPhepCongBo,NgayCongBo,NgayKhoiChieu,NgayTao)
VALUES({values},{age},@image,1,DATEADD(day,-30,@today),DATEADD(day,{offset},@today),DATEADD(day,-30,@today));""")

services = data / "services"
items = json.loads((services / "services.json").read_text(encoding="utf-8-sig"))
with (services / "CHI_TIET_COMBO.csv").open(encoding="utf-8-sig") as file:
    parts = list(csv.DictReader(file))
for row in sorted(items, key=lambda item: item["Loai"] == "combo"):
    source = row["SourceId"]
    folder = "combos" if row["Loai"] == "combo" else "products"
    root = services / "images"
    photo, = (root / "services" / folder).glob(f"cinestar-{source}.*")
    image(photo, root)
    name, price = sql(row["Ten"]), int(row["GiaBan"])
    if folder == "products":
        group = row["SourceGroupId"]
        kind, unit = {
            "614": ("Nước", "Ly"), "611": ("Nước", "Chai"),
            "612": ("Nước", "Chai"), "popcorn": ("Bắp", "Hộp"),
        }.get(group, ("Khác", "Hộp" if source == "401" else "Gói"))
        print(f"""INSERT dbo.SAN_PHAM(TenSanPham,LoaiSanPham,DonViTinh,DonGia,MaAnhDaiDien)
VALUES({name},{sql(kind)},{sql(unit)},{price},@image);
INSERT @items VALUES({sql(source)},SCOPE_IDENTITY());""")
    else:
        print(f"""INSERT dbo.COMBO(TenCombo,GiaCombo,MoTa,MaAnhDaiDien)
VALUES({name},{price},{sql(row["MoTa"])},@image);
SET @combo=CONVERT(int,SCOPE_IDENTITY());""")
        for part in parts:
            if part["ComboSourceId"] == source:
                print(f"""INSERT dbo.CHI_TIET_COMBO(MaCombo,MaSanPham,SoLuong)
VALUES(@combo,(SELECT id FROM @items WHERE sourceId={sql(part['ProductSourceId'])}),{int(part['SoLuong'])});""")
print("GO")

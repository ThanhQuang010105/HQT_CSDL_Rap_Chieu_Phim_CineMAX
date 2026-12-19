USE CineMaxDB;
GO
-- Central guards cover both online and counter writes, including direct SP calls.
-- Hold a cinema row lock until the caller's transaction ends to serialize with suspension.
CREATE OR ALTER TRIGGER dbo.tr_CumRap_MoBan ON dbo.SUAT_CHIEU AFTER INSERT,UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.PHONG_CHIEU p ON p.MaPhong=i.MaPhong
        JOIN dbo.CUM_RAP c WITH(UPDLOCK,HOLDLOCK) ON c.MaCumRap=p.MaCumRap
        WHERE i.TrangThai=N'Mở bán' AND c.TrangThai<>N'Đang hoạt động')
        THROW 51207,N'Cụm rạp chưa hoạt động, không thể mở bán suất chiếu.',1;
END;
GO
CREATE OR ALTER TRIGGER dbo.tr_CumRap_DatVe ON dbo.VE AFTER INSERT AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu=i.MaSuatChieu
        JOIN dbo.PHONG_CHIEU p ON p.MaPhong=s.MaPhong
        JOIN dbo.CUM_RAP c WITH(UPDLOCK,HOLDLOCK) ON c.MaCumRap=p.MaCumRap WHERE c.TrangThai<>N'Đang hoạt động')
        THROW 51207,N'Cụm rạp hiện không nhận giao dịch bán vé mới.',1;
END;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @Now DATETIME2(0)=CONVERT(DATETIME2(0),DATEADD(HOUR,7,SYSUTCDATETIME()));
DECLARE @Today DATE=CONVERT(DATE,@Now), @Tag NVARCHAR(100)=N'CI Upcoming '+CONVERT(NVARCHAR(36),NEWID());
INSERT dbo.PHIM(TenPhim,ThoiLuong,GioiHanTuoi,NgayKhoiChieu,DangSuDung,ChoPhepCongBo,NgayCongBo)
SELECT @Tag+v.Name,110,13,DATEADD(DAY,v.ReleaseOffset,@Today),v.Active,v.Published,DATEADD(DAY,v.PublishOffset,@Now)
FROM (VALUES
 (N' eligible',10,1,1,-1),
 (N' hidden',11,1,0,NULL),
 (N' scheduled',12,1,1,1),
 (N' disabled',13,0,0,NULL),
 (N' released',-1,1,1,-2),
 (N' today',0,1,1,-2),
 (N' missing release',NULL,1,0,NULL)
) v(Name,ReleaseOffset,Active,Published,PublishOffset);
DECLARE @Rows TABLE(Document NVARCHAR(MAX));
INSERT @Rows EXEC dbo.sp_DocPhimSapChieuCongKhai;
DECLARE @Json NVARCHAR(MAX)=(SELECT STRING_AGG(Document,N'') FROM @Rows);
IF ISJSON(@Json)<>1 THROW 51000,'Upcoming output must be JSON',1;
IF (SELECT COUNT(*) FROM OPENJSON(@Json) WITH(tenPhim NVARCHAR(200)) WHERE tenPhim LIKE @Tag+N'%')<>1
    THROW 51000,'Upcoming movie visibility filter failed',1;
IF NOT EXISTS(SELECT 1 FROM OPENJSON(@Json) WITH(tenPhim NVARCHAR(200)) WHERE tenPhim=@Tag+N' eligible')
    THROW 51000,'Published future movie without showtimes must be visible',1;
UPDATE dbo.PHIM SET ChoPhepCongBo=0 WHERE ChoPhepCongBo=1;
DELETE FROM @Rows;
INSERT @Rows EXEC dbo.sp_DocPhimSapChieuCongKhai;
IF (SELECT COUNT(*) FROM @Rows)<>1 OR ISNULL((SELECT MAX(Document) FROM @Rows),N'NULL')<>N'[]'
    THROW 51000,'Empty upcoming catalog must return a JSON array instead of NULL',1;
ROLLBACK TRANSACTION;
SELECT 'UPCOMING_MOVIES_OK';

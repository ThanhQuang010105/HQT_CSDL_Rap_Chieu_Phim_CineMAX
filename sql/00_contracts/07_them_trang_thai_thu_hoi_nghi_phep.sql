USE CineMaxDB;
GO
/* Them trang thai "Đã thu hồi" cho DON_NGHI_PHEP (nhan vien thu hoi don dang Chờ duyệt: quay.sp_ThuHoiDonNghiPhep).
   CSDL tao moi tu 01_taoCSDL.sql da co san; file nay chi nang cap CSDL cu va giu nguyen du lieu.
   Doi ca hai CHECK trong MOT giao tac: loi hoac bi ngat giua chung thi rollback, bang khong bao gio mat rang buoc.
   Chi DROP rang buoc dang ton tai nen chay lai nhieu lan van an toan. Chay truoc sql/quay/07_xin_nghi_phep.sql. */
SET XACT_ABORT ON;
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints
               WHERE parent_object_id = OBJECT_ID(N'dbo.DON_NGHI_PHEP') AND name = N'CK_DNP_TrangThai' AND definition LIKE N'%Đã thu hồi%')
   OR NOT EXISTS (SELECT 1 FROM sys.check_constraints
                  WHERE parent_object_id = OBJECT_ID(N'dbo.DON_NGHI_PHEP') AND name = N'CK_DNP_Duyet' AND definition LIKE N'%Đã thu hồi%')
BEGIN
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION NangCapDonNghiPhep;

        ALTER TABLE dbo.DON_NGHI_PHEP DROP CONSTRAINT IF EXISTS CK_DNP_TrangThai;
        ALTER TABLE dbo.DON_NGHI_PHEP DROP CONSTRAINT IF EXISTS CK_DNP_Duyet;

        ALTER TABLE dbo.DON_NGHI_PHEP WITH CHECK ADD CONSTRAINT CK_DNP_TrangThai
            CHECK (TrangThaiDuyet IN (N'Chờ duyệt', N'Đã duyệt', N'Từ chối', N'Đã thu hồi'));
        ALTER TABLE dbo.DON_NGHI_PHEP WITH CHECK ADD CONSTRAINT CK_DNP_Duyet CHECK (
               (TrangThaiDuyet IN (N'Chờ duyệt', N'Đã thu hồi') AND MaNguoiDuyet IS NULL AND NgayDuyet IS NULL)
            OR (TrangThaiDuyet IN (N'Đã duyệt', N'Từ chối') AND MaNguoiDuyet IS NOT NULL AND NgayDuyet IS NOT NULL));

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION NangCapDonNghiPhep;
        THROW;
    END CATCH;
END;
GO

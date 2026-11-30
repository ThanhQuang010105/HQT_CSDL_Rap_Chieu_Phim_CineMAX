-- Chạy trong SSMS ở chế độ SQLCMD (Query > SQLCMD Mode). Sửa SQLDIR theo máy bạn.
:setvar SQLDIR "F:\HQT_CSDL-CineMAX\sql"

:r $(SQLDIR)\00_contracts\00_create_database.sql
:r $(SQLDIR)\00_contracts\01_sp_contracts_stub.sql

:r $(SQLDIR)\rap\01_schema_tables\01_create_tables.sql
:r $(SQLDIR)\rap\02_seed_data\02_seed_data.sql
:r $(SQLDIR)\rap\03_stored_procedures\sp_main.sql
:r $(SQLDIR)\rap\03_stored_procedures\sp_reset_demo.sql

:r $(SQLDIR)\datve\01_schema_tables\01_create_tables.sql
:r $(SQLDIR)\datve\02_seed_data\02_seed_data.sql
:r $(SQLDIR)\datve\03_stored_procedures\sp_main.sql
:r $(SQLDIR)\datve\03_stored_procedures\sp_reset_demo.sql

:r $(SQLDIR)\quay\01_schema_tables\01_create_tables.sql
:r $(SQLDIR)\quay\02_seed_data\02_seed_data.sql
:r $(SQLDIR)\quay\03_stored_procedures\sp_main.sql
:r $(SQLDIR)\quay\03_stored_procedures\sp_reset_demo.sql

:r $(SQLDIR)\dv\01_schema_tables\01_create_tables.sql
:r $(SQLDIR)\dv\02_seed_data\02_seed_data.sql
:r $(SQLDIR)\dv\03_stored_procedures\sp_main.sql
:r $(SQLDIR)\dv\03_stored_procedures\sp_reset_demo.sql

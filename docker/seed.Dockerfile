FROM python:3.12-slim AS catalog
WORKDIR /seed
RUN pip install --no-cache-dir Pillow==11.3.0
COPY scripts/seed/data/ data/
COPY docker/catalog.py .
RUN python catalog.py > catalog.sql

FROM mcr.microsoft.com/mssql/server:2022-latest
COPY sql/ /sql/
COPY docker/*.sql /demo/
COPY --from=catalog /seed/catalog.sql /demo/catalog.sql
COPY --from=catalog /seed/banners.sql /demo/banners.sql

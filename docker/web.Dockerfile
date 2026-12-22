FROM node:22-bookworm-slim AS customer
WORKDIR /web
COPY app/customer-web/package*.json ./
RUN npm ci --no-audit --no-fund
COPY app/customer-web/ ./
RUN R2__PublicUrl=/media npm run build

FROM node:22-bookworm-slim AS staff
WORKDIR /web
COPY app/staff-web/package*.json ./
RUN npm ci --no-audit --no-fund
COPY app/staff-web/ ./
RUN R2__PublicUrl=/media npm run build

FROM nginx:alpine
COPY docker/web.conf /etc/nginx/conf.d/default.conf
COPY --from=customer /web/dist/ /site/8080/
COPY --from=staff /web/dist/ /site/8081/
COPY scripts/seed/data/movies/movies/ /media/seed/movies/
COPY scripts/seed/data/services/images/services/ /media/seed/services/
COPY scripts/seed/data/cinemas/ /media/seed/cinemas/
COPY scripts/seed/data/banners/ /media/seed/banners/

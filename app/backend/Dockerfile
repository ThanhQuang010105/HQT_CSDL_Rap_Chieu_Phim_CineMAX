FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY Directory.Build.props ./
COPY CineMax.Api/CineMax.Api.csproj CineMax.Api/
ARG TARGETARCH
RUN dotnet restore CineMax.Api/CineMax.Api.csproj -a "$TARGETARCH"
COPY CineMax.Api/ CineMax.Api/
RUN dotnet publish CineMax.Api/CineMax.Api.csproj -a "$TARGETARCH" --no-self-contained -c Release --no-restore -o /out

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /out .
# Thư mục dữ liệu runtime (cổng thanh toán giả lập) phải ghi được bởi người dùng không phải root.
RUN mkdir -p /app/App_Data && chown -R $APP_UID /app/App_Data
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "CineMax.Api.dll"]

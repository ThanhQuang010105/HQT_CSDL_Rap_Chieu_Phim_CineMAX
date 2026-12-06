FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY Directory.Build.props ./
COPY CineMax.Api/CineMax.Api.csproj CineMax.Api/
RUN dotnet restore CineMax.Api/CineMax.Api.csproj
COPY CineMax.Api/ CineMax.Api/
RUN dotnet publish CineMax.Api/CineMax.Api.csproj -c Release --no-restore -o /out

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /out .
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "CineMax.Api.dll"]

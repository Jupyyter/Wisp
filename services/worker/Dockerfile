# ---- build -----------------------------------------------------------------
FROM golang:1.24-bookworm AS build
WORKDIR /src
COPY go.mod ./
COPY . .
# Stdlib only: no module downloads needed.
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/worker .

# ---- runtime ---------------------------------------------------------------
# Not distroless on purpose: PDF extraction shells out to poppler's pdftotext.
FROM debian:bookworm-slim AS runtime
RUN apt-get update \
  && apt-get install -y --no-install-recommends poppler-utils ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && useradd -r -u 10001 wisp
COPY --from=build /out/worker /usr/local/bin/worker
USER wisp
EXPOSE 8090
ENTRYPOINT ["worker"]

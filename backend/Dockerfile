# Stage 1: Build statically-linked release binary
FROM rust:1.85-bookworm AS builder
WORKDIR /app

COPY Cargo.toml Cargo.lock ./
# Dummy build for dependency caching
RUN mkdir -p src/bin && echo "fn main() {}" > src/main.rs && echo "pub fn _d() {}" > src/lib.rs && echo "fn main() {}" > src/bin/pg_manager.rs
RUN cargo build --release --bin abifr-backend || true

COPY src ./src
COPY migrations ./migrations
RUN touch src/main.rs src/lib.rs && cargo build --release --bin abifr-backend

# Stage 2: Minimal runtime image
FROM debian:bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=builder /app/target/release/abifr-backend /usr/local/bin/abifr-backend
COPY --from=builder /app/migrations /app/migrations

RUN useradd -m -u 10001 abifr && mkdir -p /app/storage && chown -R abifr:abifr /app
USER abifr

EXPOSE 14800
ENV BACKEND_HOST=0.0.0.0 \
    BACKEND_PORT=14800 \
    STORAGE_DIR=/app/storage

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=5 \
    CMD curl -fsS http://127.0.0.1:14800/api/v1/health || exit 1

CMD ["abifr-backend"]

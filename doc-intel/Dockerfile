FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . ./

# Pre-warm RapidOCR PP-OCRv4 ONNX runtime models at build time so runtime starts fast offline
RUN python -c "from extractor import get_ocr_engine; get_ocr_engine()" || true

RUN useradd -m -u 10002 docintel && chown -R docintel:docintel /app
USER docintel

EXPOSE 14900
ENV DOC_INTEL_HOST=0.0.0.0 \
    DOC_INTEL_PORT=14900

HEALTHCHECK --interval=20s --timeout=5s --start-period=20s --retries=5 \
    CMD curl -fsS http://127.0.0.1:14900/internal/health || exit 1

CMD ["python", "server.py"]

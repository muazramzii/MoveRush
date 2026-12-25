# syntax=docker/dockerfile:1

ARG PYTHON=python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76

FROM ${PYTHON} AS build
ENV PIP_DISABLE_PIP_VERSION_CHECK=1
RUN python -m venv --without-pip /venv
RUN --mount=type=cache,target=/root/.cache/pip \
    --mount=type=bind,source=requirements.txt,target=/tmp/requirements.txt \
    pip --python /venv/bin/python install --require-hashes --only-binary :all: -r /tmp/requirements.txt

FROM ${PYTHON} AS runtime
LABEL org.opencontainers.image.source="https://github.com/muazramzii/MoveRush"
RUN groupadd --system --gid 1001 app && useradd --system --uid 1001 --gid app --no-create-home app
ENV PATH=/venv/bin:$PATH PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /srv
COPY --link --from=build /venv /venv
COPY --link . /srv
USER 1001:1001
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=5 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health/live', timeout=2)"]
# One worker on purpose: the rate limits are counted in memory.
CMD ["uvicorn", "--factory", "app.main:create_app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--no-server-header", "--timeout-graceful-shutdown", "10"]

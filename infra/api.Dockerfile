FROM ghcr.io/astral-sh/uv:0.13.1 AS uv
FROM python:3.13-slim
COPY --from=uv /uv /uvx /usr/local/bin/
ENV UV_PYTHON_DOWNLOADS=never PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --locked --no-dev
COPY backend/app ./app
COPY backend/alembic ./alembic
COPY backend/alembic.ini ./
COPY frontend/lib/seed.json /app/frontend/lib/seed.json
RUN useradd --system --create-home --uid 10001 re && mkdir /app/media-data && chown re /app/media-data
USER re
EXPOSE 8000
CMD ["/app/backend/.venv/bin/uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]

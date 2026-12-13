# Stage 1: build the frontend.
FROM node:26-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
# The root postinstall needs uv, which this stage doesn't have, and the build doesn't need it.
RUN npm ci --ignore-scripts
COPY frontend frontend
# The build type-checks the unit tests too, and two read the shared cases in testdata/.
COPY testdata testdata
RUN npm run build

# Stage 2: the backend, serving the built frontend.
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY backend backend
COPY --from=frontend /app/frontend/dist frontend/dist
RUN useradd --system --create-home accountable && chown -R accountable /app
USER accountable
ENV PATH="/app/.venv/bin:$PATH"
CMD ["sh", "-c", "uvicorn --factory backend.app.main:create_app --host 0.0.0.0 --port ${PORT:-8000}"]

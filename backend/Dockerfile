# Development image pinned to the reviewed linux/amd64 manifest.
FROM python:3.13.18-slim-trixie@sha256:e123d49d13f666b842ae2b925bf30703910481c67c89edc0a6b42e09d2b2168d

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.lock ./
RUN python -m pip install --no-cache-dir --only-binary=:all: --require-hashes -r requirements.lock \
    && useradd --create-home --uid 10001 app

RUN mkdir -p /var/open-career/outbox /var/open-career/cvs && chown app:app /var/open-career/outbox /var/open-career/cvs

COPY --chown=app:app . ./
USER app

EXPOSE 8000

# Development only: no automatic migrations or account creation on startup.
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]

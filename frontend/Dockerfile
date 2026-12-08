FROM node:24.23.0-bookworm-slim@sha256:8e12e31d005d7c14673383bdc64449a483168ec397230792c493fce5c28013e8 AS workspace
ENV NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=1536
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY --chown=node:node . .
RUN mkdir -p /app/node_modules/.vitest-cache && chown node:node /app /app/node_modules/.vitest-cache
USER node
CMD ["npm", "run", "dev"]

FROM workspace AS production
ARG OPEN_CAREER_API_ORIGIN
RUN npm run build
ENV NODE_ENV=production
CMD ["npm", "start"]

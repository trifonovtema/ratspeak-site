# The site as a static nginx container (optional: the recommended deploy
# serves dist/ straight from the host's nginx, see README "Deploy").
#
#   docker build -t ratspeak-site .
#   docker run --rm -p 127.0.0.1:8081:8080 ratspeak-site
FROM node:22-alpine AS build
WORKDIR /app

RUN corepack enable

# pnpm-workspace.yaml goes with the lockfile: pnpm reads allowBuilds there,
# and --frozen-lockfile fails if the two disagree.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . ./
# Where the flasher finds latest.json; .env has the default (the firmware
# branch of trifonovtema/ratspeak-site on raw.githubusercontent.com). A
# build arg is in the environment of RUN only when given, and only then
# overrides .env (an empty ENV would override it with nothing).
ARG VITE_RELEASE_INDEX_URL
RUN pnpm run build

FROM nginx:stable-alpine AS runtime
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/security-headers.inc /etc/nginx/conf.d/security-headers.inc
# Non-root: nginx writes only its cache and its pid file (moved to /tmp).
RUN sed -i 's,^pid .*,pid /tmp/nginx.pid;,' /etc/nginx/nginx.conf \
    && chown -R nginx:nginx /var/cache/nginx
USER nginx
EXPOSE 8080

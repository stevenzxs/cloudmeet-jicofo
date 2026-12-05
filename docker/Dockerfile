# syntax=docker/dockerfile:1

# CloudMeet Jicofo image. Runtime layout matches the docker-jitsi-meet jicofo
# image (s6-overlay lifecycle, tpl-rendered /run/jicofo/config, /config volume)
# consumed by the central cloudmeet-deploy compose contract (IMAGE_JICOFO).
ARG JITSI_REPO=ghcr.io/jitsi
ARG BASE_TAG=stable-11248

# The Maven build produces architecture-independent Java bytecode, so the build
# stage always runs on the builder's native platform (no QEMU emulation).
FROM --platform=$BUILDPLATFORM maven:3.9-eclipse-temurin-17 AS build

WORKDIR /workspace
COPY . .
RUN --mount=type=cache,target=/root/.m2 \
    mvn --batch-mode -DskipTests install && \
    mkdir -p /tmp/jicofo-package /opt/jicofo && \
    cd /tmp/jicofo-package && \
    jar -xf /workspace/jicofo/target/jicofo-1.1-SNAPSHOT-archive.zip && \
    cp -a jicofo-1.1-SNAPSHOT/. /opt/jicofo/

FROM ${JITSI_REPO}/base-java:${BASE_TAG}

USER root

LABEL org.opencontainers.image.title="CloudMeet Jicofo"
LABEL org.opencontainers.image.description="Jitsi Conference Focus (jicofo) signaling server, CloudMeet build."
LABEL org.opencontainers.image.url="https://github.com/stevenzxs/jicofo"
LABEL org.opencontainers.image.source="https://github.com/stevenzxs/jicofo"
LABEL org.opencontainers.image.documentation="https://jitsi.github.io/handbook/"

# Release version allocated by the release workflow; surfaced as SENTRY_RELEASE
# by the s6 config script (same variable the deb-based image derives via apt).
ARG JICOFO_VERSION=dev
ENV SENTRY_RELEASE=${JICOFO_VERSION}

COPY --from=build /opt/jicofo /usr/share/jicofo
COPY docker/rootfs/ /

RUN chmod 0755 \
    /usr/share/jicofo/jicofo.sh \
    /etc/s6-overlay/scripts/config \
    /etc/s6-overlay/scripts/jicofo \
    /usr/local/bin/healthcheck.sh

VOLUME /config

USER s6

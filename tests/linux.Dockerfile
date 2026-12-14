FROM node:24.19.0-bookworm-slim
USER root
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends iproute2 openssl python3-tpm2-pytss libtss2-tcti-swtpm0 swtpm
WORKDIR /tmp
USER node
ENTRYPOINT ["/bin/sh"]

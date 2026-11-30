FROM node:24-alpine AS build

WORKDIR /app

# 阿里云 npm 镜像（npmmirror）
ENV npm_config_registry=https://registry.npmmirror.com

ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_SUB_VERSION

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ENV NEXT_PUBLIC_BASE_URL=${NEXT_PUBLIC_BASE_URL} \
    NEXT_PUBLIC_SUB_VERSION=${NEXT_PUBLIC_SUB_VERSION}

RUN npm run build

FROM node:24-alpine

WORKDIR /app

ENV NODE_ENV=production \
    PORT=2000 \
    HOSTNAME=0.0.0.0 \
    TZ=Asia/Hong_Kong

# 阿里云 Alpine 源 + 时区包
RUN sed -i 's|dl-cdn.alpinelinux.org|mirrors.aliyun.com|g' /etc/apk/repositories \
    && apk add --no-cache tzdata \
    && ln -snf /usr/share/zoneinfo/Asia/Hong_Kong /etc/localtime \
    && echo Asia/Hong_Kong > /etc/timezone \
    && addgroup -S app && adduser -S -G app app

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./
COPY --from=build /app/postcss.config.mjs ./
COPY --from=build /app/tsconfig.json ./

RUN chown -R app:app /app

USER app

EXPOSE 2000
CMD ["npm", "start"]

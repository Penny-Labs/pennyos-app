FROM node:26-bookworm-slim AS build
WORKDIR /app
RUN npm install --global @yarnpkg/cli-dist@4.12.0
COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn install --immutable --mode=skip-build
COPY . .
RUN yarn build

FROM node:26-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NITRO_HOST=0.0.0.0 NITRO_PORT=3000
COPY --from=build --chown=node:node /app/.output/ ./.output/
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]

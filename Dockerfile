FROM oven/bun:1.3.10
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build && rm -rf node_modules/.cache
ENV PORT=3000 HOST=0.0.0.0 DATA_DIR=/app/data
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["bun", "./server/src/http.ts"]

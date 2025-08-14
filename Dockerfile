# syntax=docker/dockerfile:1.7
# Build a lean, production Node image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Install dependencies first (better layer caching)
COPY agora-sever/package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev

# Copy the rest of the app
COPY agora-sever/. .

# Set envs (override at runtime)
ENV NODE_ENV=production     PORT=3000

# Expose the port your SERVER.js listens on
EXPOSE 3000

# Basic healthcheck: checks that the server responds
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3   CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

# Run as non-root for security (node user exists in the base image)
USER node

# Start the server
CMD ["npm", "start"]

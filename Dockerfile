FROM node:22-alpine

WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json
COPY shared/package.json ./shared/package.json
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

EXPOSE 10000
CMD ["npm", "start"]

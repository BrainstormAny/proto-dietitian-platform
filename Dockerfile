# Backend
FROM node:18-alpine
WORKDIR /app
COPY server/package*.json ./server/
WORKDIR /app/server
RUN npm install
COPY server/ ./
EXPOSE 3001
CMD ["npm", "run", "dev"]

# Frontend  
FROM node:18-alpine
WORKDIR /app
COPY client/package*.json ./client/
WORKDIR /app/client
RUN npm install
COPY client/ ./
RUN npm run build
EXPOSE 80
CMD ["npx", "serve", "dist", "-l", "80"]

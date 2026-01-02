FROM node:18-alpine

# Instalar dependencias del sistema para Docker CLI
RUN apk add --no-cache docker-cli curl

WORKDIR /app

# Copiar archivos de dependencias
COPY package*.json ./

# Instalar dependencias
RUN npm install --production

# Copiar código fuente
COPY . .

# Exponer puerto
EXPOSE 3001

# Usuario no-root
USER node

# Comando de inicio
CMD ["node", "server.js"]

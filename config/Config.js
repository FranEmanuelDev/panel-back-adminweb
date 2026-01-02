// config/config.js
const path = require('path');

const config = {
  // Puerto del servidor
  port: process.env.PORT || 3001,

  // Directorios base
  baseDir: process.env.BASE_DIR || '//wsl.localhost/Ubuntu/opt/ecommerce',
  nginxConfDir: process.env.NGINX_CONF_DIR || '//wsl.localhost/Ubuntu/opt/ecommerce/nginx-proxy-global/conf.d',
  composeDir: process.env.NGINX_COMPOSE_DIR || '//wsl.localhost/Ubuntu/opt/ecommerce/nginx-proxy-global',

  // Configuración CORS
  cors: {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 200
  },

  // Configuración de puertos
  ports: {
    reserved: [80, 443, 8282], // Puertos reservados
    startPort: 8094 // Puerto inicial para asignación automática
  },

  // Configuración de Docker Compose por defecto
  dockerDefaults: {
    version: '3.8',
    backendPort: '3002',
    nodeEnv: 'development',
    dbUser: 'root',
    dbPassword: 'Mds2025',
    dbHost: 'mariadb',
    dbPort: '3306',
    jwtSecret: 'secret',
    corsOrigin: '*',
    smtpUser: 'carbonosoft.desarrolloweb.prueba@gmail.com',
    smtpPassword: 'qmnv tutt somk bpuy',
    defaultMailSender: 'Express Starter <mail@example.com>',
    mercadopagoToken: 'TEST-2257292276146657-031117-b0dd3197e9a9c965491447f1ba8df270-2308788459',
    secretKey: 'j2k3W70gS7Au8Y1EEYeRC6RyT0wzs3sr0WtVNE',
    frontUrl: 'https://notetrack.com.ar',
    backUrl: 'https://docs.notetrack.com.ar'
  },

  // IP por defecto
  defaultIP: '192.168.1.49',

  // Configuración de logs
  logs: {
    defaultLines: 200,
    maxLines: 1000
  }
};

module.exports = config;
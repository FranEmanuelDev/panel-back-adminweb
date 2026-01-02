// utils/functions.js
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

/**
 * Obtener siguiente puerto disponible
 * @param {string} nginxConfDir - Directorio de configuración de Nginx
 * @param {number} startPort - Puerto inicial
 * @param {Array} reservedPorts - Puertos reservados
 * @returns {Promise<number>} - Puerto disponible
 */
async function getNextAvailablePort(nginxConfDir, startPort = 8094, reservedPorts = [80, 443, 8282]) {
  try {
    const files = await fs.readdir(nginxConfDir);
    const confFiles = files.filter(f => f.endsWith('.conf'));

    const usedPorts = new Set(reservedPorts);

    for (const file of confFiles) {
      const content = await fs.readFile(path.join(nginxConfDir, file), 'utf8');
      const portMatches = content.matchAll(/listen\s+(\d+);/g);
      for (const match of portMatches) {
        usedPorts.add(parseInt(match[1]));
      }
    }

    let port = startPort;
    while (usedPorts.has(port)) {
      port++;
    }

    return port;
  } catch (error) {
    console.error('Error getting next port:', error);
    return startPort;
  }
}

/**
 * Generar configuración de Nginx
 * @param {Object} config - Configuración
 * @returns {string} - Contenido del archivo .conf
 */
function generateNginxConf(config) {
  const {
    projectName,
    port,
    domain,
    enableSSL,
    locations,
    ipAddress = '192.168.1.49'
  } = config;

  let conf = '';

  // SSL Configuration
  if (domain && enableSSL) {
    conf += `server {\n`;
    conf += `    listen 80;\n`;
    conf += `    server_name ${domain};\n\n`;
    conf += `    location /.well-known/acme-challenge/ {\n`;
    conf += `        root /var/www/certbot;\n`;
    conf += `        try_files $uri =404;\n`;
    conf += `    }\n\n`;
    conf += `    location / {\n`;
    conf += `        return 301 https://$host$request_uri;\n`;
    conf += `    }\n`;
    conf += `}\n\n`;

    conf += `server {\n`;
    conf += `    listen 443 ssl http2;\n`;
    conf += `    server_name ${domain};\n\n`;
    conf += `    ssl_certificate /etc/letsencrypt/live/${domain}/fullchain.pem;\n`;
    conf += `    ssl_certificate_key /etc/letsencrypt/live/${domain}/privkey.pem;\n\n`;

    locations.forEach(loc => {
      conf += `    location ${loc.path} {\n`;
      if (loc.rewrite) {
        conf += `        rewrite ${loc.rewrite};\n`;
      }
      conf += `        proxy_pass ${loc.proxyPass};\n`;
      conf += `        proxy_set_header Host $host;\n`;
      conf += `        proxy_set_header X-Real-IP $remote_addr;\n`;
      conf += `        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n`;
      conf += `        proxy_set_header X-Forwarded-Proto $scheme;\n`;
      if (loc.errorPage) {
        conf += `        error_page 404 = ${loc.errorPage};\n`;
      }
      conf += `    }\n\n`;
    });

    conf += `}\n\n`;
  }

  // Server block por IP y puerto
  conf += `server {\n`;
  conf += `    listen ${port};\n`;
  conf += `    server_name ${ipAddress};\n\n`;

  const mainLocation = locations.find(l => l.isMain);
  if (mainLocation) {
    conf += `    location = / {\n`;
    conf += `        return 302 ${mainLocation.path};\n`;
    conf += `    }\n\n`;
  }

  locations.forEach(loc => {
    conf += `    location ${loc.path} {\n`;
    conf += `        proxy_pass ${loc.proxyPass};\n`;
    conf += `        proxy_redirect off;\n`;
    conf += `        proxy_set_header Host $host;\n`;
    conf += `        proxy_set_header X-Real-IP $remote_addr;\n`;
    conf += `        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n`;
    if (loc.errorPage) {
      conf += `        error_page 404 = ${loc.errorPage};\n`;
    }
    conf += `    }\n\n`;
  });

  conf += `}\n`;

  return conf;
}

/**
 * Generar docker-compose.yml
 * @param {string} projectName - Nombre del proyecto
 * @param {Object} backendConfig - Configuración del backend
 * @param {Object} backendEnv - Variables de entorno del backend
 * @param {Object} defaults - Valores por defecto
 * @returns {string} - Contenido del docker-compose.yml
 */
function generateDockerCompose(projectName, backendConfig, backendEnv = {}, defaults = {}) {
  const isLocalBackend = backendConfig.type === 'local';
  
  const backendURL = backendConfig.url || 
    (backendConfig.host ? 
      `${backendConfig.protocol}://${backendConfig.host}:${backendConfig.port}` : 
      `http://${projectName}-back:${defaults.backendPort || '3002'}`);

  let compose = `version: "${defaults.version || '3.8'}"\nservices:\n`;

  // Backend service (si es local)
  if (isLocalBackend) {
    const backendPort = backendEnv.PORT || defaults.backendPort || '3002';
    
    compose += `  ${projectName}-back:
    build: ./ventas-back
    image: ${projectName}-back:latest
    container_name: ${projectName}-back
    ports:
      - "${backendPort}:${backendPort}"
    environment:
      - NODE_ENV=${backendEnv.NODE_ENV || defaults.nodeEnv || 'development'}
      - DB_NAME=${backendEnv.DB_NAME || projectName + 'db'}
      - DB_USER=${backendEnv.DB_USER || defaults.dbUser || 'root'}
      - DB_PASSWORD=${backendEnv.DB_PASSWORD || defaults.dbPassword || 'Mds2025'}
      - DB_HOST=${backendEnv.DB_HOST || defaults.dbHost || 'mariadb'}
      - DB_PORT=${backendEnv.DB_PORT || defaults.dbPort || '3306'}
      - PORT=${backendPort}
      - JWT_SECRET_KEY=${backendEnv.JWT_SECRET_KEY || defaults.jwtSecret || 'secret'}
      - CORS_ALLOWED_ORIGIN=${backendEnv.CORS_ALLOWED_ORIGIN || defaults.corsOrigin || '*'}
      - FRONT_URL=${backendEnv.FRONT_URL || `${defaults.frontUrl || 'https://notetrack.com.ar'}/${projectName}-web`}
      - BACK_URL=${backendEnv.BACK_URL || defaults.backUrl || 'https://docs.notetrack.com.ar'}
      - SMTP_USER=${backendEnv.SMTP_USER || defaults.smtpUser || 'carbonosoft.desarrolloweb.prueba@gmail.com'}
      - SMTP_PASSWORD=${backendEnv.SMTP_PASSWORD || defaults.smtpPassword || 'qmnv tutt somk bpuy'}
      - DEFAULT_MAIL_SENDER="${backendEnv.DEFAULT_MAIL_SENDER || defaults.defaultMailSender || 'Express Starter <mail@example.com>'}"
      - MERCADOPAGO_API_TOKEN=${backendEnv.MERCADOPAGO_API_TOKEN || defaults.mercadopagoToken || ''}
      - SECRET_KEY=${backendEnv.SECRET_KEY || defaults.secretKey || 'j2k3W70gS7Au8Y1EEYeRC6RyT0wzs3sr0WtVNE'}
    volumes:
      - ../imagenes/${projectName}/public:/app/public/articulos/storage/imgs
      - ../${projectName}/ventas-back/public:/app/public
    networks:
      - ${projectName}-net
    restart: always
`;
  }

  // Frontend Web service
  compose += `  ${projectName}-web:
    build: ./ventas-front-web
    image: ${projectName}-web:latest
    container_name: ${projectName}-web
    environment:
      - REACT_APP_URL_BACKEND=${backendURL}
`;
  
  if (isLocalBackend) {
    compose += `    depends_on:
      - ${projectName}-back
`;
  }
  
  compose += `    networks:
      - ${projectName}-net
    restart: always
`;

  // Panel Admin service
  compose += `  ${projectName}-panel:
    build: ./ventas-front-panel
    image: ${projectName}-panel:latest
    container_name: ${projectName}-panel
    environment:
      - REACT_APP_URL_BACKEND=${backendURL}
`;
  
  if (isLocalBackend) {
    compose += `    depends_on:
      - ${projectName}-back
`;
  }
  
  compose += `    networks:
      - ${projectName}-net
    restart: always
`;

  // Network configuration
  compose += `networks:
  ${projectName}-net:
    external: true
`;

  return compose;
}

/**
 * Ejecutar comando con promesa
 */
const executeCommand = execPromise;

module.exports = {
  getNextAvailablePort,
  generateNginxConf,
  generateDockerCompose,
  executeCommand
};
const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const app = express();
const PORT = process.env.PORT || 3001;

// Configuración - CORREGIDO para tu servidor
const BASE_DIR = process.env.BASE_DIR ;
const NGINX_CONF_DIR = process.env.NGINX_CONF_DIR ;
const COMPOSE_DIR = process.env.NGINX_COMPOSE_DIR ;

app.use(cors());
app.use(express.json());

// Log de configuración al iniciar
console.log('🚀 Panel de Administración Backend');
console.log('📁 Configuración:');
console.log(`   - Proyectos: ${BASE_DIR}`);
console.log(`   - Nginx conf.d: ${NGINX_CONF_DIR}`);
console.log(`   - Nginx compose: ${COMPOSE_DIR}`);
console.log(`   - Puerto: ${PORT}`);
console.log('');

// ============================================
// UTILIDADES
// ============================================

// Obtener siguiente puerto disponible
async function getNextAvailablePort(startPort = 8094) {
  try {
    const files = await fs.readdir(NGINX_CONF_DIR);
    const confFiles = files.filter(f => f.endsWith('.conf'));
    
    const usedPorts = new Set([80, 443, 8282]); // Puertos reservados (incluyendo panel)
    
    for (const file of confFiles) {
      const content = await fs.readFile(path.join(NGINX_CONF_DIR, file), 'utf8');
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

// ============================================
// GENERADOR DE DOCKER-COMPOSE MEJORADO
// ============================================

// Generar docker-compose.yml según tipo de servicio (backend, frontend-web, frontend-panel)
function generateDockerCompose(config) {
  const { 
    projectName,
    services,
    network
  } = config;

  let compose = `version: "3.8"\nservices:\n`;

  services.forEach(service => {
    const { type, name, port, env } = service;
    
    if (type === 'backend') {
      compose += generateBackendService(projectName, name, port, env);
    } else if (type === 'frontend-web') {
      compose += generateFrontendWebService(projectName, name, env);
    } else if (type === 'frontend-panel') {
      compose += generateFrontendPanelService(projectName, name, env);
    }
  });

  compose += `networks:\n`;
  compose += `  ${network}:\n`;
  compose += `    external: true\n`;

  return compose;
}

// Backend Service con todas las variables necesarias
function generateBackendService(projectName, serviceName, port, env = {}) {
  const containerName = `${projectName}-back`;
  
  let service = `  ${containerName}:\n`;
  service += `    build: ./ventas-back\n`;
  service += `    image: ${containerName}:latest\n`;
  service += `    container_name: ${containerName}\n`;
  
  if (port) {
    service += `    ports:\n`;
    service += `      - "${port}:${port}"\n`;
  }
  
  service += `    environment:\n`;
  service += `      - NODE_ENV=${env.NODE_ENV || 'production'}\n`;
  service += `      - DB_NAME=${env.DB_NAME || projectName + 'db'}\n`;
  service += `      - DB_USER=${env.DB_USER || 'root'}\n`;
  service += `      - DB_PASSWORD=${env.DB_PASSWORD || ''}\n`;
  service += `      - DB_HOST=${env.DB_HOST || 'mariadb'}\n`;
  service += `      - DB_PORT=${env.DB_PORT || '3306'}\n`;
  service += `      - PORT=${port || '3000'}\n`;
  service += `      - JWT_SECRET_KEY=${env.JWT_SECRET_KEY || 'change-this-secret'}\n`;
  service += `      - CORS_ALLOWED_ORIGIN=${env.CORS_ALLOWED_ORIGIN || '*'}\n`;
  service += `      - FRONT_URL=${env.FRONT_URL || ''}\n`;
  service += `      - BACK_URL=${env.BACK_URL || ''}\n`;
  
  if (env.SMTP_USER) {
    service += `      - SMTP_USER=${env.SMTP_USER}\n`;
    service += `      - SMTP_PASSWORD=${env.SMTP_PASSWORD || ''}\n`;
    service += `      - DEFAULT_MAIL_SENDER=${env.DEFAULT_MAIL_SENDER || '"App <noreply@app.com>"'}\n`;
  }
  
  if (env.MERCADOPAGO_API_TOKEN) {
    service += `      - MERCADOPAGO_API_TOKEN=${env.MERCADOPAGO_API_TOKEN}\n`;
  }
  
  if (env.SECRET_KEY) {
    service += `      - SECRET_KEY=${env.SECRET_KEY}\n`;
  }
  
  service += `    volumes:\n`;
  service += `      - ../imagenes/${projectName}/public:/app/public/articulos/storage/imgs\n`;
  service += `      - ../${projectName}/ventas-back/public:/app/public\n`;
  service += `    networks:\n`;
  service += `      - ${projectName}-net\n`;
  service += `    restart: always\n`;

  return service;
}

// Frontend Web Service
function generateFrontendWebService(projectName, serviceName, env = {}) {
  const containerName = `${projectName}-web`;
  
  let service = `  ${containerName}:\n`;
  service += `    build: ./ventas-front-web\n`;
  service += `    image: ${containerName}:latest\n`;
  service += `    container_name: ${containerName}\n`;
  service += `    environment:\n`;
  service += `      - REACT_APP_URL_BACKEND=${env.REACT_APP_URL_BACKEND || ''}\n`;
  service += `    depends_on:\n`;
  service += `      - ${projectName}-back\n`;
  service += `    networks:\n`;
  service += `      - ${projectName}-net\n`;
  service += `    restart: always\n`;

  return service;
}

// Frontend Panel Service
function generateFrontendPanelService(projectName, serviceName, env = {}) {
  const containerName = `${projectName}-panel`;
  
  let service = `  ${containerName}:\n`;
  service += `    build: ./ventas-front-panel\n`;
  service += `    image: ${containerName}:latest\n`;
  service += `    container_name: ${containerName}\n`;
  service += `    environment:\n`;
  service += `      - REACT_APP_URL_BACKEND=${env.REACT_APP_URL_BACKEND || ''}\n`;
  service += `    depends_on:\n`;
  service += `      - ${projectName}-back\n`;
  service += `    networks:\n`;
  service += `      - ${projectName}-net\n`;
  service += `    restart: always\n`;

  return service;
}

// Generar nginx .conf
function generateNginxConf(config) {
  const { 
    projectName, 
    port, 
    domain, 
    enableSSL, 
    locations,
    ipAddress = '179.43.127.212' // IP CORREGIDA
  } = config;
  
  let conf = '';
  
  // Si tiene dominio, crear redirect HTTP -> HTTPS
  if (domain && enableSSL) {
    conf += `####################################################\n`;
    conf += `# HTTP (puerto 80) - redirige a HTTPS\n`;
    conf += `####################################################\n`;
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
    
    // HTTPS server block
    conf += `####################################################\n`;
    conf += `# HTTPS ${domain}\n`;
    conf += `####################################################\n`;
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
  conf += `####################################################\n`;
  conf += `# Acceso por IP pública - Puerto ${port}\n`;
  conf += `####################################################\n`;
  conf += `server {\n`;
  conf += `    listen ${port};\n`;
  conf += `    server_name ${ipAddress};\n\n`;
  
  // Redirección inicial si hay una location principal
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

// ============================================
// ENDPOINTS - PROYECTOS
// ============================================

// Listar todos los proyectos
app.get('/api/projects', async (req, res) => {
  try {
    await fs.mkdir(BASE_DIR, { recursive: true });
    const projects = await fs.readdir(BASE_DIR);
    
    const projectDetails = await Promise.all(
      projects.map(async (name) => {
        const projectPath = path.join(BASE_DIR, name);
        const stat = await fs.stat(projectPath);
        
        if (!stat.isDirectory()) return null;
        
        // Verificar si tiene docker-compose.yml
        let hasDockerCompose = false;
        try {
          await fs.access(path.join(projectPath, 'docker-compose.yml'));
          hasDockerCompose = true;
        } catch {}
        
        return {
          name,
          path: projectPath,
          hasDockerCompose,
          createdAt: stat.birthtime
        };
      })
    );
    
    res.json(projectDetails.filter(p => p !== null));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Crear nuevo proyecto
app.post('/api/projects', async (req, res) => {
  try {
    const { name, description } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Project name is required' });
    }
    
    const projectPath = path.join(BASE_DIR, name);
    
    // Verificar si ya existe
    try {
      await fs.access(projectPath);
      return res.status(400).json({ error: 'Project already exists' });
    } catch {}
    
    // Crear directorio del proyecto
    await fs.mkdir(projectPath, { recursive: true });
    
    // Crear estructura básica
    await fs.mkdir(path.join(projectPath, 'web'), { recursive: true });
    await fs.mkdir(path.join(projectPath, 'panel'), { recursive: true });
    await fs.mkdir(path.join(projectPath, 'back'), { recursive: true });
    
    // Crear README
    const readme = `# ${name}\n\n${description || 'Proyecto creado automáticamente'}\n\nCreado: ${new Date().toISOString()}\n`;
    await fs.writeFile(path.join(projectPath, 'README.md'), readme);
    
    res.json({ 
      success: true, 
      project: { name, path: projectPath }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Obtener detalles de un proyecto
app.get('/api/projects/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const projectPath = path.join(BASE_DIR, name);
    
    // Leer docker-compose.yml si existe
    let dockerCompose = null;
    try {
      const content = await fs.readFile(path.join(projectPath, 'docker-compose.yml'), 'utf8');
      dockerCompose = content;
    } catch {}
    
    // Leer README si existe
    let readme = null;
    try {
      readme = await fs.readFile(path.join(projectPath, 'README.md'), 'utf8');
    } catch {}
    
    // Listar contenido
    const files = await fs.readdir(projectPath);
    
    res.json({
      name,
      path: projectPath,
      dockerCompose,
      readme,
      files
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generar docker-compose.yml para un proyecto
app.post('/api/projects/:name/docker-compose', async (req, res) => {
  try {
    const { name } = req.params;
    const { services } = req.body;
    
    if (!services || !Array.isArray(services)) {
      return res.status(400).json({ 
        error: 'Se requiere un array de servicios',
        example: {
          services: [
            { type: 'backend', name: 'back', port: 3002, env: {} },
            { type: 'frontend-web', name: 'web', env: {} }
          ]
        }
      });
    }
    
    const projectPath = path.join(BASE_DIR, name);
    const compose = generateDockerCompose({ 
      projectName: name, 
      services: services,
      network: `${name}-net`
    });
    
    await fs.writeFile(path.join(projectPath, 'docker-compose.yml'), compose);
    
    res.json({ 
      success: true, 
      compose,
      message: 'docker-compose.yml generado exitosamente',
      path: path.join(projectPath, 'docker-compose.yml')
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Build y levantar proyecto Docker
app.post('/api/projects/:name/deploy', async (req, res) => {
  try {
    const { name } = req.params;
    const projectPath = path.join(BASE_DIR, name);
    
    // Ejecutar docker-compose up
    const { stdout, stderr } = await execPromise(
      `cd ${projectPath} && docker-compose up -d --build`,
      { maxBuffer: 1024 * 1024 * 10 } // 10MB buffer
    );
    
    res.json({ 
      success: true, 
      output: stdout,
      errors: stderr 
    });
  } catch (error) {
    res.status(500).json({ 
      error: error.message,
      stdout: error.stdout,
      stderr: error.stderr
    });
  }
});

// Detener proyecto Docker
app.post('/api/projects/:name/stop', async (req, res) => {
  try {
    const { name } = req.params;
    const projectPath = path.join(BASE_DIR, name);
    
    const { stdout, stderr } = await execPromise(`cd ${projectPath} && docker-compose down`);
    
    res.json({ success: true, output: stdout, errors: stderr });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// ENDPOINTS - NGINX
// ============================================

// Listar configuraciones de Nginx
app.get('/api/nginx/configs', async (req, res) => {
  try {
    const files = await fs.readdir(NGINX_CONF_DIR);
    const confFiles = files.filter(f => f.endsWith('.conf'));
    
    const configs = await Promise.all(
      confFiles.map(async (file) => {
        const content = await fs.readFile(path.join(NGINX_CONF_DIR, file), 'utf8');
        
        // Extraer puertos
        const ports = [...new Set([...content.matchAll(/listen\s+(\d+);/g)].map(m => parseInt(m[1])))];
        
        // Extraer dominios
        const domains = [...new Set([...content.matchAll(/server_name\s+([^;]+);/g)].map(m => m[1].trim()))];
        
        return {
          name: file.replace('.conf', ''),
          file,
          ports,
          domains,
          content
        };
      })
    );
    
    res.json(configs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Crear nueva configuración de Nginx
app.post('/api/nginx/configs', async (req, res) => {
  try {
    const config = req.body;
    
    // Obtener siguiente puerto disponible si no se especificó
    if (!config.port) {
      config.port = await getNextAvailablePort();
    }
    
    const conf = generateNginxConf(config);
    const filename = `${config.projectName}.conf`;
    
    await fs.writeFile(path.join(NGINX_CONF_DIR, filename), conf);
    
    res.json({ 
      success: true, 
      file: filename,
      port: config.port,
      content: conf
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Obtener configuración específica
app.get('/api/nginx/configs/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const filename = name.endsWith('.conf') ? name : `${name}.conf`;
    const content = await fs.readFile(path.join(NGINX_CONF_DIR, filename), 'utf8');
    
    res.json({ name, content });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Actualizar configuración
app.put('/api/nginx/configs/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const { content } = req.body;
    const filename = name.endsWith('.conf') ? name : `${name}.conf`;
    
    await fs.writeFile(path.join(NGINX_CONF_DIR, filename), content);
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Eliminar configuración
app.delete('/api/nginx/configs/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const filename = name.endsWith('.conf') ? name : `${name}.conf`;
    
    await fs.unlink(path.join(NGINX_CONF_DIR, filename));
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Recargar Nginx
app.post('/api/nginx/reload', async (req, res) => {
  try {
    // Primero verificar la configuración
    const { stdout: testOutput } = await execPromise(
      `cd ${COMPOSE_DIR} && docker-compose exec -T nginx nginx -t`
    );
    
    // Si el test pasa, recargar
    const { stdout: reloadOutput } = await execPromise(
      `cd ${COMPOSE_DIR} && docker-compose exec -T nginx nginx -s reload`
    );
    
    res.json({ 
      success: true, 
      test: testOutput,
      reload: reloadOutput
    });
  } catch (error) {
    res.status(500).json({ 
      error: error.message,
      stdout: error.stdout,
      stderr: error.stderr
    });
  }
});

// Obtener siguiente puerto disponible
app.get('/api/nginx/next-port', async (req, res) => {
  try {
    const port = await getNextAvailablePort();
    res.json({ port });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// ENDPOINTS - DOCKER
// ============================================

// Listar contenedores
app.get('/api/docker/containers', async (req, res) => {
  try {
    const { stdout } = await execPromise('docker ps -a --format "{{json .}}"');
    const containers = stdout.trim().split('\n')
      .filter(line => line)
      .map(line => JSON.parse(line));
    
    res.json(containers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Listar imágenes
app.get('/api/docker/images', async (req, res) => {
  try {
    const { stdout } = await execPromise('docker images --format "{{json .}}"');
    const images = stdout.trim().split('\n')
      .filter(line => line)
      .map(line => JSON.parse(line));
    
    res.json(images);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Logs de un contenedor
app.get('/api/docker/containers/:id/logs', async (req, res) => {
  try {
    const { id } = req.params;
    const { lines = 100 } = req.query;
    
    const { stdout } = await execPromise(`docker logs --tail ${lines} ${id}`);
    
    res.json({ logs: stdout });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// ENDPOINTS - DOMINIOS
// ============================================

// Generar certificado SSL con certbot
app.post('/api/domains/ssl', async (req, res) => {
  try {
    const { domain, email } = req.body;
    
    if (!domain || !email) {
      return res.status(400).json({ error: 'Domain and email are required' });
    }
    
    const { stdout, stderr } = await execPromise(
      `cd ${COMPOSE_DIR} && docker-compose run --rm certbot certonly --webroot ` +
      `-w /var/www/certbot -d ${domain} --email ${email} --agree-tos --non-interactive`
    );
    
    res.json({ 
      success: true, 
      output: stdout,
      errors: stderr
    });
  } catch (error) {
    res.status(500).json({ 
      error: error.message,
      stdout: error.stdout,
      stderr: error.stderr
    });
  }
});

// ============================================
// ENDPOINTS - SISTEMA
// ============================================

// Estado del sistema
app.get('/api/system/status', async (req, res) => {
  try {
    const [diskUsage, dockerInfo] = await Promise.all([
      execPromise('df -h /').then(r => r.stdout),
      execPromise('docker info --format "{{json .}}"').then(r => JSON.parse(r.stdout))
    ]);
    
    res.json({
      disk: diskUsage,
      docker: dockerInfo
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    config: {
      baseDir: BASE_DIR,
      nginxConfDir: NGINX_CONF_DIR,
      composeDir: COMPOSE_DIR
    }
  });
});

// ============================================
// INICIAR SERVIDOR
// ============================================

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Panel Admin Backend running on http://0.0.0.0:${PORT}`);
  console.log(`📁 Projects directory: ${BASE_DIR}`);
  console.log(`🔧 Nginx configs: ${NGINX_CONF_DIR}`);
  console.log('');
});
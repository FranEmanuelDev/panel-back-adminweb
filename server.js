// server.js - REFACTORIZADO CON RUTAS SEPARADAS
const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

// Configuración
const config = require('./config/config');

// Managers
const NginxManager = require('./managers/NginxManager');
const ProjectsManager = require('./managers/ProjectsManager');
const DockerManager = require('./managers/DockerManager');
const ImagesManager = require('./managers/ImagesManager');
const NetworkManager = require('./managers/NetworkManager');
const GitManager = require('./managers/GitManager');

// Routes
const {
  authRoutes,
  projectsRoutes,
  nginxRoutes,
  dockerRoutes,
  imagesRoutes,
  networksRoutes,
  gitRoutes
} = require('./routes');

const app = express();
const PORT = process.env?.PORT || config.port;

// Sobrescribir config con variables de entorno si existen
if (process.env.BASE_DIR) config.baseDir = process.env.BASE_DIR;
if (process.env.NGINX_CONF_DIR) config.nginxConfDir = process.env.NGINX_CONF_DIR;
if (process.env.NGINX_COMPOSE_DIR) config.composeDir = process.env.NGINX_COMPOSE_DIR;

// Configuración CORS
app.use(cors(config.cors));
app.use(express.json());

// Inicializar Managers
const nginxManager = new NginxManager(config);
const projectsManager = new ProjectsManager(config);
const dockerManager = new DockerManager(config);
const imagesManager = new ImagesManager(config);
const networkManager = new NetworkManager(config);
const gitManager = new GitManager(config);

// Log de configuración al iniciar
console.log('🚀 Panel de Administración Backend - Versión Refactorizada');
console.log('📁 Configuración:');
console.log(`   - Proyectos: ${config.baseDir}`);
console.log(`   - Nginx conf.d: ${config.nginxConfDir}`);
console.log(`   - Nginx compose: ${config.composeDir}`);
console.log(`   - Puerto: ${PORT}`);
console.log('');

// ============================================
// MONTAR RUTAS
// ============================================

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectsRoutes(projectsManager));
app.use('/api/projects', gitRoutes(gitManager)); // Rutas Git bajo /api/projects/:name/git/*
app.use('/api/nginx', nginxRoutes(nginxManager));
app.use('/api/docker', dockerRoutes(dockerManager));
app.use('/api/docker/images', imagesRoutes(imagesManager));
app.use('/api/networks', networksRoutes(networkManager));

// ============================================
// RUTAS ADICIONALES (no agrupadas)
// ============================================

// URLs de proyectos
app.get('/api/urls', async (req, res) => {
  try {
    const serverIP = process.env.SERVER_IP;
    const result = await projectsManager.getProjectURLs(config.nginxConfDir, serverIP);
    res.json(result);
  } catch (error) {
    console.error('❌ Error en /api/urls:', error);
    res.status(500).json({ error: error.message });
  }
});

// Estado del sistema
app.get('/api/systemstatus', async (req, res) => {
  console.log("llega a status");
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

// Health Check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: 'refactored-routes',
    config: {
      baseDir: config.baseDir,
      nginxConfDir: config.nginxConfDir,
      composeDir: config.composeDir
    }
  });
});

// ============================================
// INICIAR SERVIDOR
// ============================================

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Panel Admin Backend running on http://0.0.0.0:${PORT}`);
  console.log(`📁 Projects directory: ${config.baseDir}`);
  console.log(`🔧 Nginx configs: ${config.nginxConfDir}`);
  console.log(`🔄 Version: Refactored with Routes`);
  console.log('');
});
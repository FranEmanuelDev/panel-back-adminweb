// managers/ProjectsManager.js - ACTUALIZADO con getProjectURLs
const fs = require('fs').promises;
const path = require('path');

const { generateDockerCompose, executeCommand } = require('../utils/Functions');

class ProjectsManager {
  constructor(config) {
    this.baseDir = config.baseDir;
    this.dockerDefaults = config.dockerDefaults;
  }

  /**
   * Listar todos los proyectos
   */
  async listProjects() {
    await fs.mkdir(this.baseDir, { recursive: true });
    const projects = await fs.readdir(this.baseDir);

    const projectDetails = await Promise.all(
      projects.map(async (name) => {
        const projectPath = path.join(this.baseDir, name);
        const stat = await fs.stat(projectPath);

        if (!stat.isDirectory()) return null;

        let hasDockerCompose = false;
        try {
          await fs.access(path.join(projectPath, 'docker-compose.yml'));
          hasDockerCompose = true;
        } catch { }

        return {
          name,
          path: projectPath,
          hasDockerCompose,
          createdAt: stat.birthtime
        };
      })
    );

    return projectDetails.filter(p => p !== null);
  }

  /**
   * Crear nuevo proyecto
   */
  async createProject(name, description = '') {
    if (!name) {
      throw new Error('Project name is required');
    }

    const projectPath = path.join(this.baseDir, name);

    // Verificar si ya existe
    try {
      await fs.access(projectPath);
      throw new Error('Project already exists');
    } catch (error) {
      if (error.message === 'Project already exists') throw error;
    }

    // Crear directorio del proyecto
    await fs.mkdir(projectPath, { recursive: true });

    // Crear estructura básica
    await fs.mkdir(path.join(projectPath, 'web'), { recursive: true });
    await fs.mkdir(path.join(projectPath, 'panel'), { recursive: true });
    await fs.mkdir(path.join(projectPath, 'back'), { recursive: true });

    // Crear README
    const readme = `# ${name}\n\n${description || 'Proyecto creado automáticamente'}\n\nCreado: ${new Date().toISOString()}\n`;
    await fs.writeFile(path.join(projectPath, 'README.md'), readme);

    return {
      success: true,
      project: { name, path: projectPath }
    };
  }

  /**
   * Obtener detalles de un proyecto
   */
  async getProject(name) {
    const projectPath = path.join(this.baseDir, name);

    let dockerCompose = null;
    try {
      const content = await fs.readFile(path.join(projectPath, 'docker-compose.yml'), 'utf8');
      dockerCompose = content;
    } catch { }

    let readme = null;
    try {
      readme = await fs.readFile(path.join(projectPath, 'README.md'), 'utf8');
    } catch { }

    const files = await fs.readdir(projectPath);

    return {
      name,
      path: projectPath,
      dockerCompose,
      readme,
      files
    };
  }

  /**
   * Desplegar proyecto con Docker
   */
  async deployProject(name) {
    const projectPath = path.join(this.baseDir, name);

    const { stdout, stderr } = await executeCommand(
      `cd ${projectPath} && docker-compose up -d --build`,
      { maxBuffer: 1024 * 1024 * 10 }
    );

    return {
      success: true,
      output: stdout,
      errors: stderr
    };
  }

  /**
   * Detener proyecto Docker
   */
  async stopProject(name) {
    const projectPath = path.join(this.baseDir, name);

    const { stdout, stderr } = await executeCommand(`cd ${projectPath} && docker-compose down`);

    return { success: true, output: stdout, errors: stderr };
  }

  /**
   * Generar docker-compose.yml
   */
  async generateDockerComposeFile(projectName, backendConfig, backendEnv = {}) {
    if (!backendConfig) {
      throw new Error('Configuración del backend requerida');
    }

    const projectPath = path.join(this.baseDir, projectName);

    // Verificar que existe el proyecto
    const projectExists = await fs.access(projectPath).then(() => true).catch(() => false);
    if (!projectExists) {
      throw new Error('Proyecto no encontrado');
    }

    // Generar docker-compose.yml
    const compose = generateDockerCompose(projectName, backendConfig, backendEnv, this.dockerDefaults);

    // Guardar archivo
    const composePath = path.join(projectPath, 'docker-compose.yml');
    await fs.writeFile(composePath, compose, 'utf-8');

    console.log(`✅ docker-compose.yml generado para ${projectName}`);
    console.log(`   • Backend: ${backendConfig.type}`);
    if (backendConfig.type === 'local' && backendEnv?.PORT) {
      console.log(`   • Puerto backend: ${backendEnv.PORT}`);
    }

    return {
      message: 'docker-compose.yml generado exitosamente',
      compose,
      path: composePath
    };
  }

  /**
   * Obtener URLs de todos los proyectos
   */
  async getProjectURLs(nginxConfDir, serverIP = '192.168.1.49') {
    try {
      console.log('📡 GET /api/urls - Cargando URLs de proyectos...');

      await fs.mkdir(this.baseDir, { recursive: true });
      const projectDirs = await fs.readdir(this.baseDir);
      const projects = [];

      console.log(`🌐 Server IP: ${serverIP}`);

      for (const projectName of projectDirs) {
        const projectPath = path.join(this.baseDir, projectName);

        try {
          const stat = await fs.stat(projectPath);
          if (!stat.isDirectory()) continue;

          console.log(`📁 Procesando proyecto: ${projectName}`);

          // Objeto del proyecto
          const projectInfo = {
            name: projectName,
            hasSSL: false,
            domain: null,
            port: null,
            services: [],
            containers: 0
          };

          // Leer configuración nginx
          try {
            const nginxConfPath = path.join(nginxConfDir, `${projectName}.conf`);
            const nginxContent = await fs.readFile(nginxConfPath, 'utf8');

            console.log(`  ⚙️ Nginx config encontrada para ${projectName}`);

            // Detectar SSL
            projectInfo.hasSSL = nginxContent.includes('ssl_certificate');

            // Extraer dominio
            const domainMatch = nginxContent.match(/server_name\s+([^;]+);/);
            if (domainMatch) {
              const domains = domainMatch[1].trim().split(/\s+/).filter(d => d !== '_');
              projectInfo.domain = domains[0];
              console.log(`  🏷️ Dominio: ${projectInfo.domain}`);
            }

            // Extraer puerto (buscar cualquier listen con número)
            const portMatches = nginxContent.matchAll(/listen\s+(\d+);/g);
            for (const match of portMatches) {
              const port = match[1];
              // Ignorar puerto 80 y 443 (SSL)
              if (port !== '80' && port !== '443') {
                projectInfo.port = port;
                console.log(`  🌐 Puerto: ${projectInfo.port}`);
                break;
              }
            }

            // Extraer servicios (proxy_pass) - Regex mejorado
            const proxyPattern = /location\s+([^\s{]+)\s*\{[^}]*proxy_pass\s+http:\/\/([^:]+):(\d+)/gs;
            const proxyMatches = [...nginxContent.matchAll(proxyPattern)];

            console.log(`  🔗 Servicios encontrados: ${proxyMatches.length}`);

            for (const match of proxyMatches) {
              const locationPath = match[1];
              const containerName = match[2];
              const containerPort = match[3];

              console.log(`    - ${locationPath} → ${containerName}:${containerPort}`);

              let serviceType = 'other';
              if (containerName.includes('back') || containerName.includes('api')) {
                serviceType = 'backend';
              } else if (containerName.includes('web')) {
                serviceType = 'web';
              } else if (containerName.includes('panel') || containerName.includes('admin')) {
                serviceType = 'panel';
              }

              const baseUrl = projectInfo.hasSSL
                ? `https://${projectInfo.domain}`
                : `http://${serverIP}:${projectInfo.port}`;

              const existingService = projectInfo.services.find(s => s.type === serviceType);
              if (existingService) {
                existingService.urls.push(`${baseUrl}${locationPath}`);
              } else {
                projectInfo.services.push({
                  type: serviceType,
                  name: containerName,
                  urls: [`${baseUrl}${locationPath}`]
                });
              }
            }
          } catch (nginxError) {
            console.log(`  ⚠️ No hay nginx config para ${projectName}`);
            // No hay nginx config, skip
          }

          // Leer docker-compose para contar contenedores
          try {
            const composePath = path.join(projectPath, 'docker-compose.yml');
            const composeContent = await fs.readFile(composePath, 'utf8');

            // Contar servicios (líneas que no son comentarios y terminan con :)
            const serviceMatches = composeContent.match(/^\s{2}[\w-]+:/gm);
            if (serviceMatches) {
              projectInfo.containers = serviceMatches.length;
              console.log(`  🐳 Contenedores: ${projectInfo.containers}`);
            }
          } catch (composeError) {
            console.log(`  ⚠️ No hay docker-compose para ${projectName}`);
            // No hay docker-compose, skip
          }

          // Solo agregar si tiene configuración
          if (projectInfo.domain || projectInfo.port || projectInfo.services.length > 0) {
            projects.push(projectInfo);
            console.log(`  ✅ Proyecto ${projectName} agregado`);
          } else {
            console.log(`  ⏭️ Proyecto ${projectName} sin config, omitido`);
          }
        } catch (error) {
          console.error(`  ❌ Error procesando ${projectName}:`, error.message);
          // Skip este proyecto
          continue;
        }
      }

      console.log(`\n✅ Total proyectos con URLs: ${projects.length}`);
      console.log(`📊 Server IP: ${serverIP}\n`);

      return {
        projects,
        serverIP,
        total: projects.length
      };
    } catch (error) {
      console.error('❌ Error en getProjectURLs:', error);
      throw error;
    }
  }

  /**
   * Crear red Docker para el proyecto
   */
  
  async createNetwork(name) {
    const networkName = `${name}-net`;

    try {
      const { stdout: inspectResult } = await executeCommand(`docker network inspect ${networkName}`);
      return {
        success: true,
        message: `Red ${networkName} ya existe`,
        network: networkName,
        alreadyExists: true
      };
    } catch (inspectError) {
      const { stdout, stderr } = await executeCommand(`docker network create ${networkName}`);

      return {
        success: true,
        message: `Red ${networkName} creada exitosamente`,
        network: networkName,
        output: stdout,
        alreadyExists: false
      };
    }
  }

  /**
   * Verificar estado de la red Docker
   */
  async getNetworkStatus(name) {
    const networkName = `${name}-net`;

    try {
      const { stdout } = await executeCommand(`docker network inspect ${networkName}`);
      const networkInfo = JSON.parse(stdout)[0];

      const nginxConnected = networkInfo.Containers &&
        Object.values(networkInfo.Containers).some(container =>
          container.Name === 'nginx' ||
          container.Name.includes('nginx')
        );

      return {
        exists: true,
        network: networkName,
        nginxConnected: nginxConnected,
        containers: Object.keys(networkInfo.Containers || {}).length,
        info: networkInfo
      };
    } catch (error) {
      return {
        exists: false,
        network: networkName,
        nginxConnected: false
      };
    }
  }

  /**
   * Eliminar red Docker
   */
  async deleteNetwork(name) {
    const networkName = `${name}-net`;

    const { stdout, stderr } = await executeCommand(`docker network rm ${networkName}`);

    return {
      success: true,
      message: `Red ${networkName} eliminada`,
      output: stdout
    };
  }

  /**
   * Conectar nginx a la red del proyecto
   */
  async connectNginx(name) {
    const networkName = `${name}-net`;

    // Verificar que la red existe
    try {
      await executeCommand(`docker network inspect ${networkName}`);
    } catch (error) {
      throw new Error(`La red ${networkName} no existe. Créala primero.`);
    }

    // Conectar nginx a la red
    try {
      const { stdout } = await executeCommand(`docker network connect ${networkName} nginx`);

      return {
        success: true,
        message: `nginx conectado a ${networkName}`,
        output: stdout
      };
    } catch (error) {
      if (error.message.includes('already exists') || error.message.includes('already attached')) {
        return {
          success: true,
          message: `nginx ya está conectado a ${networkName}`,
          alreadyConnected: true
        };
      }
      throw error;
    }
  }

  /**
   * Desconectar nginx de la red del proyecto
   */
  async disconnectNginx(name) {
    const networkName = `${name}-net`;

    const { stdout } = await executeCommand(`docker network disconnect ${networkName} nginx`);

    return {
      success: true,
      message: `nginx desconectado de ${networkName}`,
      output: stdout
    };
  }
}

module.exports = ProjectsManager;
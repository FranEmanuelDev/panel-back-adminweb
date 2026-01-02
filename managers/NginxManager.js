// managers/NginxManager.js
const fs = require('fs').promises;
const path = require('path');
const { generateNginxConf, getNextAvailablePort, executeCommand } = require('../utils/Functions');

class NginxManager {
  constructor(config) {
    this.nginxConfDir = config.nginxConfDir;
    this.composeDir = config.composeDir;
    this.reservedPorts = config.ports?.reserved || [80, 443, 8282];
    this.startPort = config.ports?.startPort || 8094;
    this.defaultLines = config.logs?.defaultLines || 200;
  }

  /**
   * Listar todas las configuraciones de Nginx
   */
  async listConfigs() {
    const files = await fs.readdir(this.nginxConfDir);
    const confFiles = files.filter(f => f.endsWith('.conf'));

    const configs = await Promise.all(
      confFiles.map(async (file) => {
        const content = await fs.readFile(path.join(this.nginxConfDir, file), 'utf8');

        const ports = [...new Set([...content.matchAll(/listen\s+(\d+);/g)].map(m => parseInt(m[1])))];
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

    return configs;
  }

  /**
   * Crear nueva configuración de Nginx
   */
  async createConfig(config) {
    if (!config.port) {
      config.port = await getNextAvailablePort(this.nginxConfDir, this.startPort, this.reservedPorts);
    }

    const conf = generateNginxConf(config);
    const filename = `${config.projectName}.conf`;

    await fs.writeFile(path.join(this.nginxConfDir, filename), conf);

    return {
      success: true,
      file: filename,
      port: config.port,
      content: conf
    };
  }

  /**
   * Obtener configuración específica
   */
  async getConfig(name) {
    const filename = name.endsWith('.conf') ? name : `${name}.conf`;
    const content = await fs.readFile(path.join(this.nginxConfDir, filename), 'utf8');

    return { name, content };
  }

  /**
   * Actualizar configuración
   */
  async updateConfig(name, content) {
    const filename = name.endsWith('.conf') ? name : `${name}.conf`;
    await fs.writeFile(path.join(this.nginxConfDir, filename), content);

    return { success: true };
  }

  /**
   * Eliminar configuración
   */
  async deleteConfig(name) {
    const filename = name.endsWith('.conf') ? name : `${name}.conf`;
    await fs.unlink(path.join(this.nginxConfDir, filename));

    return { success: true };
  }

  /**
   * Recargar Nginx
   */
  async reload() {
    // Primero verificar la configuración
    const { stdout: testOutput } = await executeCommand(
      `cd ${this.composeDir} && docker-compose exec -T nginx nginx -t`
    );

    // Si el test pasa, recargar
    const { stdout: reloadOutput } = await executeCommand(
      `cd ${this.composeDir} && docker-compose exec -T nginx nginx -s reload`
    );

    return {
      success: true,
      test: testOutput,
      reload: reloadOutput
    };
  }

  /**
   * Test de configuración de Nginx
   */
  async test() {
    try {
      const { stdout } = await executeCommand(
        `cd ${this.composeDir} && docker-compose exec -T nginx nginx -t`
      );

      return {
        success: true,
        test: stdout
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        test: error.stderr || error.stdout
      };
    }
  }

  /**
   * Obtener siguiente puerto disponible
   */
  async getNextPort() {
    const port = await getNextAvailablePort(this.nginxConfDir, this.startPort, this.reservedPorts);
    return { port };
  }

  /**
   * Obtener estado del contenedor de Nginx
   */
  async getStatus() {
    try {
      const { stdout } = await executeCommand(
        `cd ${this.composeDir} && docker-compose ps nginx --format json`
      );
      console.log("ssss",stdout);
      const containerInfo = JSON.parse(stdout);
      const isRunning = containerInfo.State === 'running';
      
      return {
        running: isRunning,
        status: containerInfo.Status,
        state: containerInfo.State,
        name: containerInfo.Name
      };
    } catch (error) {
      return {
        running: false,
        status: 'Container not found or error',
        error: error.message
      };
    }
  }

  /**
   * Iniciar contenedor de Nginx
   */
  async start() {
    const { stdout, stderr } = await executeCommand(
      `cd ${this.composeDir} && docker-compose start nginx`
    );
    
    return {
      success: true,
      message: 'Nginx iniciado',
      output: stdout,
      errors: stderr
    };
  }

  /**
   * Detener contenedor de Nginx
   */
  async stop() {
    const { stdout, stderr } = await executeCommand(
      `cd ${this.composeDir} && docker-compose stop nginx`
    );
    
    return {
      success: true,
      message: 'Nginx detenido',
      output: stdout,
      errors: stderr
    };
  }

  /**
   * Reiniciar contenedor de Nginx
   */
  async restart() {
    const { stdout, stderr } = await executeCommand(
      `cd ${this.composeDir} && docker-compose restart nginx`
    );
    
    return {
      success: true,
      message: 'Nginx reiniciado',
      output: stdout,
      errors: stderr
    };
  }

  /**
   * Obtener logs de error
   */
  async getErrorLogs(lines = this.defaultLines, filter = null) {
    const command = `cd ${this.composeDir} && docker-compose exec -T nginx tail -n ${lines} /var/log/nginx/error.log`;
    
    const { stdout } = await executeCommand(command);
    
    let logs = stdout;
    
    if (filter) {
      logs = stdout.split('\n')
        .filter(line => line.includes(filter))
        .join('\n');
    }
    
    return { 
      logs,
      type: 'error',
      lines: parseInt(lines)
    };
  }

  /**
   * Obtener logs de acceso
   */
  async getAccessLogs(lines = this.defaultLines, filter = null) {
    const command = `cd ${this.composeDir} && docker-compose exec -T nginx tail -n ${lines} /var/log/nginx/access.log`;
    
    const { stdout } = await executeCommand(command);
    
    let logs = stdout;
    
    if (filter) {
      logs = stdout.split('\n')
        .filter(line => line.includes(filter))
        .join('\n');
    }
    
    return { 
      logs,
      type: 'access',
      lines: parseInt(lines)
    };
  }

  /**
   * Limpiar logs de error
   */
  async clearErrorLogs() {
    const { stdout, stderr } = await executeCommand(
      `cd ${this.composeDir} && docker-compose exec -T nginx sh -c "echo '' > /var/log/nginx/error.log"`
    );
    
    return {
      success: true,
      message: 'Logs de error limpiados',
      output: stdout
    };
  }

  /**
   * Limpiar logs de acceso
   */
  async clearAccessLogs() {
    const { stdout, stderr } = await executeCommand(
      `cd ${this.composeDir} && docker-compose exec -T nginx sh -c "echo '' > /var/log/nginx/access.log"`
    );
    
    return {
      success: true,
      message: 'Logs de acceso limpiados',
      output: stdout
    };
  }
}

module.exports = NginxManager;
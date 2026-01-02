// managers/GitManager.js
const { exec } = require('child_process');
const util = require('util');
const fs = require('fs').promises;
const path = require('path');

const execPromise = util.promisify(exec);

class GitManager {
  constructor(config) {
    this.config = config;
    this.baseDir = config.baseDir;
  }

  /**
   * Obtener la ruta del proyecto
   */
  getProjectPath(projectName) {
    return path.join(this.baseDir, projectName);
  }

  /**
   * Obtener la ruta del archivo de configuración Git
   */
  getConfigPath(projectName) {
    return path.join(this.getProjectPath(projectName), 'git-config.json');
  }

  /**
   * Cargar configuración Git del proyecto
   */
  async getConfig(projectName) {
    try {
      const configPath = this.getConfigPath(projectName);
      const data = await fs.readFile(configPath, 'utf-8');
      const config = JSON.parse(data);
      
      // No devolver el token por seguridad
      if (config.credentials) {
        config.credentials = {
          username: config.credentials.username,
          token: '' // Ocultar token
        };
      }
      
      return config;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return {
          repositories: [],
          credentials: null
        };
      }
      throw error;
    }
  }

  /**
   * Guardar configuración Git del proyecto
   */
  async saveConfig(projectName, config) {
    const configPath = this.getConfigPath(projectName);
    const projectPath = this.getProjectPath(projectName);

    // Verificar que el proyecto existe
    try {
      await fs.access(projectPath);
    } catch {
      throw new Error(`Proyecto ${projectName} no encontrado`);
    }

    // Si hay un token existente y el nuevo está vacío, mantener el viejo
    try {
      const existingConfig = await fs.readFile(configPath, 'utf-8');
      const existing = JSON.parse(existingConfig);
      
      if (config.credentials && !config.credentials.token && existing.credentials?.token) {
        config.credentials.token = existing.credentials.token;
      }
    } catch {
      // No hay config existente, continuar
    }

    await fs.writeFile(configPath, JSON.stringify(config, null, 2));
    
    return {
      success: true,
      message: 'Configuración guardada exitosamente'
    };
  }

  /**
   * Obtener estado de todos los repositorios del proyecto
   */
  async getStatus(projectName) {
    const projectPath = this.getProjectPath(projectName);
    const status = {};

    try {
      const config = await this.getConfigInternal(projectName);
      
      for (const repo of config.repositories || []) {
        const repoPath = path.join(projectPath, repo.name);
        
        try {
          await fs.access(repoPath);
          
          // Verificar si es un repo Git
          const gitDir = path.join(repoPath, '.git');
          await fs.access(gitDir);

          // Obtener branch actual
          const { stdout: branch } = await execPromise(
            `cd "${repoPath}" && git rev-parse --abbrev-ref HEAD`
          );

          // Obtener último commit
          const { stdout: lastCommit } = await execPromise(
            `cd "${repoPath}" && git log -1 --format="%h - %s"`
          );

          // Obtener fecha del último commit
          const { stdout: lastDate } = await execPromise(
            `cd "${repoPath}" && git log -1 --format="%ci"`
          );

          status[repo.name] = {
            exists: true,
            branch: branch.trim(),
            lastCommit: lastCommit.trim(),
            lastUpdate: lastDate.trim()
          };
        } catch {
          status[repo.name] = {
            exists: false,
            branch: null,
            lastCommit: null,
            lastUpdate: null
          };
        }
      }
    } catch (error) {
      console.error('Error getting git status:', error);
    }

    return status;
  }

  /**
   * Clonar un repositorio
   */
  async clone(projectName, repoName, repoUrl, username, token) {
    const projectPath = this.getProjectPath(projectName);
    const repoPath = path.join(projectPath, repoName);
    console.log("repoPath:", repoPath);
    console.log("projectPath:", projectPath);
    // Verificar que el proyecto existe
    try {
      await fs.access(projectPath);
    } catch {
      throw new Error(`Proyecto ${projectName} no encontrado`);
    }

    // Verificar que no exista ya el directorio
    try {
      await fs.access(repoPath);
      throw new Error(`El directorio ${repoName} ya existe`);
    } catch (error) {
      if (error.message.includes('ya existe')) throw error;
      // Si no existe, continuar
    }

    // Construir URL con credenciales
    const authUrl = this.buildAuthUrl(repoUrl, username, token);

    try {
      const { stdout, stderr } = await execPromise(
        `cd /opt/ecommerce/granbazar  && git clone ${authUrl} ${repoName}`,
        { timeout: 120000 } // 2 minutos timeout
      );

      // Actualizar configuración con estado clonado
      await this.updateRepoClonedStatus(projectName, repoName, true);

      return {
        success: true,
        output: stdout || 'Repositorio clonado exitosamente',
        stderr: stderr
      };
    } catch (error) {
      // Limpiar credenciales del mensaje de error
      const cleanError = this.cleanErrorMessage(error.message);
      const err = new Error(cleanError);
      err.stderr = this.cleanErrorMessage(error.stderr || '');
      throw err;
    }
  }

  /**
   * Hacer pull de un repositorio
   */
  async pull(projectName, repoName, username, token) {
    const projectPath = this.getProjectPath(projectName);
    const repoPath = path.join(projectPath, repoName);

    // Verificar que el repo existe
    try {
      await fs.access(path.join(repoPath, '.git'));
    } catch {
      throw new Error(`Repositorio ${repoName} no encontrado o no es un repo Git`);
    }

    try {
      // Configurar credenciales temporalmente si se proporcionan
      let pullCommand = `cd "${repoPath}" && git pull`;
      
      if (username && token) {
        // Obtener la URL del remote
        const { stdout: remoteUrl } = await execPromise(
          `cd "${repoPath}" && git remote get-url origin`
        );
        
        const authUrl = this.buildAuthUrl(remoteUrl.trim(), username, token);
        
        // Hacer pull con URL autenticada
        pullCommand = `cd "${repoPath}" && git pull ${authUrl}`;
      }

      const { stdout, stderr } = await execPromise(pullCommand, { timeout: 60000 });

      return {
        success: true,
        output: stdout || 'Ya está actualizado',
        stderr: stderr
      };
    } catch (error) {
      const cleanError = this.cleanErrorMessage(error.message);
      const err = new Error(cleanError);
      err.stderr = this.cleanErrorMessage(error.stderr || '');
      throw err;
    }
  }

  /**
   * Obtener logs de commits de un repositorio
   */
  async getLogs(projectName, repoName, limit = 10) {
    const projectPath = this.getProjectPath(projectName);
    const repoPath = path.join(projectPath, repoName);

    // Verificar que el repo existe
    try {
      await fs.access(path.join(repoPath, '.git'));
    } catch {
      throw new Error(`Repositorio ${repoName} no encontrado o no es un repo Git`);
    }

    try {
      const { stdout } = await execPromise(
        `cd "${repoPath}" && git log -${limit} --format="%h | %an | %ar | %s"`
      );

      const logs = stdout.trim().split('\n').filter(line => line.length > 0);

      return {
        success: true,
        logs: logs
      };
    } catch (error) {
      throw new Error(`Error obteniendo logs: ${error.message}`);
    }
  }

  /**
   * Obtener branches de un repositorio
   */
  async getBranches(projectName, repoName) {
    const projectPath = this.getProjectPath(projectName);
    const repoPath = path.join(projectPath, repoName);

    try {
      const { stdout: local } = await execPromise(
        `cd "${repoPath}" && git branch --format="%(refname:short)"`
      );

      const { stdout: current } = await execPromise(
        `cd "${repoPath}" && git rev-parse --abbrev-ref HEAD`
      );

      return {
        success: true,
        branches: local.trim().split('\n').filter(b => b),
        current: current.trim()
      };
    } catch (error) {
      throw new Error(`Error obteniendo branches: ${error.message}`);
    }
  }

  /**
   * Cambiar de branch
   */
  async checkout(projectName, repoName, branch) {
    const projectPath = this.getProjectPath(projectName);
    const repoPath = path.join(projectPath, repoName);

    try {
      const { stdout, stderr } = await execPromise(
        `cd "${repoPath}" && git checkout ${branch}`
      );

      return {
        success: true,
        output: stdout || `Cambiado a branch ${branch}`,
        stderr: stderr
      };
    } catch (error) {
      throw new Error(`Error cambiando branch: ${error.message}`);
    }
  }

  // ============================================
  // MÉTODOS PRIVADOS
  // ============================================

  /**
   * Obtener config interna (con token)
   */
  async getConfigInternal(projectName) {
    try {
      const configPath = this.getConfigPath(projectName);
      const data = await fs.readFile(configPath, 'utf-8');
      return JSON.parse(data);
    } catch {
      return { repositories: [], credentials: null };
    }
  }

  /**
   * Construir URL con autenticación
   */
  buildAuthUrl(url, username, token) {
    if (!username || !token) return url;

    try {
      const urlObj = new URL(url);
      urlObj.username = username;
      urlObj.password = token;
      return urlObj.toString();
    } catch {
      // Si no es una URL válida, intentar construirla manualmente
      if (url.startsWith('https://')) {
        return url.replace('https://', `https://${username}:${token}@`);
      }
      return url;
    }
  }

  /**
   * Limpiar mensajes de error (remover credenciales)
   */
  cleanErrorMessage(message) {
    if (!message) return '';
    // Remover tokens y passwords de URLs
    return message
      .replace(/https:\/\/[^:]+:[^@]+@/g, 'https://***:***@')
      .replace(/ghp_[a-zA-Z0-9]+/g, '***TOKEN***');
  }

  /**
   * Actualizar estado de clonado en la configuración
   */
  async updateRepoClonedStatus(projectName, repoName, cloned) {
    try {
      const config = await this.getConfigInternal(projectName);
      
      const repo = config.repositories?.find(r => r.name === repoName);
      if (repo) {
        repo.cloned = cloned;
        repo.lastUpdate = new Date().toISOString();
        await fs.writeFile(this.getConfigPath(projectName), JSON.stringify(config, null, 2));
      }
    } catch (error) {
      console.error('Error updating repo status:', error);
    }
  }
}

module.exports = GitManager;
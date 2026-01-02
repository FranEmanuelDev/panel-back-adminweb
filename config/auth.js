// backend/auth.js
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// Configuración
const JWT_SECRET = process.env.JWT_SECRET || 'carbonosoft-secret-key-2024-super-secret';
const JWT_EXPIRES_IN = '24h'; // Token válido por 24 horas

// Usuario hardcodeado con contraseña hasheada
// Contraseña: RiverPlate1986
// Hash generado con bcrypt
const USERS = {
  carbonosoftdev: {
    username: 'carbonosoftdev',
    // Este hash corresponde a "RiverPlate1986"
    passwordHash: '$2b$10$jAKoTyIAQQl/Fn1.A3xXsemwF5p8QQ4bzZUL1luNLrgP1zRm7FM1q',
    role: 'admin'
  }
};

// Función para generar hash de contraseña (usar solo para crear nuevos usuarios)
async function hashPassword(password) {
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
}

// Función para verificar contraseña
async function verifyPassword(password, hash) {

  const result = await bcrypt.compare(password, hash);

  return result;
}

// Función para generar JWT token
function generateToken(username, role) {
  return jwt.sign(
    { username, role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

// Función para verificar JWT token
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

// Middleware para proteger rutas
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const decoded = verifyToken(token);
  
  if (!decoded) {
    return res.status(403).json({ error: 'Token inválido o expirado' });
  }

  req.user = decoded;
  next();
}

// Función de login
async function login(username, password) {
  const user = USERS[username];

  if (!user) {
    return { success: false, error: 'Usuario no encontrado' };
  }
  console.log("usuario",username)
  console.log("contraseña1",password)
  console.log("contraseña2",user.passwordHash)
  
  const isValid = await verifyPassword(password, user.passwordHash);
  
  if (!isValid) {
    return { success: false, error: 'Contraseña incorrecta' };
  }

  const token = generateToken(user.username, user.role);
  
  return {
    success: true,
    token,
    user: {
      username: user.username,
      role: user.role
    }
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  authenticateToken,
  login,
  USERS
};
const express = require('express');
const router = express.Router();
const db = require('../data/db');
const multer = require('multer'); // <--- Esto es lo que falta
const path = require('path');     // <--- Esto también

// --- CONFIGURACIÓN DE MULTER ---
const storage = multer.diskStorage({
    destination: 'public/uploads/', 
    filename: (req, file, cb) => {
        // Esto le pone un nombre único a la foto de perfil: avatar-12345.jpg
        cb(null, `avatar-${Date.now()}${path.extname(file.originalname)}`);
    }
});
const upload = multer({ storage: storage }); // <--- Aquí se define 'upload'

// ... después de esto ya puedes poner tus rutas como router.post('/actualizar', ...)

// Ruta para registrar usuario con verificación de experto
router.post('/registro', async (req, res) => {
    const { username, email, password, expert_bio } = req.body;
    
    try {
        const query = 'INSERT INTO users (username, email, password, is_expert, expert_bio) VALUES (?, ?, ?, ?, ?)';
        // Si expert_bio viene vacío, lo ponemos como null
        const isExpert = expert_bio ? 1 : 0;
        
        await db.query(query, [username, email, password, isExpert, expert_bio || null]);
        
        res.status(201).json({ success: true, message: "Registrado" });
    } catch (error) {
        console.error("LOG DEL ERROR:", error); // Esto se ve en la terminal
        res.status(500).json({ success: false, message: error.message }); // Esto envía JSON al navegador
    }
});

// Ruta para iniciar sesión
router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    try {
        // Buscamos al usuario por nombre o email que coincida con la contraseña
        const [rows] = await db.query(
            'SELECT id, username, email, is_expert FROM users WHERE (username = ? OR email = ?) AND password = ?', 
            [username, username, password]
        );

        if (rows.length > 0) {
            // Si lo encuentra, enviamos éxito y los datos del usuario
            res.json({ 
                success: true, 
                user: rows[0] 
            });
        } else {
            // Si no coincide, enviamos error 401 (No autorizado)
            res.status(401).json({ 
                success: false, 
                message: 'Usuario o contraseña incorrectos' 
            });
        }
    } catch (error) {
        console.error("Error en el login:", error);
        res.status(500).json({ 
            success: false, 
            message: 'Error interno del servidor' 
        });
    }
});

// Ruta para actualizar el perfil (Nombre y Foto)
router.post('/actualizar', upload.single('fotoPerfil'), async (req, res) => {
    try {
        const { idUsuario, nombreUsuario } = req.body;
        let nuevaFotoRuta = null;

        // Si el usuario subió una foto nueva, obtenemos la ruta
        if (req.file) {
            nuevaFotoRuta = `/uploads/${req.file.filename}`;
        }

        // 1. Si hay foto nueva, actualizamos nombre y foto
        if (nuevaFotoRuta) {
            await db.query(
                'UPDATE users SET username = ?, foto_perfil = ? WHERE id = ?',
                [nombreUsuario, nuevaFotoRuta, idUsuario]
            );
            
            // También actualizamos el nombre en la tabla de posts para que no haya inconsistencias
            await db.query('UPDATE posts SET username = ? WHERE user_id = ?', [nombreUsuario, idUsuario]);

            res.json({ 
                success: true, 
                nuevoUsername: nombreUsuario, 
                nuevaFoto: nuevaFotoRuta 
            });
        } 
        // 2. Si NO hay foto, solo actualizamos el nombre
        else {
            await db.query(
                'UPDATE users SET username = ? WHERE id = ?',
                [nombreUsuario, idUsuario]
            );
            
            await db.query('UPDATE posts SET username = ? WHERE user_id = ?', [nombreUsuario, idUsuario]);

            res.json({ 
                success: true, 
                nuevoUsername: nombreUsuario 
            });
        }

    } catch (error) {
        console.error("Error al actualizar perfil:", error);
        res.status(500).json({ success: false, error: "Error interno del servidor" });
    }
});

module.exports = router;
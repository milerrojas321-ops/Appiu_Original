const express = require('express');
const router = express.Router();
const db = require('../data/db'); 
const multer = require('multer');
const path = require('path');

// Configuración de almacenamiento para fotos de posts
const storage = multer.diskStorage({
    destination: 'public/uploads/', 
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// 1. OBTENER TODAS LAS PUBLICACIONES (CON FOTO DE PERFIL)
router.get('/', async (req, res) => {
    try {
        // Usamos JOIN para traer la foto de perfil actual del usuario que posteó
        const sql = `
            SELECT p.*, u.foto_perfil 
            FROM posts p 
            JOIN users u ON p.user_id = u.id 
            ORDER BY p.created_at DESC`;
        const [rows] = await db.query(sql);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 2. CREAR PUBLICACIÓN
router.post('/crear', upload.single('image'), async (req, res) => {
    try {
        const { user_id, username, content, plant_name } = req.body;
        const image_url = req.file ? `/uploads/${req.file.filename}` : null;

        const query = 'INSERT INTO posts (user_id, username, content, plant_name, image_url) VALUES (?, ?, ?, ?, ?)';
        await db.query(query, [user_id, username, content, plant_name, image_url]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 3. GUARDAR UN COMENTARIO (ESTA ES LA QUE TE FALTABA)
router.post('/:id/comentario', async (req, res) => {
    const post_id = req.params.id;
    const { user_id, username, texto } = req.body;

    try {
        const query = 'INSERT INTO comments (post_id, user_id, username, texto) VALUES (?, ?, ?, ?)';
        await db.query(query, [post_id, user_id, username, texto]);
        res.json({ success: true, message: "Comentario guardado correctamente" });
    } catch (error) {
        console.error("Error al insertar comentario:", error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 4. OBTENER COMENTARIOS DE UN POST
router.get('/:id/comentarios', async (req, res) => {
    const post_id = req.params.id;
    try {
        const [rows] = await db.query('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at ASC', [post_id]);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 5. DAR O QUITAR LIKE
router.post('/:id/like', async (req, res) => {
    const postId = req.params.id;
    const { user_id } = req.body;

    try {
        const [existe] = await db.query(
            'SELECT * FROM post_likes WHERE user_id = ? AND post_id = ?', 
            [user_id, postId]
        );

        if (existe.length > 0) {
            await db.query('DELETE FROM post_likes WHERE user_id = ? AND post_id = ?', [user_id, postId]);
            await db.query('UPDATE posts SET likes = likes - 1 WHERE id = ?', [postId]);
            res.json({ success: true, action: 'removed' });
        } else {
            await db.query('INSERT INTO post_likes (user_id, post_id) VALUES (?, ?)', [user_id, postId]);
            await db.query('UPDATE posts SET likes = likes + 1 WHERE id = ?', [postId]);
            res.json({ success: true, action: 'added' });
        }
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
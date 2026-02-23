const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const db = require('./database.js'); // Menggunakan modul database terpisah

const app = express();
const PORT = 3000;

// 1. Konfigurasi Session & Middleware
app.use(session({
    secret: 'kunci-rahasia-sekolah', // Ganti dengan yang lebih kuat di production
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false } // Set ke true jika menggunakan HTTPS
}));

app.use(bodyParser.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads')); // Serve file yang diupload

// 2. Konfigurasi Upload (Multer)
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/uploads/')
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname)) // Nama unik
    }
});
const upload = multer({ storage: storage });

// === 3. AUTH ROUTES ===

// Login
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    console.log(`Mencoba login untuk user: ${username}`);
    
    db.get("SELECT * FROM users WHERE username = ?", [username], (err, user) => {
        if (err) {
            console.error("Database error:", err);
            return res.status(500).json({ success: false, message: 'Server error' });
        }
        
        if (!user) {
            console.log("User tidak ditemukan.");
            return res.status(401).json({ success: false, message: 'User tidak ditemukan' });
        }
        
        // Cek password hash
        if (bcrypt.compareSync(password, user.password)) {
            console.log("Login Berhasil!");
            req.session.loggedin = true;
            req.session.username = username;
            res.json({ success: true, username: username });
        } else {
            console.log("Password Salah.");
            res.status(401).json({ success: false, message: 'Password salah' });
        }
    });
});

// Logout
app.post('/api/auth/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// Cek Status Login
app.get('/api/auth/check', (req, res) => {
    if (req.session.loggedin) {
        res.json({ loggedin: true, user: req.session.username });
    } else {
        res.json({ loggedin: false });
    }
});

// Middleware Proteksi Halaman Admin
function requireLogin(req, res, next) {
    if (req.session.loggedin) {
        next();
    } else {
        res.status(401).json({ message: "Unauthorized. Please login." });
    }
}

// === 4. CRUD API (DATA) ===

// --- PROFILE ---
app.get('/api/profile', (req, res) => {
    db.get("SELECT * FROM profile LIMIT 1", (err, row) => res.json(row));
});

app.put('/api/profile', requireLogin, (req, res) => {
    const { name, role, bio } = req.body;
    db.run("UPDATE profile SET name = ?, role = ?, bio = ? WHERE id = 1", [name, role, bio], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Updated" });
    });
});

// Upload Foto Profil
app.post('/api/profile/upload', requireLogin, upload.single('photo'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const photoUrl = `uploads/${req.file.filename}`;
    
    db.run("UPDATE profile SET photo_url = ? WHERE id = 1", [photoUrl], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ url: photoUrl });
    });
});

// --- EDUCATION ---
app.get('/api/education', (req, res) => {
    db.all("SELECT * FROM education ORDER BY id ASC", (err, rows) => res.json(rows));
});

app.post('/api/education', requireLogin, (req, res) => {
    const { level, school_name, year_start, year_end } = req.body;
    db.run("INSERT INTO education (level, school_name, year_start, year_end) VALUES (?, ?, ?, ?)", 
        [level, school_name, year_start, year_end], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        });
});

app.delete('/api/education/:id', requireLogin, (req, res) => {
    db.run("DELETE FROM education WHERE id = ?", req.params.id, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ deleted: true });
    });
});

// --- PROJECTS (CRUD Lengkap) ---
app.get('/api/projects', (req, res) => {
    db.all("SELECT * FROM projects ORDER BY id DESC", (err, rows) => res.json(rows));
});

// Create Project (Upload Gambar & Data)
app.post('/api/projects', requireLogin, upload.single('image'), (req, res) => {
    const { title, description, link } = req.body;
    const imageUrl = req.file ? `uploads/${req.file.filename}` : 'uploads/default-project.png';

    db.run("INSERT INTO projects (title, description, image_url, link) VALUES (?, ?, ?, ?)",
        [title, description, imageUrl, link], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, imageUrl });
        });
});

app.delete('/api/projects/:id', requireLogin, (req, res) => {
    db.run("DELETE FROM projects WHERE id = ?", req.params.id, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ deleted: true });
    });
});


// Start Server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

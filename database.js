const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

// Database setup
const db = new sqlite3.Database('./portfolio.db', (err) => {
    if (err) console.error("Database connection error: " + err.message);
    else console.log('Connected to the Professional SQLite database.');
});

db.serialize(() => {
    // 1. Tabel Users (Admin)
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT
    )`);

    // Create default admin user if not exists
    const checkUser = db.prepare("SELECT count(*) as count FROM users WHERE username = ?");
    checkUser.get("admin", (err, row) => {
        if (row.count === 0) {
            const salt = bcrypt.genSaltSync(10);
            const hash = bcrypt.hashSync("admin123", salt); // Default password: admin123
            db.run("INSERT INTO users (username, password) VALUES (?, ?)", ["admin", hash]);
            console.log("Default Admin created: username 'admin', password 'admin123'");
        }
    });
    checkUser.finalize();

    // 2. Tabel Profile (Enhanced)
    db.run(`CREATE TABLE IF NOT EXISTS profile (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        role TEXT,
        bio TEXT,
        photo_url TEXT
    )`);

    // Default Profile Data
    db.get("SELECT COUNT(*) as count FROM profile", (err, row) => {
        if (row.count === 0) {
            db.run("INSERT INTO profile (name, role, bio, photo_url) VALUES ('Nama Anda', 'Web Developer', 'Seorang siswa SMK yang antusias dengan teknologi web modern.', 'uploads/default-profile.png')");
        }
    });

    // 3. Tabel Education
    db.run(`CREATE TABLE IF NOT EXISTS education (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        level TEXT,
        school_name TEXT,
        year_start TEXT,
        year_end TEXT
    )`);

    // Default Education Data
    db.get("SELECT COUNT(*) as count FROM education", (err, row) => {
        if (row.count === 0) {
            const stmt = db.prepare("INSERT INTO education (level, school_name, year_start, year_end) VALUES (?, ?, ?, ?)");
            stmt.run("Sekolah Dasar", "SDN 01 Harapan", "2010", "2016");
            stmt.run("SMP", "SMPN 05 Kota", "2016", "2019");
            stmt.run("SMK (RPL)", "SMK Teknologi 1", "2019", "Sekarang");
            stmt.finalize();
        }
    });

    // 4. Tabel Projects (New Feature!)
    db.run(`CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        description TEXT,
        image_url TEXT,
        link TEXT
    )`);
});

module.exports = db;

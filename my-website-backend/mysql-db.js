require("dotenv").config();

const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD || "",
  database: process.env.MYSQL_DATABASE,

// MySQL SSL/TLS Configuration for TiDB Cloud
ssl: {
  minVersion: "TLSv1.2"
},

waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0
});

async function initialize() {
  const missing = ["MYSQL_HOST", "MYSQL_USER", "MYSQL_DATABASE"]
    .filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing MySQL configuration: ${missing.join(", ")}. Set these values in my-website-backend/.env.`);
  }

  await pool.query("SELECT 1");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(254) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      qualification VARCHAR(120),
      course VARCHAR(120),
      phone VARCHAR(40),
      gender VARCHAR(40),
      date_of_birth CHAR(10),
      profile_photo MEDIUMTEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(254) NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash CHAR(64) NOT NULL PRIMARY KEY,
      user_id INT UNSIGNED NOT NULL,
      expires_at VARCHAR(40) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX sessions_user_id_idx (user_id),
      INDEX sessions_expiry_idx (expires_at),
      CONSTRAINT sessions_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

pool.initialize = initialize;

module.exports = pool;

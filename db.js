const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'scheduling.db');
let _db = null;

async function initDb() {
    const SQL = await initSqlJs();
    if (fs.existsSync(DB_PATH)) {
        _db = new SQL.Database(fs.readFileSync(DB_PATH));
    } else {
        _db = new SQL.Database();
    }
    _db.run('PRAGMA journal_mode = WAL');
    _db.run('PRAGMA foreign_keys = ON');
    return _db;
}

function save() {
    const data = _db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// sql.js named params need '@paramName' as the key to match ':paramName'/'@paramName' in SQL
function toBindings(params) {
    const out = {};
    for (const [k, v] of Object.entries(params)) {
        out[`@${k}`] = v;
    }
    return out;
}

function query(sql, params = {}) {
    if (!_db) throw new Error('DB not initialized');
    const stmt = _db.prepare(sql);
    if (Object.keys(params).length) stmt.bind(toBindings(params));
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
}

function get(sql, params = {}) {
    return query(sql, params)[0] ?? null;
}

function run(sql, params = {}) {
    if (!_db) throw new Error('DB not initialized');
    if (Object.keys(params).length) {
        _db.run(sql, toBindings(params));
    } else {
        _db.run(sql);
    }
    const changes = _db.getRowsModified();
    const result = _db.exec('SELECT last_insert_rowid() AS id');
    const lastInsertRowid = result.length ? result[0].values[0][0] : null;
    save();
    return { changes, lastInsertRowid };
}

module.exports = { initDb, query, run, get, save };

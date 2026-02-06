import db from "../db.js";

class User {
  static get(userId) {
    return db.prepare(
      "SELECT * FROM users WHERE user_id = ?"
    ).get(userId);
  }

  static create(userId) {
    return db.prepare(
      "INSERT OR IGNORE INTO users (user_id, joined_at) VALUES (?, ?)"
    ).run(userId, Math.floor(Date.now() / 1000));
  }
}

export default User;
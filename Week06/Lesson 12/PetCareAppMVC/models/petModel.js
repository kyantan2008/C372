const connection = require('../config/db');

function createPet(ownerId, name, species, breed, age, dateOfBirth, image, callback) {
  const sql = 'INSERT INTO pets (owner_id, name, species, breed, age, date_of_birth, image) VALUES (?, ?, ?, ?, ?, ?, ?)';
  connection.query(sql, [ownerId, name, species, breed, age, dateOfBirth, image], callback);
}

function getPetsByOwner(ownerId, callback) {
  const sql = 'SELECT * FROM pets WHERE owner_id = ?';
  connection.query(sql, [ownerId], callback);
}

module.exports = {
  createPet,
  getPetsByOwner
};

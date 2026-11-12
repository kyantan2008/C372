const connectionPool = require('../config/db');

function getBookingsByOwner(ownerId, callback) {
  const sql = `
    SELECT
      booking.id AS booking_id,
      DATE_FORMAT(booking.booking_date, '%Y-%m-%d') AS booking_date,
      pet.name AS pet_name,
      service.name AS service_name,
      booking.booked_price,
      booking.booking_status,
      payment.payment_status
    FROM service_bookings AS booking
    JOIN pets AS pet ON pet.id = booking.pet_id
    JOIN services AS service ON service.id = booking.service_id
    LEFT JOIN payments AS payment ON payment.booking_id = booking.id
    WHERE pet.owner_id = ?
    ORDER BY booking.created_at DESC, booking.id DESC
  `;
  connectionPool.query(sql, [ownerId], callback);
}

function createPendingBooking(ownerId, petId, serviceId, bookingDate, callback) {
  connectionPool.getConnection((connectionError, transactionConnection) => {
    if (connectionError) return callback(connectionError);

    transactionConnection.beginTransaction((beginError) => {
      if (beginError) {
        transactionConnection.release();
        return callback(beginError);
      }

      let completed = false;
      function finish(error, result) {
        if (completed) return;
        completed = true;
        transactionConnection.release();
        callback(error, result);
      }

      function rollback(error, result) {
        transactionConnection.rollback((rollbackError) => {
          if (rollbackError) {
            console.error('Error rolling back service booking transaction:', rollbackError);
            if (!error) error = rollbackError;
          }
          finish(error, result);
        });
      }

      const bookingSql = `
        INSERT INTO service_bookings
          (pet_id, service_id, booking_date, booked_price, booking_status)
        SELECT pet.id, service.id, ?, service.price, 'pending'
        FROM pets AS pet
        JOIN services AS service ON service.id = ?
        WHERE pet.id = ?
          AND pet.owner_id = ?
          AND service.is_active = 1
      `;

      transactionConnection.query(
        bookingSql,
        [bookingDate, serviceId, petId, ownerId],
        (bookingError, bookingResult) => {
          if (bookingError) return rollback(bookingError);
          if (bookingResult.affectedRows === 0) return rollback(null, null);
          if (bookingResult.affectedRows !== 1) {
            return rollback(new Error('Expected exactly one service booking to be inserted.'));
          }

          const bookingId = bookingResult.insertId;
          const paymentSql = `
            INSERT INTO payments
              (booking_id, amount, payment_status, payment_reference)
            SELECT id, booked_price, 'pending', NULL
            FROM service_bookings
            WHERE id = ?
          `;

          transactionConnection.query(paymentSql, [bookingId], (paymentError, paymentResult) => {
            if (paymentError) return rollback(paymentError);
            if (paymentResult.affectedRows !== 1) {
              return rollback(new Error('Expected exactly one pending payment to be inserted.'));
            }

            transactionConnection.commit((commitError) => {
              if (commitError) return rollback(commitError);
              finish(null, {
                bookingId,
                paymentId: paymentResult.insertId
              });
            });
          });
        }
      );
    });
  });
}

module.exports = {
  createPendingBooking,
  getBookingsByOwner
};

const assert = require('node:assert/strict');
const test = require('node:test');
const Booking = require('../models/serviceBookingModel');
const controller = require('../controllers/serviceController');
const pool = require('../config/db');

function makeRequest(body) {
  const flashes = { success: [], error: [] };
  return {
    body,
    session: { user: { id: 4 } },
    flashes,
    flash(type, message) {
      if (message !== undefined) flashes[type].push(message);
      return flashes[type];
    }
  };
}

function makeResponse() {
  return {
    redirect(path) {
      this.path = path;
    }
  };
}

function localDate(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

test('accepts today and future booking dates', () => {
  const originalCreate = Booking.createPendingBooking;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dates = [localDate(new Date()), localDate(tomorrow)];
  let callCount = 0;

  Booking.createPendingBooking = (ownerId, petId, serviceId, bookingDate, callback) => {
    callCount++;
    callback(null, { bookingId: 7, paymentId: 9 });
  };

  try {
    for (const bookingDate of dates) {
      const req = makeRequest({ petId: '5', serviceId: '2', bookingDate });
      const res = makeResponse();
      controller.createBooking(req, res);
      assert.equal(res.path, '/bookings');
      assert.equal(
        req.flashes.success[0],
        'Booking created. Payment is pending; no payment has been processed.'
      );
    }
    assert.equal(callCount, 2);
  } finally {
    Booking.createPendingBooking = originalCreate;
  }
});

test('rejects invalid IDs and dates before saving', () => {
  const originalCreate = Booking.createPendingBooking;
  const today = localDate(new Date());
  const invalidBookings = [
    { petId: '5', serviceId: '2', bookingDate: '' },
    { petId: '5', serviceId: '2', bookingDate: '2026-2-03' },
    { petId: '5', serviceId: '2', bookingDate: '2026-02-30' },
    { petId: '5', serviceId: '2', bookingDate: '2000-01-01' },
    { petId: '', serviceId: '2', bookingDate: today },
    { petId: '0', serviceId: '2', bookingDate: today },
    { petId: '-1', serviceId: '2', bookingDate: today },
    { petId: 'invalid', serviceId: '2', bookingDate: today },
    { petId: '5', serviceId: '', bookingDate: today }
  ];

  Booking.createPendingBooking = () => {
    throw new Error('Invalid booking reached the model.');
  };

  try {
    for (const body of invalidBookings) {
      const req = makeRequest(body);
      const res = makeResponse();
      controller.createBooking(req, res);
      assert.equal(res.path, '/services');
      assert.equal(req.flashes.error[0], 'Choose a pet, service, and valid booking date.');
    }
  } finally {
    Booking.createPendingBooking = originalCreate;
  }
});

test('creates the booking and payment transactionally from the database price', async () => {
  const originalGetConnection = pool.getConnection;
  const statements = [];
  let committed = false;
  let released = 0;
  const connection = {
    beginTransaction(callback) {
      callback(null);
    },
    query(sql, params, callback) {
      statements.push({ sql, params });
      if (statements.length === 1) {
        callback(null, { affectedRows: 1, insertId: 31 });
      } else {
        callback(null, { affectedRows: 1, insertId: 44 });
      }
    },
    commit(callback) {
      committed = true;
      callback(null);
    },
    rollback(callback) {
      callback(null);
    },
    release() {
      released++;
    }
  };
  pool.getConnection = (callback) => callback(null, connection);

  try {
    const result = await new Promise((resolve) => {
      Booking.createPendingBooking(8, 12, 3, '2026-11-12', (error, booking) => {
        resolve({ error, booking });
      });
    });

    assert.ifError(result.error);
    assert.deepEqual(result.booking, { bookingId: 31, paymentId: 44 });
    assert.match(statements[0].sql, /pet\.owner_id = \?/);
    assert.match(statements[0].sql, /service\.is_active = 1/);
    assert.match(statements[0].sql, /service\.price/);
    assert.deepEqual(statements[0].params, ['2026-11-12', 3, 12, 8]);
    assert.match(statements[1].sql, /SELECT id, booked_price, 'pending', NULL/);
    assert.deepEqual(statements[1].params, [31]);
    assert.equal(committed, true);
    assert.equal(released, 1);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('rolls back and releases the connection when payment insertion fails', async () => {
  const originalGetConnection = pool.getConnection;
  const paymentError = new Error('simulated payment insertion failure');
  let queryCount = 0;
  let rolledBack = false;
  let committed = false;
  let released = 0;
  const connection = {
    beginTransaction(callback) {
      callback(null);
    },
    query(sql, params, callback) {
      queryCount++;
      if (queryCount === 1) callback(null, { affectedRows: 1, insertId: 31 });
      else callback(paymentError);
    },
    commit(callback) {
      committed = true;
      callback(null);
    },
    rollback(callback) {
      rolledBack = true;
      callback(null);
    },
    release() {
      released++;
    }
  };
  pool.getConnection = (callback) => callback(null, connection);

  try {
    const result = await new Promise((resolve) => {
      Booking.createPendingBooking(8, 12, 3, '2026-11-12', (error, booking) => {
        resolve({ error, booking });
      });
    });

    assert.equal(result.error, paymentError);
    assert.equal(result.booking, undefined);
    assert.equal(rolledBack, true);
    assert.equal(committed, false);
    assert.equal(released, 1);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

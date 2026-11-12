const Pet = require('../models/petModel');
const Service = require('../models/serviceModel');
const ServiceBooking = require('../models/serviceBookingModel');

const validationMessage = 'Choose a pet, service, and valid booking date.';
const unavailableMessage = 'That pet or service is unavailable for booking.';
const bookingErrorMessage = 'Unable to create the booking. Please try again.';
const bookingSuccessMessage = 'Booking created. Payment is pending; no payment has been processed.';

function positiveInteger(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function localDateString(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidBookingDate(value, today) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return false;

  const calendarDate = new Date(0);
  calendarDate.setHours(0, 0, 0, 0);
  calendarDate.setFullYear(year, month - 1, day);

  return calendarDate.getFullYear() === year
    && calendarDate.getMonth() === month - 1
    && calendarDate.getDate() === day
    && value >= today;
}

function listServices(req, res) {
  const ownerId = req.session.user.id;

  Pet.getPetsByOwner(ownerId, (petError, pets) => {
    if (petError) {
      console.error('Error loading pets for service booking:', petError);
      return res.status(500).send('Unable to load pets.');
    }

    Service.getActiveServices((serviceError, services) => {
      if (serviceError) {
        console.error('Error loading services:', serviceError);
        return res.status(500).send('Unable to load services.');
      }

      const requestedPetId = req.query.petId;
      const selectedPetId = pets.some((pet) => String(pet.id) === String(requestedPetId))
        ? String(requestedPetId)
        : '';

      return res.render('services', {
        pets,
        services,
        selectedPetId,
        today: localDateString(new Date()),
        messages: req.flash('success'),
        errors: req.flash('error'),
        session: req.session
      });
    });
  });
}

function createBooking(req, res) {
  const ownerId = req.session.user.id;
  const petId = positiveInteger(req.body.petId);
  const serviceId = positiveInteger(req.body.serviceId);
  const bookingDate = req.body.bookingDate;
  const today = localDateString(new Date());

  if (!petId || !serviceId || !isValidBookingDate(bookingDate, today)) {
    req.flash('error', validationMessage);
    return res.redirect('/services');
  }

  ServiceBooking.createPendingBooking(
    ownerId,
    petId,
    serviceId,
    bookingDate,
    (error, booking) => {
      if (error) {
        console.error('Error creating service booking:', error);
        req.flash('error', bookingErrorMessage);
        return res.redirect(`/services?petId=${petId}`);
      }

      if (!booking) {
        req.flash('error', unavailableMessage);
        return res.redirect('/services');
      }

      req.flash('success', bookingSuccessMessage);
      return res.redirect('/bookings');
    }
  );
}

function listBookings(req, res) {
  const ownerId = req.session.user.id;

  ServiceBooking.getBookingsByOwner(ownerId, (error, bookings) => {
    if (error) {
      console.error('Error loading booking history:', error);
      return res.status(500).send('Unable to load booking history.');
    }

    return res.render('bookings', {
      bookings,
      messages: req.flash('success'),
      errors: req.flash('error'),
      session: req.session
    });
  });
}

module.exports = {
  listServices,
  createBooking,
  listBookings
};

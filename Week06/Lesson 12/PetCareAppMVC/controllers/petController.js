const petModel = require('../models/petModel');

// Add Pet Form
function newPetForm(req, res) {
  res.render('newPet', {
    errors: req.flash('error'),
    session: req.session
  });
}

// Handle Add Pet Submission
function createPet(req, res) {
  const { pet_name, species, breed, age, date_of_birth } = req.body;
  let petImage;

  if (req.file) {
    petImage = req.file.filename; // use uploaded filename
  } else {
    petImage = null;
  }

  // Date of birth is optional; store NULL when left blank.
  const dateOfBirth = date_of_birth ? date_of_birth : null;

  const ownerId = req.session.user.id;

  petModel.createPet(ownerId, pet_name, species, breed, age, dateOfBirth, petImage, (err) => {
    if (err) {
      console.error(err);
      req.flash('error', "Sorry, we couldn't add your pet just now. Please check the details and try again.");
      return res.redirect('/pets/new');
    }
    res.redirect('/journals');
  });
}

module.exports = { newPetForm, createPet };

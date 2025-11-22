const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/admin_middleware");
const jwt = require("jsonwebtoken");
const validateRequest = require("../validation/validateRequest");
const {
  signInSchema,
  signUpSchema,
} = require("../validation/userValidationSchema");
const {
  signIn,
  signUp,
  verifyAdmin,
} = require("../controllers/admin.auth.controller");
const logger = require("../utils/logger");
const { poolClient } = require("../config/database");
const zod = require("zod");
const nodemailer = require("nodemailer");
const { hashPassword } = require("../config/hash");
const emailSender = require("../utils/emailSender");
const { getUsers, userRegistration, userUpdation, userDeletion } = require("../controllers/adminUserController");
const { getLocationOptions, getLocations, locationRegistration, locationUpdation, locationDeletion, getAmenities } = require("../controllers/adminLocationManagement.controller");
const { getVillas, villaRegistration, villaUpdation, villaDeletion, villaImageUpload, multerVillaImageUpload, villaImageDelete } = require("../controllers/adminVillaController");
const { getCamps, campRegistration, campUpdation, campDeletion, multerCampImageUpload, campImageUpload, campImageDelete } = require("../controllers/admin.camp.controller");
const { getTreks, trekRegistration, trekUpdation, trekDeletion, multerTrekImageUpload, trekImageUpload } = require("../controllers/adminTrekController");

// Assuming these are defined elsewhere (models or interfaces)
// const User, Admin, Course;

// const JWT_SECRET = process.env.JWT_SECRET; // Replace with actual secret in production

// Route to get sample villas (replace with actual villa data logic)
router.get("/", (req, res) => {
  res.status(200).json({ status: "Admin running" });
});


router.post("/signin", validateRequest(signInSchema), signIn);

router.post("/signup", validateRequest(signUpSchema), signUp);

router.get("/verify-token", verifyToken, verifyAdmin);

router.get("/amenities", verifyToken, getAmenities);


// User Management
router.get("/users", verifyToken, getUsers);

router.post("/users/registration", verifyToken, userRegistration );

router.post("/users/update", verifyToken, userUpdation);

router.post("/users/delete", verifyToken, userDeletion);
// User Management

// Location Management
router.get("/getLocationSel", verifyToken, getLocationOptions);

router.get("/location", verifyToken, getLocations);

router.post("/location/registration", verifyToken, locationRegistration);

router.post("/location/update", verifyToken, locationUpdation);

router.post("/location/delete", verifyToken, locationDeletion);
// Location Management

// Villas Management
router.get("/villas", verifyToken, getVillas);

router.post("/villa/registration", verifyToken, villaRegistration);

router.post("/villa/image/upload", verifyToken, multerVillaImageUpload, villaImageUpload);

router.post("/villa/image/delete", verifyToken, villaImageDelete);


router.post("/villa/update", verifyToken, villaUpdation);

router.post("/villa/delete", verifyToken, villaDeletion);
// Villas Management

// Camp Management
router.get("/camps", verifyToken, getCamps);

router.post("/camp/registration", verifyToken, campRegistration);

router.post("/camp/update", verifyToken, campUpdation);

router.post("/camp/delete", verifyToken, campDeletion);

router.post("/camp/image/upload", verifyToken, multerCampImageUpload, campImageUpload);

router.post("/camp/image/delete", verifyToken, campImageDelete);
// Camp Management


// Trek Management
// Villas Management
router.get("/treks", verifyToken, getTreks);

router.post("/trek/registration", verifyToken, trekRegistration);

router.post("/trek/update", verifyToken, trekUpdation);

router.post("/trek/delete", verifyToken, trekDeletion);

router.post("/trek/image/upload", verifyToken, multerCampImageUpload, campImageUpload);

router.post("/trek/image/delete", verifyToken, campImageDelete);
// Villas Management, verifyToken, trekDeletion);
// Trek Management

module.exports = router;

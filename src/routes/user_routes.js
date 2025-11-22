const express = require("express");
const router = express.Router();
const userValidation = require("../validation/userValidationSchema");
const { hashPassword } = require("../config/hash");
const poolClient = require("../config/database");
const {
  signIn,
  signUp,
  verifyUser,
} = require("../controllers/userAuth.controller");
const validateRequest = require("../validation/validateRequest");
const {
  signInSchema,
  signUpSchema,
} = require("../validation/userValidationSchema");
const { verifyToken } = require("../middleware/user_middleware");
const logger = require("../utils/logger");

router.post("/signin", validateRequest(signInSchema), signIn);

router.post("/signup", validateRequest(signUpSchema), signUp);

router.get("/verify-token", validateRequest(signUpSchema), verifyUser);

router.get("/dashboard", verifyToken, async (req, res) => {
  try {
    // const resLocations = await poolClient.query(
    //   "SELECT * FROM locations where delete_status = 0"
    // );

    // const resTrendingVillas = await poolClient.query(
    //   "SELECT * FROM villas where delete_status = 0 and is_trending = 1"
    // );
    // const resTopVillas = await poolClient.query(
    //   "SELECT * FROM villas where delete_status = 0 and rating > 4 order by rating desc limit 10"
    // );

    // const resTrendingTreks = await poolClient.query(
    //   "SELECT * FROM treks where delete_status = 0 and is_trending = 1"
    // );
    // const resTopTreks = await poolClient.query(
    //   "SELECT * FROM treks where delete_status = 0 and rating > 4 order by rating desc limit 10"
    // );

    // const resTrendingCamps = await poolClient.query(
    //   "SELECT * FROM camps where delete_status = 0 and is_trending = 1"
    // );
    // const resTopCapms = await poolClient.query(
    //   "SELECT * FROM camps where delete_status = 0 and rating > 4 order by rating desc limit 10"
    // );

    const query = `
  -- Fetch locations
  SELECT 'locations' AS dataset, l.* 
  FROM locations l 
  WHERE l.delete_status = 0
  
  UNION ALL
  
  -- Fetch trending villas
  SELECT 'trending_villas' AS dataset, v.* 
  FROM villas v 
  WHERE v.delete_status = 0 AND v.is_available = 1 AND v.is_trending = 1 order by v.rating desc limit 10
  
  UNION ALL
  
  -- Fetch top villas
  SELECT 'top_villas' AS dataset, v.* 
  FROM villas v 
  WHERE v.delete_status = 0  AND v.is_available = 1 AND v.rating > 4 
  ORDER BY v.rating DESC LIMIT 10
  
  UNION ALL
  
  -- Fetch trending treks
  SELECT 'trending_treks' AS dataset, t.* 
  FROM treks t 
  WHERE t.delete_status = 0 AND t.is_trending = 1
  order by t.rating desc limit 10
  
  UNION ALL
  
  -- Fetch top treks
  SELECT 'top_treks' AS dataset, t.* 
  FROM treks t 
  WHERE t.delete_status = 0 AND t.rating > 4 
  ORDER BY t.rating DESC LIMIT 10
  
  UNION ALL
  
  -- Fetch trending camps
  SELECT 'trending_camps' AS dataset, c.* 
  FROM camps c 
  WHERE c.delete_status = 0 AND c.is_trending = 1
  order by c.rating desc limit 10
  UNION ALL
  
  -- Fetch top camps
  SELECT 'top_camps' AS dataset, c.* 
  FROM camps c 
  WHERE c.delete_status = 0 AND c.rating > 4 
  ORDER BY c.rating DESC LIMIT 10;
`;

    const res = await poolClient.query(query);

    const responseData = {
      locations: resLocations.rows,
      tranding: {
        locations: [],
        trendingCards: [],
      },
      best_of_villas: [{}],
      best_of_camping: [{}],
      best_of_treking: [{}],
    };
  } catch (error) {
    logger.error("Error during fetching", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
});

router.post("/enroll", async (req, res) => {
  const { userId, courseId } = req.body; // Destructuring for concise code

  try {
    // Assuming User and Course models/functions are defined elsewhere
    const user = await User.findById(userId);
    const course = await Course.findById(courseId);

    if (!user || !course) {
      return res.status(404).json({ message: "User or course not found" });
    }

    user.courses.push(course);
    await user.save();

    res.status(200).json({ message: "Enrollment successful" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
});

module.exports = router;

const logger = require("../utils/logger");
const { poolClient } = require("../config/database");
const { response } = require("express");
const zod = require("zod");

const getLocationOptions = async (req, res) => {
  try {
    let query = "SELECT * FROM countries";
    let result = await poolClient.query(query);
    let countries = result.rows;

    let query1 = "SELECT * FROM states";
    let result1 = await poolClient.query(query1);
    let states = result1.rows;

    let query2 = "SELECT * FROM cities";
    let result2 = await poolClient.query(query2);
    let cities = result2.rows;

    return res.status(200).json({
      countries: countries,
      states,
      cities,
    });
  } catch (error) {
    logger.error("Error during fetching", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const getLocations = async (req, res) => {
  try {
    let query =
      "SELECT locations.*, locations.name as location_name, countries.name as country_name, states.name as state_name, cities.name as city_name FROM locations JOIN countries ON countries.Id = locations.country JOIN states ON states.Id = locations.state JOIN cities ON cities.Id = locations.city where locations.delete_status = 0";

    // let query = 'SELECT * FROM locations';
    let result = await poolClient.query(query);
    let locations = result.rows;

    return res.status(200).json({
      locations,
    });
  } catch (error) {
    logger.error("Error during fetching", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const locationRegistration = async (req, res) => {
  try {
    const { locationName, country, state, city } = req.body;

    const locationRegSchema = zod.object({
      locationName: zod.string().min(1, "location name is required"),
      country: zod.string().min(1, { message: "Country is required" }),
      state: zod.string().min(1, { message: "State is required" }),
      city: zod.string().min(1, { message: "City is required" }),
    });

    const validatedData = locationRegSchema.safeParse(req.body);

    if (!validatedData.success) {
      return res
        .status(411)
        .json({ message: "Invalid Inputs", error: validatedData.error });
    }

    // Create user in database
    const result = await poolClient.query(
      "INSERT INTO locations (name, country, state, city) VALUES ($1, $2, $3, $4) Returning *",
      [locationName, country, state, city]
    );

    // Release connection back to pool after query execution (important)
    // poolClient.release();

    return res
      .status(200)
      .json({ message: "Location added successfully", data: result.rows[0] });
  } catch (error) {
    console.error("Error creating location:", error);
    // poolClient.release(); // Release connection on error as well
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const locationUpdation = async (req, res) => {
  try {
    console.log(req.body);

    const { locationName, country, state, city, id } = req.body;

    const locationRegSchema = zod.object({
      locationName: zod.string().min(1, "location name is required"),
      country: zod.string().min(1, { message: "Country is required" }),
      state: zod.string().min(1, { message: "State is required" }),
      city: zod.string().min(1, { message: "City is required" }),
    });

    const validatedData = locationRegSchema.safeParse(req.body);

    if (!validatedData.success) {
      return res
        .status(411)
        .json({ message: "Invalid Inputs", error: validatedData.error });
    }

    // Create user in database
    const result = await poolClient.query(
      "UPDATE locations SET name=$1, country=$2, state=$3, city=$4 where id=$5 Returning *",
      [locationName, country, state, city, id]
    );

    // Release connection back to pool after query execution (important)
    // poolClient.release();

    return res
      .status(200)
      .json({ message: "Location updated successfully", data: result.rows[0] });
  } catch (error) {
    console.error("Error creating location:", error);
    // poolClient.release(); // Release connection on error as well
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const locationDeletion = async (req, res) => {
  try {
    console.log(req.body);
    let delete_ids = req.body;

    // Create user in database
    const result = await poolClient.query(
      "UPDATE locations SET delete_status=1 where id = ANY($1) Returning *",
      [delete_ids]
    );

    // Release connection back to pool after query execution (important)
    // poolClient.release();

    return res
      .status(200)
      .json({ message: "Location deleted successfully", data: result.rows });
  } catch (error) {
    console.error("Error creating location:", error);
    // poolClient.release(); // Release connection on error as well
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const getAmenities = async(req,res)=>{
  try {
    let query =
      "SELECT * FROM amenities  where amenities.delete_status = 0";

    // let query = 'SELECT * FROM locations';
    let result = await poolClient.query(query);
    let amenities = result.rows;

    return res.status(200).json({
      villaAmenities:amenities,
    });
  } catch (error) {
    logger.error("Error during fetching", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
}

module.exports = { getLocationOptions, getLocations, locationRegistration, locationUpdation, locationDeletion, getAmenities };

const logger = require("../utils/logger");
const { poolClient } = require("../config/database");
const { response } = require("express");
const zod = require("zod");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const format = require("pg-format");

// Function to delete an image
function deleteImage(imagePath) {
  // Resolve the full path to the image
  const fullPath = path.resolve(imagePath);
  console.log("Full Path - ", fullPath);
  // Check if the file exists
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, (err) => {
      if (err) {
        console.error(`Error deleting file: ${fullPath}`, err);
        return {
          status: false,
          message: `Error deleting file: ${fullPath}`,
          err,
        };
      } else {
        return {
          status: true,
          message: `File deleted successfully: ${fullPath}`,
        };
      }
    });
  } else {
    console.error(`File not found: ${fullPath}`);
    return { status: false, message: `File not found: ${fullPath}` };
  }
}

// Configure Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    console.log("files data", file);
    // const uploadDir = path.join(__dirname, "../public/uploads");

    const subdirectory = "camps"; // Replace with your desired subdirectory name
    const directoryPath = path.join("uploads", subdirectory);

    try {
      // Ensure the subdirectory exists
      fs.mkdirSync(directoryPath, { recursive: true });
      cb(null, directoryPath); // Pass the directory to the callback
    } catch (err) {
      console.error("Error creating subdirectory:", err);
      cb(err); // Pass the error to the callback
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = ["image/jpeg", "image/png"];
    if (!allowedMimeTypes.includes(file.mimetype)) {
      cb(new Error("Invalid file type. Only images are allowed."));
    }
    cb(null, true);
  },
  limits: { fileSize: 1024 * 1024 * 2 }, // 2MB file size limit
}); // Allow up to 10 files

const multerCampImageUpload = upload.array("files", 10);

const getCamps = async (req, res) => {
  try {
    let query = `SELECT camps.*, locations.name as location_text, amenities::text[]::integer[] AS amenities, JSON_AGG( 
        JSON_BUILD_OBJECT(
            'image_id', camp_images.id,
            'image_url', camp_images.image_url,
            'image_name', camp_images.image_name,
            'image_path', camp_images.image_path
        )
      ) AS images FROM camps LEFT JOIN camp_images ON camp_images.camp_id = camps.Id AND camp_images.delete_status = 0 LEFT JOIN locations ON locations.id = CAST(camps.location AS INTEGER) where camps.delete_status = 0 GROUP BY camps.id, locations.name`;

    // let query = 'SELECT * FROM locations';
    let result = await poolClient.query(query);
    let camps = result.rows;

    return res.status(200).json({
      data: camps,
    });
  } catch (error) {
    logger.error("Error during fetching", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const campRegistration = async (req, res) => {
  try {
    const {
      camp_name,
      camp_description,
      camp_address,
      location,
      amenities,
      max_group_size,
      price_per_adult,
      price_per_child,
      capacity_per_tent,
      duration_days,
      duration_nights,
      food_price,
      guide_name,
      guide_email,
      guide_contact,
    } = req.body;

    const validationScema = zod.object({
      camp_name: zod.string().min(1, "Camp name is required"),
      camp_description: zod.string().min(1, "Camp description is required"),
      camp_address: zod.string().min(1, "Camp address is required"),
      location: zod.string().min(1, "location is required"),
      amenities: zod
        .array(zod.number().or(zod.string()))
        .min(1, "Amenities is required"),
      max_group_size: zod.string().min(1, "Max group size is required"),
      capacity_per_tent: zod.string().min(1, "Capacity per tent is required"),
      food_price: zod.string().min(1, "Food price is required"),
      price_per_adult: zod.string().min(1, "Adult price is required"),
      price_per_child: zod.string().min(1, "Child price is required"),
      duration_days: zod.string().min(1, "Duration days is required"),
      duration_nights: zod.string().min(1, "Duration nights is required"),
      guide_name: zod.string().min(1, "Owner name is required"),
      guide_contact: zod
        .string()
        .regex(/^\+?[1-9]\d{1,10}$/, {
          message: "Invalid phone number format",
        })
        .min(1, "Owner contact is required"),
      guide_email: zod
        .string()
        .email("Invalid email format")
        .regex(/[A-Za-z0-9\._%+\-]+@[A-Za-z0-9\.\-]+\.[A-Za-z]{2,}/, {
          message: "Invalid email format",
        })
        .min(1, "Owner email is required"),
    });

    const validatedData = validationScema.safeParse(req.body);

    if (!validatedData.success) {
      return res
        .status(411)
        .json({ message: "Invalid Inputs", error: validatedData.error });
    }

    // Create user in database
    const result = await poolClient.query(
      "INSERT INTO camps(camp_name, camp_description,amenities, location, max_group_size, price_per_adult, duration_days, duration_nights, price_per_child, capacity_per_tent, camp_address,food_price, guide_name, guide_email, guide_contact) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *",
      [
        camp_name,
        camp_description,
        amenities,
        location,
        max_group_size,
        price_per_adult,
        duration_days,
        duration_nights,
        price_per_child,
        capacity_per_tent,
        camp_address,
        food_price,
        guide_name,
        guide_email,
        guide_contact
      ]
    );

    return res
      .status(200)
      .json({ message: "Camp added successfully", data: result.rows[0] });
  } catch (error) {
    console.error("Error creating camp:", error);
    // poolClient.release(); // Release connection on error as well
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const campUpdation = async (req, res) => {
  try {
    console.log(req.body);
    const {
      id,
      camp_name,
      camp_description,
      camp_address,
      location,
      amenities,
      max_group_size,
      price_per_adult,
      price_per_child,
      capacity_per_tent,
      duration_days,
      duration_nights,
      food_price,
      guide_name,
      guide_email,
      guide_contact,
    } = req.body;

    const validationScema = zod.object({
      camp_name: zod.string().min(1, "Camp name is required"),
      camp_description: zod.string().min(1, "Camp description is required"),
      camp_address: zod.string().min(1, "Camp address is required"),
      location: zod.string().min(1, "location is required"),
      amenities: zod
        .array(zod.number().or(zod.string()))
        .min(1, "Amenities is required"),
      max_group_size: zod.coerce.number().min(1, "Max group size is required"),
      capacity_per_tent: zod.coerce.number().min(1, "Capacity per tent is required"),
      food_price: zod.coerce.number().min(1, "Food price is required"),
      price_per_adult: zod.coerce.number().min(1, "Adult price is required"),
      price_per_child: zod.coerce.number().min(1, "Child price is required"),
      duration_days: zod.coerce.number().min(1, "Duration days is required"),
      duration_nights: zod.coerce.number().min(1, "Duration nights is required"),
      guide_name: zod.string().min(1, "Guide name is required"),
      guide_contact: zod
        .string()
        .regex(/^\+?[1-9]\d{1,10}$/, {
          message: "Invalid phone number format",
        })
        .min(1, "Guide contact is required"),
      guide_email: zod
        .string()
        .email("Invalid email format")
        .regex(/[A-Za-z0-9\._%+\-]+@[A-Za-z0-9\.\-]+\.[A-Za-z]{2,}/, {
          message: "Invalid email format",
        })
        .min(1, "Guide email is required"),
    });

    const validatedData = validationScema.safeParse(req.body);

    if (!validatedData.success) {
      return res
        .status(411)
        .json({ message: "Invalid Inputs", error: validatedData.error });
    }

    // Create user in database
    const result = await poolClient.query(
      "UPDATE camps SET camp_name=$1, camp_description=$2,amenities=$3, location=$4, max_group_size=$5, price_per_adult=$6, duration_days=$7, duration_nights=$8, price_per_child=$9, capacity_per_tent=$10, camp_address=$11,food_price=$12, guide_name=$13, guide_email=$14, guide_contact=$15 WHERE id=$16 RETURNING *",
      [
        camp_name,
        camp_description,
        amenities,
        location,
        max_group_size,
        price_per_adult,
        duration_days,
        duration_nights,
        price_per_child,
        capacity_per_tent,
        camp_address,
        food_price,
        guide_name,
        guide_email,
        guide_contact,
        id
      ]
    );

    return res
      .status(200)
      .json({ message: "Camps updated successfully", data: result.rows[0] });
  } catch (error) {
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const campDeletion = async (req, res) => {
  try {
    console.log(req.body);
    let delete_ids = req.body;

    // Create user in database
    const result = await poolClient.query(
      "UPDATE camps SET delete_status=1 where id = ANY($1) Returning *",
      [delete_ids]
    );

    // Release connection back to pool after query execution (important)
    // poolClient.release();

    return res
      .status(200)
      .json({ message: "Camps deleted successfully", data: result.rows });
  } catch (error) {
    console.error("Error deleting villa:", error);
    // poolClient.release(); // Release connection on error as well
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const campImageUpload = async (req, res) => {
  try {
    // Start a database transaction
    const { edit_id } = req.body;
    await poolClient.query("BEGIN");

    const uploadResults = [];
    const fileUrl = `${req.protocol}://${req.get("host")}/uploads/camps/`;
    const fileData = req.files.map((file) => ({
      camp_id: edit_id,
      filename: file.filename,
      original_filename: file.originalname,
      file_type: file.mimetype,
      file_path: file.path,
      file_url: fileUrl + file.filename,
    }));

    // Insert file metadata in a single transaction

    const values = fileData.map((file) => Object.values(file));
    const query = format(
      "INSERT INTO camp_images (camp_id,image_name, original_imagename, image_type, image_path, image_url) VALUES %L RETURNING *",
      values
    );
    const result = await poolClient.query(query);

    const resImages = await poolClient.query(
      "SELECT camp_images.id as image_id,camp_images.image_url,camp_images.image_path, camp_images.image_name  FROM camp_images where delete_status = 0 and camp_id=$1",
      [result.rows[0].camp_id]
    );

    const insertedFiles = resImages.rows;

    // Commit the transaction if all operations are successful
    await poolClient.query("COMMIT");

    res.json({
      message: "Files uploaded successfully",
      files: insertedFiles,
    });
  } catch (dbError) {
    console.error("Database error:", dbError);
    res.status(500).json({ error: "Failed to save file data to database." });
  }
};

const campImageDelete = async (req, res) => {
  try {
    // Start a database transaction
    console.log(req.body);
    const { image_id, image_url, image_path, image_name } = req.body;

    const resposne = deleteImage(image_path);
    console.log("Image Delete -", response);
    if (response.status) {
      const resUpdate = await poolClient.query(
        "UPDATE camp_images SET delete_status = 1 where id=$1 RETURNING *",
        [image_id]
      );

      // console.log(resUpdate);

      const resImages = await poolClient.query(
        "SELECT camp_images.id as image_id,camp_images.image_url,camp_images.image_path, camp_images.image_name  FROM camp_images where delete_status = 0 and camp_id=$1",
        [resUpdate.rows[0].camp_id]
      );
      res.json({
        message: "Files deleted successfully",
        files: resImages.rows,
      });
    } else {
      res.status(400).json({
        message: response.message,
        error: response?.err,
      });
    }
  } catch (dbError) {
    console.error("Database error:", dbError);
    res.status(500).json({ error: "Failed to delete." });
  }
};

module.exports = {
  getCamps,
  campRegistration,
  campUpdation,
  campDeletion,
  campImageUpload,
  campImageDelete,
  multerCampImageUpload,
};

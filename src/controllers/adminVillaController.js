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
    console.log("Full Path - ",fullPath);
    // Check if the file exists
    if (fs.existsSync(fullPath)) {
        fs.unlink(fullPath, (err) => {
            if (err) {
                console.error(`Error deleting file: ${fullPath}`, err);
              return {status:false, message:`Error deleting file: ${fullPath}`, err};
            } else {
              return {status:true, message:`File deleted successfully: ${fullPath}`};
            }
        });
    } else {
        console.error(`File not found: ${fullPath}`);
        return {status:false, message:`File not found: ${fullPath}`};
    }
}

// Configure Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {

    console.log("files data", file);
    // const uploadDir = path.join(__dirname, "../public/uploads");
    
    const subdirectory = "villas"; // Replace with your desired subdirectory name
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
})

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

const multerVillaImageUpload = upload.array("files",10);

const getVillas = async (req, res) => {
  try {
    let query =`SELECT villas.*,locations.name as location_text, 
    CASE
        WHEN food_price_type = 1 THEN 'Per Person'
        WHEN food_price_type = 2 THEN 'Per Room'
        WHEN food_price_type = 3 THEN 'Flat'
        ELSE 'NA'
    END AS food_price_type_text,
    amenities::text[]::integer[] AS amenities, JSON_AGG( 
        JSON_BUILD_OBJECT(
            'image_id', villa_images.id,
            'image_url', villa_images.image_url,
            'image_name', villa_images.image_name,
            'image_path', villa_images.image_path
        )
      ) AS images FROM villas LEFT JOIN villa_images ON villa_images.villa_id = villas.Id AND villa_images.delete_status = 0 LEFT JOIN locations ON locations.id = CAST(villas.location AS INTEGER) where villas.delete_status = 0 GROUP BY villas.id, locations.name`;

    // let query = 'SELECT * FROM locations';
    let result = await poolClient.query(query);
    let villas = result.rows;

    return res.status(200).json({
      data: villas,
    });
  } catch (error) {
    logger.error("Error during fetching", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const villaRegistration = async (req, res) => {
  try {
    const {
      villa_name,
      villa_description,
      villa_address,
      location,
      amenities,
      max_guests,
      base_price_per_room,
      number_of_rooms,
      capacity_per_room,
      number_of_bathroom,
      extra_guest_price,
      food_price_type,
      food_price,
      is_available,
      owner_name,
      owner_email,
      owner_contact,
    } = req.body;

    const validationScema = zod.object({
      villa_name: zod.string().min(1, "Villa name is required"),
      villa_description: zod.string().min(1, "Villa description is required"),
      villa_address: zod.string().min(1, "Villa address is required"),
      location: zod.string().min(1, "location is required"),
      amenities: zod
        .array(zod.number().or(zod.string()))
        .min(1, "Amenities is required"),
      max_guests: zod.string().min(1, "Max guest is required"),
      base_price_per_room: zod.string().min(1, "Price per room is required"),
      number_of_rooms: zod.string().min(1, "Number of room is required"),
      capacity_per_room: zod.string().min(1, "Capacity per room is required"),
      number_of_bathroom: zod.string().min(1, "Number of bathroom is required"),
      extra_guest_price: zod.string().min(1, "Extra guest price is required"),
      food_price_type: zod.string().min(1, "Foor price type is required"),
      food_price: zod.string().min(1, "Food price is required"),
      owner_name: zod.string().min(1, "Owner name is required"),
      owner_contact: zod
        .string()
        .regex(/^\+?[1-9]\d{1,10}$/, {
          message: "Invalid phone number format",
        })
        .min(1, "Owner contact is required"),
      owner_email: zod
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
      "INSERT INTO villas(villa_name, villa_description, amenities, location, max_guests, number_of_rooms, number_of_bathroom, owner_name, owner_email, owner_contact, base_price_per_room, capacity_per_room, extra_guest_price, food_price, food_price_type, is_available, villa_address) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING *",
      [
        villa_name,
        villa_description,
        amenities,
        location,
        max_guests,
        number_of_rooms,
        number_of_bathroom,
        owner_name,
        owner_email,
        owner_contact,
        base_price_per_room,
        capacity_per_room,
        extra_guest_price,
        food_price,
        food_price_type,
        is_available,
        villa_address
      ]
    );

    return res
      .status(200)
      .json({ message: "Villa added successfully", data: result.rows[0] });
  } catch (error) {
    console.error("Error creating villa:", error);
    // poolClient.release(); // Release connection on error as well
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const villaUpdation = async (req, res) => {
  try {
    console.log(req.body);

    const {
      villa_name,
      villa_description,
      villa_address,
      location,
      amenities,
      max_guests,
      base_price_per_room,
      number_of_rooms,
      capacity_per_room,
      number_of_bathroom,
      extra_guest_price,
      food_price_type,
      food_price,
      is_available,
      owner_name,
      owner_email,
      owner_contact,
      id,
    } = req.body;

    const validationScema = zod.object({
      villa_name: zod.string().min(1, "Villa name is required"),
      villa_description: zod.string().min(1, "Villa description is required"),
      villa_address: zod.string().min(1, "Villa address is required"),
      location: zod.coerce.number().min(1, "location is required"),
      amenities: zod.array(zod.coerce.number()).min(1, "Amenities is required"),
      max_guests: zod.coerce.number().min(1, "Max guest is required"),
      base_price_per_room: zod.coerce
        .number()
        .min(1, "Price per room is required"),
      number_of_rooms: zod.coerce.number().min(1, "Number of room is required"),
      capacity_per_room: zod.coerce
        .number()
        .min(1, "Capacity per room is required"),
      number_of_bathroom: zod.coerce
        .number()
        .min(1, "Number of bathroom is required"),
      extra_guest_price: zod.coerce
        .number()
        .min(1, "Extra guest price is required"),
      food_price_type: zod.coerce
        .number()
        .min(1, "Foor price type is required"),
      food_price: zod.coerce.number().min(1, "Food price is required"),
      owner_name: zod.string().min(1, "Owner name is required"),
      owner_contact: zod
        .string()
        .regex(/^\+?[1-9]\d{1,10}$/, {
          message: "Invalid phone number format",
        })
        .min(1, "Owner contact is required"),
      owner_email: zod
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
      "UPDATE villas SET villa_name=$1, villa_description=$2, amenities=$3, location=$4, max_guests=$5, number_of_rooms=$6, number_of_bathroom=$7, owner_name=$8, owner_email=$9, owner_contact=$10, base_price_per_room=$11, capacity_per_room=$12, extra_guest_price=$13, food_price=$14, food_price_type=$15, is_available = $16, villa_address=$17 where id=$18 Returning *",
      [
        villa_name,
        villa_description,
        amenities,
        location,
        max_guests,
        number_of_rooms,
        number_of_bathroom,
        owner_name,
        owner_email,
        owner_contact,
        base_price_per_room,
        capacity_per_room,
        extra_guest_price,
        food_price,
        food_price_type,
        is_available,
        villa_address,
        id,
      ]
    );

    return res.status(200).json({ message: "Villas updated successfully", data: result.rows[0] });
  } catch (error) {
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const villaDeletion = async (req, res) => {
  try {
    console.log(req.body);
    let delete_ids = req.body;

    // Create user in database
    const result = await poolClient.query(
      "UPDATE villas SET delete_status=1 where id = ANY($1) Returning *",
      [delete_ids]
    );

    // Release connection back to pool after query execution (important)
    // poolClient.release();

    return res
      .status(200)
      .json({ message: "Villas deleted successfully", data: result.rows });
  } catch (error) {
    console.error("Error deleting villa:", error);
    // poolClient.release(); // Release connection on error as well
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const villaImageUpload = async (req, res) => {
    try {
      // Start a database transaction
      const {edit_id} = req.body;
      await poolClient.query("BEGIN");

      const uploadResults = [];
      const fileUrl = `${req.protocol}://${req.get("host")}/uploads/villas/`;
      const fileData = req.files.map((file) => ({
        villa_id:edit_id,
        filename: file.filename,
        original_filename: file.originalname,
        file_type: file.mimetype,
        file_path: file.path,
        file_url: fileUrl+ file.filename,

      }));

      // for (const file of req.files) {
      //   const { filename, path: filePath, size } = file;
      //   const insertQuery = `
      //     INSERT INTO file_uploads (filename, filepath, size)
      //     VALUES ($1, $2, $3) RETURNING *;
      //   `;
      //   const result = await client.query(insertQuery, [
      //     filename,
      //     filePath,
      //     size,
      //   ]);
      //   uploadResults.push(result.rows[0]);
      // }

      // Insert file metadata in a single transaction

      const values = fileData.map((file) => Object.values(file));
      const query = format("INSERT INTO villa_images (villa_id,image_name, original_imagename, image_type, image_path, image_url) VALUES %L RETURNING *",values);
      const result = await poolClient.query(query);

      const  resImages = await poolClient.query("SELECT villa_images.id as image_id,villa_images.image_url,villa_images.image_path, villa_images.image_name  FROM villa_images where delete_status = 0 and villa_id=$1",[result.rows[0].villa_id])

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

const villaImageDelete = async (req, res) => {
  try {
    // Start a database transaction
    console.log(req.body);
    const {image_id, image_url, image_path,image_name} = req.body;

    const resposne =  deleteImage(image_path);
    console.log("Image Delete -", response);
    if(response.status)
    {
      const resUpdate =  await poolClient.query("UPDATE villa_images SET delete_status = 1 where id=$1 RETURNING *",[image_id]);

      // console.log(resUpdate);

      const  resImages = await poolClient.query("SELECT villa_images.id as image_id,villa_images.image_url,villa_images.image_path, villa_images.image_name  FROM villa_images where delete_status = 0 and villa_id=$1",[resUpdate.rows[0].villa_id])
      res.json({
        message: "Files deleted successfully",
        files: resImages.rows,
      });
    }
    else
    {
      res.status(400).json({
        message:response.message ,
        error: response?.err,
      });
    }
  } catch (dbError) {
    console.error("Database error:", dbError);
    res.status(500).json({ error: "Failed to delete." });
  }
};

module.exports = {
  getVillas,
  villaRegistration,
  villaUpdation,
  villaDeletion,
  villaImageUpload,
  villaImageDelete,
  multerVillaImageUpload
};

const logger = require("../utils/logger");
const { poolClient } = require("../config/database");
const { hashPassword } = require("../config/hash");
const { response } = require("express");
const zod = require("zod");
const emailSender = require("../utils/emailSender");
function generateRandomPassword() {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let password = "";
  for (let i = 0; i < 8; i++) {
    const randomIndex = Math.floor(Math.random() * chars.length);
    password += chars[randomIndex];
  }
  return password;
}

const getUsers = async (req, res) => {
  try {
    let query = `SELECT *, CASE
        WHEN CAST(role as INTEGER) = 1 THEN 'Super Admin'
        WHEN CAST(role as INTEGER) = 2 THEN 'Admin'
        WHEN CAST(role as INTEGER) = 3 THEN 'Relation Manager'
        WHEN CAST(role as INTEGER) = 4 THEN 'Owner / Guide'
        ELSE 'NA'
    END AS role_text, 
    CASE
        WHEN is_verified = 0 THEN 'Not Verified'
        WHEN is_verified = 1 THEN 'Verified'
        ELSE 'NA'
    END AS is_verified_text FROM admins where admins.delete_status = 0`;

    // let query = 'SELECT * FROM locations';
    let result = await poolClient.query(query);
    let data = result.rows;

    return res.status(200).json({
      data,
    });
  } catch (error) {
    logger.error("Error during fetching", error);
    return res.status(500).json({ message: "Internal server error", error });
  }
};

const userRegistration = async (req, res) => {
  try {
    const { firstname, lastname, email, contact, role } = req.body;

    const validationSchema = zod.object({
      firstname: zod.string().min(1, "Firstname is required"),
      lastname: zod.string().min(1, "Lastname is required"),
      email: zod
        .string()
        .email({ message: "Invalid email address" })
        .min(1, { message: "Email is required" }),
      contact: zod
        .string()
        .min(1, { message: "Phone no. is required" })
        .regex(/^\+?[1-9]\d{1,10}$/, {
          message: "Invalid phone number format",
        }),
      role: zod.string().min(1, { message: "Role is required" }),
    });

    const validatedData = validationSchema.safeParse(req.body);

    if (!validatedData.success) {
      return res
        .status(411)
        .json({ message: "Invalid Inputs", error: validatedData.error });
    }

    const check = await poolClient.query(
      "SELECT * FROM admins where (email = $1 OR contact=$2)",
      [email, contact]
    );
    if (check.rows.length > 0 && check.rows[0].delete_status == 0) {
      return res.status(409).json({ message: "Email/Contact already exists" });
    } else if (check.rows.length > 0 && check.rows[0].delete_status == 1) {
      return res
        .status(409)
        .json({ message: "Already register user, account is deactivated" });
    }

    let password = generateRandomPassword();
    // Hash the password (you should implement this function)
    const hashedPassword = await hashPassword(password);
    // Create user in database
    const result = await poolClient.query(
      "INSERT INTO admins(firstname, lastname, email, password, role, contact) VALUES ($1, $2, $3, $4, $5, $6) Returning *",
      [firstname, lastname, email, hashedPassword, role, contact]
    );

    try {
      const to = email;
      const subject = "Welcome to Nature Nest";
      const text =
        "Thank you for joining our platform! Log in now using your credentials.";
      const html = `<!DOCTYPE html>
        <html>
        <head>
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333333;
              margin: 0;
              padding: 0;
            }
            .container {
              width: 100%;
              max-width: 600px;
              margin: 20px auto;
              border: 1px solid #dddddd;
              border-radius: 8px;
              overflow: hidden;
            }
            .header {
              background-color: #4CAF50;
              color: white;
              padding: 20px;
              text-align: center;
              font-size: 24px;
            }
            .content {
              padding: 20px;
            }
            .footer {
              background-color: #f9f9f9;
              text-align: center;
              padding: 10px;
              font-size: 12px;
              color: #666666;
            }
            .button {
              display: inline-block;
              padding: 10px 20px;
              background-color: #4CAF50;
              color: white;
              text-decoration: none;
              border-radius: 5px;
              margin-top: 20px;
            }
            .button:hover {
              background-color: #45a049;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              Welcome to [Your Platform Name]! 🎉
            </div>
            <div class="content">
              <p>Dear <strong>[User's First Name]</strong>,</p>
              <p>Thank you for joining <strong>[Your Platform Name]</strong>! We’re thrilled to have you as part of our community. Your journey with us begins here, and we’re committed to making your experience exceptional.</p>
              <p>Here are your login credentials:</p>
              <ul>
                <li><strong>Username:</strong> ${email}</li>
                <li><strong>Password:</strong> ${password}</li>
              </ul>
              <p>You can log in to your account at <a href="[Your Website URL]" target="_blank">[Your Website URL]</a>.</p>
              <p><strong>Security Tip:</strong> For your security, we recommend changing your password after your first login. Simply navigate to the "Account Settings" section of your profile.</p>
              <a href="" class="button">Log In Now</a>
              <p>If you have any questions or need assistance, don’t hesitate to contact us at <a href="mailto:[Support Email]">[Support Email]</a> or visit our Help Center at <a href="[Help Center URL]" target="_blank">[Help Center URL]</a>.</p>
              <p>Welcome aboard, and we look forward to helping you achieve <em>[specific value or goal your platform provides]</em>!</p>
              <p>Best regards,</p>
              <p><strong>[Your Name or Team Name]</strong><br>[Your Position, if applicable]<br>[Your Company Name]</p>
            </div>
            <div class="footer">
              <p>&copy; [Year] [Your Company Name]. All rights reserved.</p>
              <p>Need help? Contact us at <a href="mailto:[Support Email]">[Support Email]</a>.</p>
            </div>
          </div>
        </body>
        </html>
        `;

      const result = await emailSender.sendEmail(to, subject, text, html);
      console.log("Email sent successfully:", result);
    } catch (error) {
      console.error("Failed to send email:", error.message);
    }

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

const userUpdation = async (req, res) => {
  try {
    console.log(req.body);

    const { firstname, lastname, email, contact, role, id } = req.body;

    const validationSchema = zod.object({
      firstname: zod.string().min(1, "Firstname is required"),
      lastname: zod.string().min(1, "Lastname is required"),
      email: zod
        .string()
        .email({ message: "Invalid email address" })
        .min(1, { message: "Email is required" }),
      contact: zod
        .string()
        .min(1, { message: "Phone no. is required" })
        .regex(/^\+?[1-9]\d{1,10}$/, {
          message: "Invalid phone number format",
        }),
      role: zod.string().min(1, { message: "Role is required" }),
    });

    const validatedData = validationSchema.safeParse(req.body);

    if (!validatedData.success) {
      return res
        .status(411)
        .json({ message: "Invalid Inputs", error: validatedData.error });
    }

    const check = await poolClient.query(
      "SELECT * FROM admins where id<>$1 and email=$2 OR contact=$3",
      [id, email, contact]
    );

    if (check.rows.length > 0) {
      return res.status(409).json({ message: "Email/Contact already exists" });
    }

    // Create user in database
    const result = await poolClient.query(
      "UPDATE admins SET firstname=$1, lastname=$2, email=$3, contact=$4, role=$5 where id=$6 Returning *",
      [firstname, lastname, email, contact, role, id]
    );

    // Release connection back to pool after query execution (important)
    // poolClient.release();

    return res
      .status(200)
      .json({ message: "User data updated successfully", data: result.rows[0] });
  } catch (error) {
    console.error("Error creating location:", error);
    // poolClient.release(); // Release connection on error as well
    return res
      .status(500)
      .json({ error: "Internal server error", message: error });
  }
};

const userDeletion = async (req, res) => {
  try {
    console.log(req.body);
    let delete_ids = req.body;

    // Create user in database
    const result = await poolClient.query(
      "UPDATE admins SET delete_status=1 where id = ANY($1) Returning *",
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

module.exports = { getUsers, userRegistration, userUpdation, userDeletion };

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

// Middleware to verify JWT
function verifyToken(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1]; // Extract token from header

    if (!token) {
        return res.status(401).json({ success: false, message: 'Token is required.' });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) {
            if (err.name === 'TokenExpiredError') {
                return res.status(401).json({
                    success: false,
                    message: 'Token has expired. Please log in again.',
                    expiredAt: err.expiredAt, // Include expiration time
                });
            }

            return res.status(401).json({ success: false, message: 'Invalid token.' });
        }

        console.log("Token Verification", decoded);

        req.user = decoded?.user; // Add decoded payload to the request object
        next(); // Proceed to the next middleware
    });
}


module.exports = {verifyToken};
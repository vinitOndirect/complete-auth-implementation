const jwt = require("jsonwebtoken");
const User = require("../models/user.models");

const authenticate = async (req, res, next) => {
  try {
    const token = req.cookies["accesstoken"];
    if (!token) {
      return res.status(401).json("No access token. Please log in.");
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(decoded.id, { raw: true });
    if (!user) {
      return res.status(401).json("User not found.");
    }

    delete user.password;
    req.user = user;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json("Access token expired.");
    }
    return res.status(401).json("Invalid token.");
  }
};

module.exports = {
  authenticate,
};

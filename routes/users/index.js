const User = require("../../models/user.models");
const Session = require("../../models/sessions.model"); // <-- your sessions table
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const express = require("express");
const redisClient = require("../../redisClient");
const {
  newLoginChecker,
  inputCountry,
} = require("../../utils/newLoginChecker");

const router = express.Router();

/**
 * REGISTER
 */
router.post("/register", async (req, res, next) => {
  try {
    const { name, email } = req.body;

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(409).json({ message: "User already exists" });
    }

    const defaultPassword = "forsenisliterallybatman";
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(defaultPassword, salt);

    await User.create({ name, email, password: hashedPassword });

    return res.status(201).json({ message: "Registration successful" });
  } catch (error) {
    next(error);
  }
});

/**
 * LOGIN
 */
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const device = req.headers["user-agent"];

    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(401).json({ message: "Invalid credentials" });

    // if isMatch - WE CHECK SUSPISCIOUS LOGIN

    const geolocation = await inputCountry(req, res, next);

    console.log("prelogging device", device);

    await newLoginChecker(user.id, geolocation, device);

    // Access token
    const accessToken = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    // Refresh token with jti
    const jti = uuidv4();
    const refreshToken = jwt.sign(
      { id: user.id, email: user.email, jti },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: "7d" }
    );

    // Store refresh token metadata in Redis
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    await redisClient.set(
      `refresh_token:${jti}`,
      JSON.stringify({
        userId: user.id,
        expiresAt: new Date(expiresAt).toISOString(),
        revoked: false,
      }),
      "EX",
      7 * 24 * 60 * 60 // 7 days in seconds
    );

    // Store session metadata in SQL
    await Session.create({
      jti,
      userId: user.id,
      device: device || "unknown",
      ip: req.ip,
      geo: geolocation || "unknown", // integrate geo lookup if needed
      issuedAt: new Date(),
      expiresAt: new Date(expiresAt),
      lastUsed: new Date(),
      revoked: false,
    });

    // Remove password before sending
    const userData = user.toJSON();
    delete userData.password;

    // Set cookies
    res.cookie("accesstoken", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 15 * 60 * 1000,
      sameSite: "lax",
    });

    res.cookie("refreshtoken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });

    return res
      .status(200)
      .json({ message: "Login successful", user: userData });
  } catch (error) {
    console.log("error at backend-------->", error);
  }
});

/**
 * REFRESH
 */
router.post("/refresh", async (req, res, next) => {
  try {
    const refreshtoken = req.cookies["refreshtoken"];
    if (!refreshtoken)
      return res.status(401).json({ message: "No refresh token" });

    let decoded;
    try {
      decoded = jwt.verify(refreshtoken, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      return res
        .status(403)
        .json({ message: "Invalid or expired refresh token" });
    }

    // Check Redis
    const sessionData = await redisClient.get(`refresh_token:${decoded.jti}`);
    if (!sessionData)
      return res
        .status(403)
        .json({ message: "Refresh token revoked or expired" });

    const parsed = JSON.parse(sessionData);
    if (parsed.revoked)
      return res
        .status(403)
        .json({ message: "Refresh token revoked, please re-login" });

    // Check SQL session
    const dbSession = await Session.findOne({
      where: { jti: decoded.jti, revoked: false },
    });
    if (!dbSession)
      return res.status(403).json({ message: "Session revoked or not found" });

    // Update lastUsed
    await dbSession.update({ lastUsed: new Date() });

    // Verify user
    const user = await User.findByPk(decoded.id, { raw: true });
    if (!user) return res.status(401).json({ message: "User not found" });

    // Issue new access token
    const newAccessToken = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    res.cookie("accesstoken", newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 15 * 60 * 1000,
      sameSite: "lax",
    });

    return res.status(200).json({ message: "Access token refreshed" });
  } catch (error) {
    next(error);
  }
});

/**
 * LOGOUT
 */
router.post("/logout", async (req, res, next) => {
  try {
    const refreshtoken = req.cookies["refreshtoken"];
    if (refreshtoken) {
      try {
        const decoded = jwt.verify(
          refreshtoken,
          process.env.JWT_REFRESH_SECRET
        );

        // Mark revoked in Redis
        await redisClient.set(
          `refresh_token:${decoded.jti}`,
          JSON.stringify({ revoked: true }),
          { EX: 60 }
        );

        // Mark revoked in SQL
        await Session.update(
          { revoked: true },
          { where: { jti: decoded.jti } }
        );
      } catch (err) {
        // ignore invalid token
      }
    }

    // Clear cookies
    res.clearCookie("accesstoken");
    res.clearCookie("refreshtoken");

    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

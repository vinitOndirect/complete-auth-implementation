const express = require("express");
const todoRoutes = require("./routes/todos/index");
const userRoutes = require("./routes/users/index");
const router = express.Router();

router.use("/todo", todoRoutes);
router.use("/user", userRoutes);

module.exports = router;

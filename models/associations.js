const Session = require("./sessions.model");
const User = require("./user.models");

User.hasMany(Session, { onDelete: "CASCADE" });
Session.belongsTo(User);

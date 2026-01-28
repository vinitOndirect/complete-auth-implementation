const sequelize = require("../database");
const { DataTypes } = require("sequelize");

const Session = sequelize.define(
  "session",
  {
    jti: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    device: {
      type: DataTypes.STRING,
    },

    ip: {
      type: DataTypes.STRING,
    },

    geo: {
      type: DataTypes.STRING,
    },

    issuedAt: { type: DataTypes.DATE },
    expiresAt: { type: DataTypes.DATE },
    lastUsed: { type: DataTypes.DATE },

    revoked: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  {
    tableName: "sessions",
    timestamps: false,
    underscored: true,
    indexes: [{ fields: ["user_id"] }], // 👈 index on the foreign key },
  }
);

module.exports = Session;

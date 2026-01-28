// SUSPICIOUS LOGIN DETECTION

// If mismatch (new device + new country) → trigger MFA/email.

const { IPinfoLiteWrapper } = require("node-ipinfo");
const Session = require("../models/sessions.model");
const { Op } = require("sequelize");
const ipinfoWrapper = new IPinfoLiteWrapper(process.env.IPINFO);

module.exports.newLoginChecker = async (userid, geo, incdevice) => {
  try {
    // Find sessions that match the user AND (the device OR the geo)
    const sessions = await Session.findAll({
      where: {
        user_id: userid,
        [Op.or]: [{ device: incdevice }, { geo: geo }],
      },
    });

    // We need to check if we found BOTH types of matches
    const knownDevice = sessions.some((s) => s.device === incdevice);
    const knownGeo = sessions.some((s) => s.geo === geo);

    if (!knownDevice || !knownGeo) {
      console.log("🚨 Suspicious login detected!");
      if (!knownDevice) console.log("Reason: New Device -", incdevice);
      if (!knownGeo) console.log("Reason: New Location -", geo);
    }
  } catch (error) {
    console.error("Error in newLoginChecker:", error);
  }
};

module.exports.inputCountry = async (req) => {
  try {
    // getting ip from the req.ip when server goes to production (so that we get public ip instead of private)
    // const ip = req.ip

    const ipinfo = await ipinfoWrapper.lookupIp("114.143.216.246");

    return ipinfo.country;
  } catch (error) {
    console.log(error);
  }
};

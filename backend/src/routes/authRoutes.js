const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { validate } = require('../middlewares/validate');
const { loginBody, setupBody } = require('../schemas/auth');

router.post('/login', validate({ body: loginBody }), authController.login);
// Seed inicial: sólo en dev o si ALLOW_SETUP=true
router.post('/setup', validate({ body: setupBody }), authController.setupInitialAdmin);

module.exports = router;

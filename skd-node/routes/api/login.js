const express = require('express');
const jwt = require('jsonwebtoken');
const AuthUserModel = require('../../nosql/auth-user');
const CertBuilder = require('../../util/cert-builder');

const router = express.Router();

router.post('/', async (req, res) => {
  const { login, password } = req.body;

  try {
    // Используем вашу функцию findAndAuth для проверки учетных данных пользователя
    const user = await AuthUserModel.findAndAuth(login, password);

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid login or password' });
    }

    // Создаем JWT с информацией о пользователе и временем истечения
    const tokenPayload = { login: user.login, staff: user.data_.staff, role: user.role };
    // Преобразуем минуты в секунды для expiresIn
    const tokenExpiration = user.exp * 60;
    const token = jwt.sign(tokenPayload, CertBuilder.secret, { expiresIn: tokenExpiration });

    // Возвращаем токен в ответе
    res.status(200).json({ user: user.json(), token });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
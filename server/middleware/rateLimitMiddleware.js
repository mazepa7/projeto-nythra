const { rateLimit } = require('express-rate-limit');

module.exports = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { sucesso: false, mensagem: 'Muitas tentativas. Aguarde 15 minutos.' },
});

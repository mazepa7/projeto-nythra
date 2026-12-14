const jwt = require('jsonwebtoken');

const validUserId = id =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
    /^[1-9][0-9]{0,18}$/.test(id);

module.exports = function createAuthMiddleware(db) {
    return async function authenticateToken(req, res, next) {
        const authorization = req.headers.authorization;
        if (!authorization) {
            return res.status(401).json({ sucesso: false, mensagem: 'Token não fornecido.' });
        }

        const [scheme, token, ...extra] = authorization.split(' ');
        if (scheme !== 'Bearer' || !token || extra.length) {
            return res.status(401).json({ sucesso: false, mensagem: 'Formato de token inválido.' });
        }

        let user;
        try {
            user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
        } catch {
            return res.status(401).json({ sucesso: false, mensagem: 'Token inválido ou expirado.' });
        }

        if (!user || !validUserId(String(user.userId ?? ''))) {
            return res.status(401).json({ sucesso: false, mensagem: 'Token inválido ou expirado.' });
        }

        try {
            const result = await db.query(
                'SELECT email_verified_at FROM users WHERE id = $1',
                [user.userId]
            );
            if (!result.rows[0]?.email_verified_at) {
                return res.status(403).json({ sucesso: false, mensagem: 'Confirme seu e-mail antes de continuar.' });
            }
            req.usuario = user;
            return next();
        } catch (error) {
            return next(error);
        }
    };
};

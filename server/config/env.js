require('dotenv').config();

const REQUIRED_DATABASE_VARS = ['DB_USER', 'DB_HOST', 'DB_NAME', 'DB_PASSWORD', 'DB_PORT'];

function validateEnv(env = process.env) {
    const missing = ['JWT_SECRET', ...REQUIRED_DATABASE_VARS]
        .filter(name => typeof env[name] !== 'string' || env[name].trim() === '');

    if (missing.length) {
        throw new Error(`Configure as variáveis obrigatórias antes de iniciar: ${missing.join(', ')}.`);
    }

    if (env.JWT_SECRET.length < 32 || /coloque_sua|change.?me|example/i.test(env.JWT_SECRET)) {
        throw new Error('JWT_SECRET deve ser um segredo próprio com pelo menos 32 caracteres.');
    }

    const port = Number(env.PORT || 3000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('PORT deve ser um número entre 1 e 65535.');
    }

    const databasePort = Number(env.DB_PORT);
    if (!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535) {
        throw new Error('DB_PORT deve ser um número entre 1 e 65535.');
    }

    const nodeEnv = env.NODE_ENV || 'development';
    if (!['development', 'test', 'production'].includes(nodeEnv)) {
        throw new Error('NODE_ENV deve ser development, test ou production.');
    }

    if (nodeEnv === 'production' && !env.FRONTEND_URL?.trim()) {
        throw new Error('Configure FRONTEND_URL em produção para restringir o CORS.');
    }

    return { port, nodeEnv };
}

function getAllowedOrigins(env = process.env) {
    const configured = (env.FRONTEND_URL || '')
        .split(',')
        .map(value => value.trim())
        .filter(Boolean)
        .map(value => {
            try { return new URL(value).origin; }
            catch { throw new Error('FRONTEND_URL deve conter URLs válidas separadas por vírgula.'); }
        });

    if ((env.NODE_ENV || 'development') !== 'production') {
        configured.push('http://localhost:5500', 'http://127.0.0.1:5500');
    }

    return [...new Set(configured)];
}

module.exports = { validateEnv, getAllowedOrigins };

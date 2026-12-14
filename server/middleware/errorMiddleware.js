module.exports = function errorMiddleware(error, req, res, next) {
    console.error('Falha na requisição:', error.message);

    const status = error.status === 413 ? 413 : (error.status === 400 ? 400 : (error.status === 403 ? 403 : 500));
    const mensagem = status === 413
        ? 'A solicitação excede o limite permitido.'
        : status === 400
            ? 'O corpo da solicitação contém JSON inválido.'
            : status === 403
                ? 'A origem desta solicitação não está autorizada.'
                : 'Não foi possível concluir a solicitação.';
    res.status(status).json({ sucesso: false, mensagem });
};

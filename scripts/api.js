const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
const defaultApiUrl = localHost && window.location.port !== "3000"
    ? "http://localhost:3000"
    : window.location.origin;
const API_URL = String(window.NYTHRA_API_URL || defaultApiUrl).replace(/\/+$/, "");

// TOKEN
function salvarToken(token) {
    localStorage.setItem("nythra_token", token);
}
function pegarToken() {
    return localStorage.getItem("nythra_token");
}
function removerToken() {
    localStorage.removeItem("nythra_token");
}

// Requisições da API. Os erros mantêm o status para a interface tratar 429.
async function apiRequest(path, options = {}) {
    const token = pegarToken();
    let response;
    try {
        const headers = { ...(options.headers || {}) };
        const hasHeader = name => Object.keys(headers).some(key => key.toLowerCase() === name.toLowerCase());
        if (options.body !== undefined && !hasHeader("Content-Type")) headers["Content-Type"] = "application/json";
        if (token && !hasHeader("Authorization")) headers.Authorization = `Bearer ${token}`;
        response = await fetch(`${API_URL}/api${path}`, { ...options, headers });
    } catch (cause) {
        const error = new Error("Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.");
        error.status = 0;
        error.code = "NETWORK_ERROR";
        error.cause = cause;
        throw error;
    }

    let data;
    try {
        if (response.status === 204 || response.headers?.get?.("Content-Length") === "0") {
            data = null;
        } else if (typeof response.text === "function") {
            const body = await response.text();
            data = body.trim() ? JSON.parse(body) : null;
        } else {
            data = await response.json();
        }
    } catch (cause) {
        const error = new Error("O servidor retornou uma resposta inválida. Tente novamente.");
        error.status = response.status;
        error.code = "INVALID_RESPONSE";
        error.cause = cause;
        throw error;
    }
    if (!response.ok) {
        const error = new Error(data?.mensagem || (response.status >= 500
            ? "O servidor encontrou um problema. Tente novamente em instantes."
            : "Não foi possível concluir a solicitação."));
        error.status = response.status;
        const retryAfter = Number(response.headers?.get?.("Retry-After"));
        error.retryAfter = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null;
        if (response.status === 401 && token) {
            removerToken();
            window.dispatchEvent(new CustomEvent("nythra:session-expired"));
        }
        throw error;
    }
    return data ?? {};
}

// CADASTRO E CONFIRMAÇÃO
async function cadastrarUsuario(username, email, password) {
    return apiRequest("/users", {
        method: "POST",
        body: JSON.stringify({ username, email, password })
    });
}
async function confirmarEmail(email, code) {
    return apiRequest("/email/verify", {
        method: "POST",
        body: JSON.stringify({ email, code })
    });
}
async function reenviarCodigo(email, password) {
    return apiRequest("/email/resend", {
        method: "POST",
        body: JSON.stringify({ email, password })
    });
}

// LOGIN
async function fazerLogin(email, password) {
    const data = await apiRequest("/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
    });
    salvarToken(data.token);
    return data;
}
async function pegarUsuarioLogado() {
    if (!pegarToken()) return null;
    try {
        return await apiRequest("/me");
    } catch (error) {
        // Uma indisponibilidade de rede não encerra uma sessão válida.
        if (error.status === 401 || error.status === 403) {
            removerToken();
            return null;
        }
        throw error;
    }
}

// FICHAS — mesmas funções e parâmetros já utilizados no projeto.
async function listarFichas() {
    return apiRequest("/sheets");
}
async function buscarFicha(id) {
    return apiRequest(`/sheets/${encodeURIComponent(id)}`);
}
async function criarFicha(system, name, sheetData = {}) {
    return apiRequest("/sheets", {
        method: "POST",
        body: JSON.stringify({ system, name, sheetData })
    });
}
async function salvarFicha(id, name, sheetData) {
    return apiRequest(`/sheets/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify({ name, sheetData })
    });
}
async function excluirFicha(id) {
    return apiRequest(`/sheets/${encodeURIComponent(id)}`, { method: "DELETE" });
}
function logout() {
    removerToken();
}

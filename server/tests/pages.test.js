const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../..');
const id = '11111111-1111-4111-8111-111111111111';
function page(name, data) {
    const dom = new JSDOM(fs.readFileSync(path.join(root, `pages/${name}.html`), 'utf8'), {
        url: `http://localhost/pages/${name}.html?id=${id}`, runScripts: 'outside-only', pretendToBeVisual: true
    });
    const calls = [];
    dom.window.localStorage.setItem('nythra_token', 'test');
    dom.window.fetch = async (url, options) => {
        calls.push({ url, options });
        return { ok: true, json: async () => url.endsWith('/api/me') ? { usuario: { id } } : data };
    };
    dom.window.eval(fs.readFileSync(path.join(root, 'scripts/api.js'), 'utf8'));
    return { dom, calls };
}
test('campaign list shows account ID and linked campaigns', async () => {
    const { dom } = page('campaigns', { campanhas: [{ id, name: 'Aventura', createdAt: new Date().toISOString(), role: 'player' }] });
    dom.window.eval(fs.readFileSync(path.join(root, 'scripts/pages/campaigns.js'), 'utf8'));
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.match(dom.window.document.querySelector('#account-id').textContent, new RegExp(id));
    assert.equal(dom.window.document.querySelectorAll('.campaign-card').length, 1);
    dom.window.close();
});
test('dashboard loads from API and session changes are persisted', async () => {
    const { dom, calls } = page('campaign-dashboard', { campanha: { id, name: 'Aventura', players: [{ id, playerName: 'Jogador', characterName: 'Jogador' }] } });
    dom.window.eval(fs.readFileSync(path.join(root, 'scripts/pages/campaign-dashboard.js'), 'utf8'));
    await new Promise(resolve => setTimeout(resolve, 30));
    const doc = dom.window.document;
    assert.equal(doc.querySelector('main').hidden, false);
    assert.equal(doc.querySelector('#campaign-name').textContent, 'Aventura');
    assert.equal(doc.querySelectorAll('.player-card').length, 1);
    assert.equal(calls.filter(call => call.options?.method === 'PUT').length, 0);
    doc.querySelector('#session-title-input').value = 'Primeira sessão';
    doc.querySelector('#session-number-input').value = '1';
    doc.querySelector('#session-form').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    await new Promise(resolve => setTimeout(resolve, 30));
    const saved = calls.find(call => call.options?.method === 'PUT');
    assert.equal(JSON.parse(saved.options.body).currentSession.title, 'Primeira sessão');
    assert.equal(doc.querySelector('#campaign-save-status').textContent, 'Salvo');
    dom.window.close();
});

test('browser API handles empty, malformed, offline and expired-session responses', async () => {
    const dom = new JSDOM('', {
        url: 'http://localhost/pages/login.html',
        runScripts: 'outside-only',
    });
    const win = dom.window;
    const response = (status, body, ok = status < 400) => ({
        status,
        ok,
        headers: { get: () => null },
        text: async () => body,
    });

    win.fetch = async () => response(204, '');
    win.eval(fs.readFileSync(path.join(root, 'scripts/api.js'), 'utf8'));
    assert.deepEqual(Object.keys(await win.apiRequest('/empty')), []);

    win.fetch = async () => response(200, '<html>not json</html>');
    await assert.rejects(win.apiRequest('/malformed'), error => error.code === 'INVALID_RESPONSE');

    win.fetch = async () => { throw new Error('offline'); };
    await assert.rejects(win.apiRequest('/offline'), error => error.code === 'NETWORK_ERROR');

    win.localStorage.setItem('nythra_token', 'expired');
    let sessionExpired = false;
    win.addEventListener('nythra:session-expired', () => { sessionExpired = true; });
    win.fetch = async () => response(401, '{"mensagem":"Sessão expirada."}', false);
    await assert.rejects(win.apiRequest('/me'), error => error.status === 401);
    assert.equal(win.localStorage.getItem('nythra_token'), null);
    assert.equal(sessionExpired, true);
    dom.window.close();
});

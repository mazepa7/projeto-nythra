// ==============================
// CONFIGURAÇÃO
// ==============================

const classRules = window.NythraOrdemParanormalRules;


const fields =
    document.querySelectorAll(
        "input, select, textarea"
    );


const get = (id) =>
    document.querySelector(`#${id}`);


// ==============================
// ID DA FICHA
// ==============================

const params =
    new URLSearchParams(
        window.location.search
    );


const sheetId =
    params.get("id") ||
    localStorage.getItem(
        "nythra_active_sheet_id"
    );


// ==============================
// CONTROLE DE SALVAMENTO
// ==============================

let saveTimer = null;

let saving = false;

let pendingSave = false;

let sheetLoaded = false;
let editRevision = 0;

const draftStorageKey = sheetId ? `nythra_sheet_draft_${sheetId}` : null;


// ==============================
// INICIALIZAÇÃO
// ==============================

document.addEventListener(
    "DOMContentLoaded",
    inicializarFicha
);

const DEV_MODE = false;

async function inicializarFicha() {

    if (DEV_MODE) {
    preencherFicha({
        name: "Agente de teste",
        system: "ordem_paranormal",
        sheet_data: {}
    });

    updateCalculatedFields();

    updateDefenseTotal();

    sheetLoaded = false;

    alterarStatus("Modo de desenvolvimento");

    bloquearCampos(false);

    return;
}

    if (!sheetId) {

        window.location.href =
            "sheets.html";

        return;

    }


    alterarStatus(
        "Carregando ficha..."
    );


    bloquearCampos(true);


    try {

        // Confirma que existe usuário logado
        const usuario =
            await pegarUsuarioLogado();


        if (
            !usuario ||
            !usuario.usuario
        ) {

            window.location.href =
                "login.html";

            return;

        }


        // Busca ficha no PostgreSQL
        const resposta =
            await buscarFicha(
                sheetId
            );


        if (
            !resposta ||
            !resposta.ficha
        ) {

            throw new Error(
                "Ficha não encontrada."
            );

        }


        const ficha =
            resposta.ficha;


        // Confirma o sistema
        if (
            ficha.system !==
            "ordem_paranormal"
        ) {

            throw new Error(
                "Essa ficha não pertence ao sistema Ordem Paranormal."
            );

        }


        let fichaParaExibir = ficha;
        const draft = leerRascunhoLocal();
        if (draft && draft.savedAt > Date.parse(ficha.updated_at || 0)) {
            fichaParaExibir = { ...ficha, name: draft.name, sheet_data: draft.sheetData };
        }

        preencherFicha(fichaParaExibir);
        updateCalculatedFields();


        sheetLoaded = true;


        if (fichaParaExibir !== ficha) {
            editRevision += 1;
            alterarStatus("Rascunho local recuperado — aguardando sincronização");
            agendarSalvamento(100);
        } else {
            alterarStatus("Alterações salvas");
        }


    } catch (erro) {

        console.error(
            "Erro ao carregar ficha:",
            erro
        );


        alterarStatus(
            erro.message ||
            "Erro ao carregar ficha."
        );


    } finally {

    bloquearCampos(false);
    atualizarModoDaFicha();



    }

}


// ==============================
// PREENCHER HTML COM O BANCO
// ==============================

function preencherFicha(ficha) {

    const data =
        ficha.sheet_data || {};


    // Nome
    get("agent-name").value =
        ficha.name ||
        "Novo agente";


    // Dados básicos
    get("player-name").value =
        data.jogador || "";


    get("origin").value =
        data.origem || "";


    // Classe
    if (
        data.classe &&
        classRules[data.classe]
    ) {

        get("character-class").value =
            data.classe;

    }


    // NEX
    if (
        data.nex !== undefined &&
        data.nex !== null
    ) {

        get("nex").value =
            String(data.nex);

    }


    // ==============================
    // ATRIBUTOS
    // ==============================

    const atributos =
        data.atributos || {};


    get("agi").value =
        atributos.agilidade ?? 1;


    get("for").value =
        atributos.forca ?? 1;


    get("int").value =
        atributos.intelecto ?? 1;


    get("pre").value =
        atributos.presenca ?? 1;


    get("vig").value =
        atributos.vigor ?? 1;


    // ==============================
// DEFESA
// ==============================

get("armor").value =
    data.armadura ?? 0;

get("other-defense").value =
    data.outrosDefesa ?? 0;

get("protection").value =
    data.protecao || "";

get("resistances").value =
    data.resistencias || "";

get("proficiencies").value =
    data.proficiencias || "";

// ==============================
// DEFESA
// ==============================

get("armor").value =
    data.armadura ?? 0;

get("other-defense").value =
    data.outrosDefesa ?? 0;

get("protection").value =
    data.protecao || "";

get("resistances").value =
    data.resistencias || "";

get("proficiencies").value =
    data.proficiencias || "";


    // ==============================
    // DETALHES
    // ==============================

    get("trail").value =
        data.trilha || "";


    get("appearance").value =
    data.aparencia || "";

get("personality").value =
    data.personalidade || "";

get("objective").value =
    data.objetivo || "";

get("history").value =
    data.historico || "";

get("notes").value =
    data.anotacoes || data.descricao || "";

    // ==============================
    // RECURSOS
    // ==============================

    get("current-pv").value =
        data.pv?.atual ?? 0;


    get("current-pe").value =
        data.pe?.atual ?? 0;


    get("current-san").value =
        data.sanidade?.atual ?? 0;


    // ==============================
    // PERÍCIAS
    // ==============================

    const pericias =
        data.pericias || {};


    document
        .querySelectorAll(
            "[data-skill]"
        )
        .forEach((field) => {

            const skill =
                field.dataset.skill;


            field.value =
                pericias[skill] ?? 0;

        });

        renderizarHabilidades(
    data.habilidades || []
);

renderizarRituais(
    data.rituais || []
);

renderizarArmas(
    data.armas || []
);

renderizarGolpes(
    data.golpes || []
);

}
       
function selecionarItemDaFicha(item) {

    document
        .querySelectorAll(".is-selected")
        .forEach((elemento) => {

            elemento.classList.remove(
                "is-selected"
            );

        });

    item.classList.add("is-selected");

}
// ==============================
// HABILIDADES
// ==============================

function criarCardDeHabilidade(
    habilidade = {}
) {

    const card =
        document.createElement("article");

    card.className = "ability-card";

    const header =
        document.createElement("div");

    header.className =
        "ability-card-header";


    const nome =
        document.createElement("input");

    nome.className = "ability-name";
    nome.type = "text";
    nome.placeholder = "Nome da habilidade";
    nome.maxLength = 80;
    nome.value = habilidade.nome || "";


    const remover =
        document.createElement("button");

    remover.className =
        "ability-remove-button";

    remover.type = "button";
    remover.textContent = "Remover";


    const descricao =
        document.createElement("textarea");

    descricao.className =
        "ability-description";

    descricao.placeholder =
        "Descreva o efeito, custo, duração ou observações da habilidade.";

    descricao.rows = 3;
    descricao.value = habilidade.descricao || "";


    remover.addEventListener(
        "click",
        () => {

            card.remove();

            atualizarEstadoVazioDasHabilidades();

            agendarSalvamento(100);

        }
    );

    card.addEventListener(
    "click",
    () => {

       selecionarItemDaFicha(card);

    }
);


card.addEventListener(
    "focusin",
    () => {

        selecionarItemDaFicha(card);

    }
);  

document.addEventListener(
    "click",
    (event) => {

        const clicouEmCard =
    event.target.closest(
        ".ability-card, .ritual-card, .weapon-card, .move-card"
    );

const clicouNoBotaoAdicionar =
    event.target.closest(
        "#add-ability, #add-ritual, #add-weapon, #add-move"
    );  

        if (
            clicouEmCard ||
            clicouNoBotaoAdicionar
        ) {
            return;
        }

        document
            .querySelectorAll(
                ".ability-card.selected, .ritual-card.selected"
            )
            .forEach((card) => {

                card.classList.remove(
                    "selected"
                );

            });

    }
);


    header.append(nome, remover);

    card.append(header, descricao);

    return card;

}


function atualizarEstadoVazioDasHabilidades() {

    const lista =
        get("abilities-list");

    const estadoVazio =
        get("abilities-empty");

    if (!lista || !estadoVazio) {
        return;
    }

    estadoVazio.hidden =
        lista.children.length > 0;

}


function renderizarHabilidades(
    habilidades = []
) {

    const lista =
        get("abilities-list");

    if (!lista) {
        return;
    }

    lista.innerHTML = "";

    habilidades.forEach(
        (habilidade) => {

            lista.appendChild(
                criarCardDeHabilidade(
                    habilidade
                )
            );

        }
    );

    atualizarEstadoVazioDasHabilidades();

}


function coletarHabilidades() {

    return Array.from(
        document.querySelectorAll(
            ".ability-card"
        )
    )
        .map((card) => ({

            nome:
                card
                    .querySelector(
                        ".ability-name"
                    )
                    .value
                    .trim(),

            descricao:
                card
                    .querySelector(
                        ".ability-description"
                    )
                    .value
                    .trim()

        }))
        .filter(
            (habilidade) =>
                habilidade.nome ||
                habilidade.descricao
        );

}

// ==============================
// RITUAIS
// ==============================

function selecionarRitual(card) {

   selecionarItemDaFicha(card);
}


function atualizarEstadoVazioDosRituais() {

    const lista =
        get("rituals-list");

    const estadoVazio =
        get("rituals-empty");

    if (!lista || !estadoVazio) {
        return;
    }

    estadoVazio.hidden =
        lista.children.length > 0;

}


function criarCardDeRitual(
    ritual = {}
) {

    const card =
        document.createElement("article");

    card.className = "ritual-card";


    const header =
        document.createElement("div");

    header.className =
        "ritual-card-header";


    const nome =
        document.createElement("input");

    nome.className = "ritual-name";
    nome.type = "text";
    nome.placeholder = "Nome do ritual";
    nome.maxLength = 80;
    nome.value = ritual.nome || "";


    const circulo =
        document.createElement("select");

    circulo.className = "ritual-select";

    [
        "1º círculo",
        "2º círculo",
        "3º círculo",
        "4º círculo"
    ].forEach((opcao) => {

        const option =
            document.createElement("option");

        option.value = opcao;
        option.textContent = opcao;

        circulo.appendChild(option);

    });

    circulo.value =
        ritual.circulo || "1º círculo";


    const elemento =
        document.createElement("select");

    elemento.className = "ritual-select";

    [
        "Sangue",
        "Morte",
        "Conhecimento",
        "Energia",
        "Medo"
    ].forEach((opcao) => {

        const option =
            document.createElement("option");

        option.value = opcao;
        option.textContent = opcao;

        elemento.appendChild(option);

    });

    elemento.value =
        ritual.elemento || "Sangue";

    card.dataset.element =
        elemento.value;


    const remover =
        document.createElement("button");

    remover.className =
        "ritual-remove-button";

    remover.type = "button";
    remover.textContent = "Remover";


    const descricao =
        document.createElement("textarea");

    descricao.className =
        "ritual-description";

    descricao.placeholder =
        "Descreva o efeito, custo, execução e alcance do ritual.";

    descricao.rows = 3;
    descricao.value = ritual.descricao || "";


    card.addEventListener(
        "click",
        () => {

            selecionarRitual(card);

        }
    );


    card.addEventListener(
        "focusin",
        () => {

            selecionarRitual(card);

        }
    );


    elemento.addEventListener(
        "change",
        () => {

            card.dataset.element =
                elemento.value;

        }
    );


    remover.addEventListener(
        "click",
        () => {

            card.remove();

            atualizarEstadoVazioDosRituais();

            agendarSalvamento(100);

        }
    );


    header.append(
        nome,
        circulo,
        elemento,
        remover
    );

    card.append(
        header,
        descricao
    );

    return card;

}


function renderizarRituais(
    rituais = []
) {

    const lista =
        get("rituals-list");

    if (!lista) {
        return;
    }

    lista.innerHTML = "";

    rituais.forEach((ritual) => {

        lista.appendChild(
            criarCardDeRitual(ritual)
        );

    });

    atualizarEstadoVazioDosRituais();

}


function coletarRituais() {

    return Array.from(
        document.querySelectorAll(
            ".ritual-card"
        )
    )
        .map((card) => ({

            nome:
                card
                    .querySelector(".ritual-name")
                    .value
                    .trim(),

            circulo:
                card
                    .querySelectorAll(".ritual-select")[0]
                    .value,

            elemento:
                card
                    .querySelectorAll(".ritual-select")[1]
                    .value,

            descricao:
                card
                    .querySelector(
                        ".ritual-description"
                    )
                    .value
                    .trim()

        }))
        .filter(
            (ritual) =>
                ritual.nome ||
                ritual.descricao
        );

}


// ==============================
// ARMAS
// ==============================

function atualizarEstadoVazioDasArmas() {

    const lista =
        get("weapons-list");

    const estadoVazio =
        get("weapons-empty");

    if (!lista || !estadoVazio) {
        return;
    }

    estadoVazio.hidden =
        lista.children.length > 0;

}


function criarCardDeArma(
    arma = {}
) {

    const card =
        document.createElement("article");

    card.className = "weapon-card";


    const header =
        document.createElement("div");

    header.className =
        "weapon-card-header";


    const nome =
        document.createElement("input");

    nome.className = "weapon-name";
    nome.type = "text";
    nome.placeholder = "Nome da arma";
    nome.maxLength = 80;
    nome.value = arma.nome || "";


    const dano =
        document.createElement("input");

    dano.className = "weapon-input";
    dano.type = "text";
    dano.placeholder = "Dano";
    dano.value = arma.dano || "";


    const critico =
        document.createElement("input");

    critico.className = "weapon-input";
    critico.type = "text";
    critico.placeholder = "Crítico";
    critico.value = arma.critico || "";


    const alcance =
        document.createElement("input");

    alcance.className = "weapon-input";
    alcance.type = "text";
    alcance.placeholder = "Alcance";
    alcance.value = arma.alcance || "";


    const remover =
        document.createElement("button");

    remover.className =
        "weapon-remove-button";

    remover.type = "button";
    remover.textContent = "Remover";


    const descricao =
        document.createElement("textarea");

    descricao.className =
        "weapon-description";

    descricao.placeholder =
        "Categoria, tipo, modificações e observações da arma.";

    descricao.rows = 3;
    descricao.value = arma.descricao || "";


    card.addEventListener(
        "click",
        () => {

            selecionarItemDaFicha(card);

        }
    );


    card.addEventListener(
        "focusin",
        () => {

            selecionarItemDaFicha(card);

        }
    );


    remover.addEventListener(
        "click",
        () => {

            card.remove();

            atualizarEstadoVazioDasArmas();

            agendarSalvamento(100);

        }
    );


    header.append(
        nome,
        dano,
        critico,
        alcance,
        remover
    );

    card.append(
        header,
        descricao
    );

    return card;

}


function renderizarArmas(
    armas = []
) {

    const lista =
        get("weapons-list");

    if (!lista) {
        return;
    }

    lista.innerHTML = "";

    armas.forEach((arma) => {

        lista.appendChild(
            criarCardDeArma(arma)
        );

    });

    atualizarEstadoVazioDasArmas();

}


function coletarArmas() {

    return Array.from(
        document.querySelectorAll(
            ".weapon-card"
        )
    )
        .map((card) => ({

            nome:
                card
                    .querySelector(".weapon-name")
                    .value
                    .trim(),

            dano:
                card
                    .querySelectorAll(".weapon-input")[0]
                    .value
                    .trim(),

            critico:
                card
                    .querySelectorAll(".weapon-input")[1]
                    .value
                    .trim(),

            alcance:
                card
                    .querySelectorAll(".weapon-input")[2]
                    .value
                    .trim(),

            descricao:
                card
                    .querySelector(
                        ".weapon-description"
                    )
                    .value
                    .trim()

        }))
        .filter(
            (arma) =>
                arma.nome ||
                arma.dano ||
                arma.descricao
        );

}

// ==============================
// GOLPES
// ==============================

function atualizarEstadoVazioDosGolpes() {

    const lista =
        get("moves-list");

    const estadoVazio =
        get("moves-empty");

    if (!lista || !estadoVazio) {
        return;
    }

    estadoVazio.hidden =
        lista.children.length > 0;

}


function criarCardDeGolpe(
    golpe = {}
) {

    const card =
        document.createElement("article");

    card.className = "move-card";


    const header =
        document.createElement("div");

    header.className =
        "move-card-header";


    const nome =
        document.createElement("input");

    nome.className = "move-name";
    nome.type = "text";
    nome.placeholder = "Nome do golpe";
    nome.maxLength = 80;
    nome.value = golpe.nome || "";


    const tipo =
        document.createElement("select");

    tipo.className = "move-type";

    [
        "Ataque especial",
        "Manobra",
        "Reação",
        "Ação tática"
    ].forEach((opcao) => {

        const option =
            document.createElement("option");

        option.value = opcao;
        option.textContent = opcao;

        tipo.appendChild(option);

    });

    tipo.value =
        golpe.tipo || "Ataque especial";


    const remover =
        document.createElement("button");

    remover.className =
        "move-remove-button";

    remover.type = "button";
    remover.textContent = "Remover";


    const descricao =
        document.createElement("textarea");

    descricao.className =
        "move-description";

    descricao.placeholder =
        "Descreva o efeito, custo e condições para usar este golpe.";

    descricao.rows = 3;
    descricao.value = golpe.descricao || "";


    card.addEventListener(
        "click",
        () => {

            selecionarItemDaFicha(card);

        }
    );


    card.addEventListener(
        "focusin",
        () => {

            selecionarItemDaFicha(card);

        }
    );


    remover.addEventListener(
        "click",
        () => {

            card.remove();

            atualizarEstadoVazioDosGolpes();

            agendarSalvamento(100);

        }
    );


    header.append(
        nome,
        tipo,
        remover
    );

    card.append(
        header,
        descricao
    );

    return card;

}


function renderizarGolpes(
    golpes = []
) {

    const lista =
        get("moves-list");

    if (!lista) {
        return;
    }

    lista.innerHTML = "";

    golpes.forEach((golpe) => {

        lista.appendChild(
            criarCardDeGolpe(golpe)
        );

    });

    atualizarEstadoVazioDosGolpes();

}


function coletarGolpes() {

    return Array.from(
        document.querySelectorAll(
            ".move-card"
        )
    )
        .map((card) => ({

            nome:
                card
                    .querySelector(".move-name")
                    .value
                    .trim(),

            tipo:
                card
                    .querySelector(".move-type")
                    .value,

            descricao:
                card
                    .querySelector(
                        ".move-description"
                    )
                    .value
                    .trim()

        }))
        .filter(
            (golpe) =>
                golpe.nome ||
                golpe.descricao
        );

}


// ==============================
// CÁLCULOS
// ==============================

function getAdvancements(nex) {

    return nex === 99
        ? 19
        : Math.max(
            0,
            Math.floor(nex / 5) - 1
        );

}

// ==============================
// MODO DA FICHA
// ==============================

let sheetMode = "edit";

function atualizarModoDaFicha() {
    const modeButton = get("sheet-mode-toggle");
    const isPlayMode = sheetMode === "play";

    document.body.dataset.sheetMode = sheetMode;

    modeButton.dataset.mode = isPlayMode ? "play" : "edit";
    modeButton.setAttribute("aria-pressed", String(isPlayMode));

    modeButton.querySelector(".sheet-mode-toggle-label").textContent =
        isPlayMode
            ? "Modo: Jogar"
            : "Modo: Edição";

    document
    .querySelectorAll(
        "input:not(#current-pv):not(#current-pe):not(#current-san), select, textarea"
    )
    .forEach((field) => {
        field.disabled = isPlayMode;
    });

    document
        .querySelectorAll(
            "#add-ability, #add-ritual, #add-weapon, #add-move, .ability-remove-button, .ritual-remove-button, .weapon-remove-button, .move-remove-button"
        )
        .forEach((button) => {
            button.disabled = isPlayMode;
        });
}

function alternarModoDaFicha() {
    sheetMode = sheetMode === "edit"
        ? "play"
        : "edit";

    atualizarModoDaFicha();

    const modeButton = get("sheet-mode-toggle");

    modeButton.classList.remove("mode-changed");
    void modeButton.offsetWidth;
    modeButton.classList.add("mode-changed");
}

document.addEventListener("DOMContentLoaded", () => {
    get("sheet-mode-toggle").addEventListener(
        "click",
        alternarModoDaFicha
    );

    atualizarModoDaFicha();
});

document.addEventListener("keydown", (event) => {
    const activeTag = document.activeElement.tagName;

    if (["INPUT", "TEXTAREA", "SELECT"].includes(activeTag)) {
        return;
    }

    if (event.altKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        alternarModoDaFicha();
    }
});


function numberValue(id) {

    return Math.max(
        0,
        Number(
            get(id).value
        ) || 0
    );

}


function calculatedStats() {

    const selectedClass =
        get(
            "character-class"
        ).value;


    const rules =
        classRules[selectedClass] ||
        classRules.Combatente;


    const advances =
        getAdvancements(
            Number(
                get("nex").value
            )
        );


    const vigor =
        numberValue("vig");


    const presence =
        numberValue("pre");


    return {

        pv:
            rules.pv[0] +
            vigor +
            advances *
                (
                    rules.pv[1] +
                    vigor
                ),

        pe:
            rules.pe[0] +
            presence +
            advances *
                (
                    rules.pe[1] +
                    presence
                ),

        san:
            rules.san[0] +
            advances *
                rules.san[1],

        advances,

        vigor,

        presence,

        rules

    };

}


// ==============================
// RECURSOS
// ==============================

function updateResource(
    resource,
    maximum
) {

    const current =
        get(
            `current-${resource}`
        );


    const output =
        get(
            `max-${resource}`
        );


    const bar =
        get(
            `${resource}-bar`
        );


    const safeCurrent =
        Math.min(
            maximum,
            Math.max(
                0,
                Number(
                    current.value
                ) || 0
            )
        );


    current.max =
        maximum;


    current.value =
        safeCurrent;


    output.value =
        maximum;


    bar.style.width =
        `${
            maximum
                ? (
                    safeCurrent /
                    maximum
                ) * 100
                : 0
        }%`;

}


// ==============================
// ATUALIZA CAMPOS CALCULADOS
// ==============================

function calculateDefense() {
    return (
        10 +
        numberValue("agi") +
        numberValue("armor") +
        numberValue("other-defense")
    );
}

function updateDefenseTotal() {
    get("defense-total").textContent =
        calculateDefense();
}

function updateCalculatedFields() {

    updateDefenseTotal();

    const stats =
        calculatedStats();


    updateResource(
        "pv",
        stats.pv
    );


    updateResource(
        "pe",
        stats.pe
    );


    updateResource(
        "san",
        stats.san
    );


    const suffix =
        stats.advances
            ? ` + ${stats.advances} avanço${
                stats.advances > 1
                    ? "s"
                    : ""
            }`
            : "";


    get(
        "pv-formula"
    ).textContent =
        `${stats.rules.pv[0]} + ${stats.vigor} de Vigor${suffix}`;


    get(
        "pe-formula"
    ).textContent =
        `${stats.rules.pe[0]} + ${stats.presence} de Presença${suffix}`;


    get(
        "san-formula"
    ).textContent =
        `${stats.rules.san[0]} inicial${
            suffix
                ? `${suffix} de NEX`
                : ""
        }`;

}


// ==============================
// GERAR OBJETO PARA O BANCO
// ==============================

function coletarDadosDaFicha() {

    const stats =
        calculatedStats();


    const pericias = {};


    document
        .querySelectorAll(
            "[data-skill]"
        )
        .forEach((field) => {

            pericias[
                field.dataset.skill
            ] =
                Math.max(
                    0,
                    Number(
                        field.value
                    ) || 0
                );

        });


    return {

        nex:
            Number(
                get("nex").value
            ),

        classe:
            get(
                "character-class"
            ).value,

        jogador:
            get(
                "player-name"
            ).value.trim(),

        origem:
            get(
                "origin"
            ).value.trim(),

        trilha:
            get(
                "trail"
            ).value.trim(),

        aparencia:
    get("appearance").value,

personalidade:
    get("personality").value,

objetivo:
    get("objective").value,

historico:
    get("history").value,

anotacoes:
    get("notes").value,

        atributos: {

            agilidade:
                numberValue("agi"),

            forca:
                numberValue("for"),

            intelecto:
                numberValue("int"),

            presenca:
                numberValue("pre"),

            vigor:
                numberValue("vig")

        },

        defesa:
    calculateDefense(),

armadura:
    numberValue("armor"),

outrosDefesa:
    numberValue("other-defense"),

protecao:
    get("protection").value.trim(),

resistencias:
    get("resistances").value.trim(),

proficiencias:
    get("proficiencies").value.trim(),

        pv: {

            atual:
                numberValue(
                    "current-pv"
                ),

            maximo:
                stats.pv

        },

        pe: {

            atual:
                numberValue(
                    "current-pe"
                ),

            maximo:
                stats.pe

        },

        sanidade: {

            atual:
                numberValue(
                    "current-san"
                ),

            maximo:
                stats.san

        },

        pericias,

habilidades:
    coletarHabilidades(),

rituais:
    coletarRituais(),

armas:
    coletarArmas(),

golpes:
    coletarGolpes()};
}


// ==============================
// AGENDAR SALVAMENTO
// ==============================

function agendarSalvamento(
    delay = 650
) {

    if (!sheetLoaded) {
        return;
    }


    alterarStatus(
        "Alterações não salvas"
    );

    editRevision += 1;
    guardarRascunhoLocal();


    clearTimeout(
        saveTimer
    );


    saveTimer =
        setTimeout(
            salvarFichaNoBanco,
            delay
        );

}


// ==============================
// SALVAR NO POSTGRESQL
// ==============================

async function salvarFichaNoBanco() {

    if (!sheetLoaded) {
        return;
    }


    if (saving) {

        pendingSave = true;

        return;

    }


    saving = true;

    const savingRevision = editRevision;


    alterarStatus(
        "Salvando..."
    );


    try {

        const nome =
            get(
                "agent-name"
            )
                .value
                .trim() ||
            "Sem nome";


        const sheetData =
            coletarDadosDaFicha();

        guardarRascunhoLocal({ name: nome, sheetData, savedAt: Date.now() });


        await salvarFicha(
            sheetId,
            nome,
            sheetData
        );


        if (savingRevision === editRevision) {
            try { localStorage.removeItem(draftStorageKey); } catch { /* armazenamento local indisponível */ }
            alterarStatus("Alterações salvas");
        } else {
            pendingSave = true;
            alterarStatus("Sincronizando alterações recentes...");
        }


    } catch (erro) {

        console.error(
            "Erro ao salvar ficha:",
            erro
        );


        alterarStatus("Falha ao salvar — alterações mantidas neste navegador");


    } finally {

        saving = false;


        if (pendingSave) {

            pendingSave = false;

            salvarFichaNoBanco();

        }

    }

}

function leerRascunhoLocal() {
    if (!draftStorageKey) return null;
    try {
        const value = JSON.parse(localStorage.getItem(draftStorageKey) || "null");
        if (!value || typeof value.name !== "string" || !value.sheetData ||
            typeof value.sheetData !== "object" || !Number.isFinite(value.savedAt)) return null;
        return value;
    } catch {
        return null;
    }
}

function guardarRascunhoLocal(snapshot = null) {
    if (!draftStorageKey) return;
    try {
        localStorage.setItem(draftStorageKey, JSON.stringify(snapshot || {
            name: get("agent-name")?.value?.trim() || "Sem nome",
            sheetData: coletarDadosDaFicha(),
            savedAt: Date.now(),
        }));
    } catch (error) {
        console.warn("Não foi possível guardar o rascunho local da ficha.", error);
    }
}


// ==============================
// EVENTOS DOS CAMPOS
// ==============================

fields.forEach((field) => {

    field.addEventListener(
        "input",
        () => {

            if (!sheetLoaded) {
                return;
            }


            updateCalculatedFields();


            agendarSalvamento(
                650
            );

        }
    );


    field.addEventListener(
        "change",
        () => {

            if (!sheetLoaded) {
                return;
            }


            updateCalculatedFields();


            agendarSalvamento(
                100
            );

        }
    );

});


// ==============================
// STATUS
// ==============================

function alterarStatus(texto) {

    const status =
        get("save-status");


    if (!status) {
        return;
    }


    status.textContent =
        texto;

}


// ==============================
// BLOQUEAR CAMPOS
// ==============================

function bloquearCampos(bloquear) {
    document
        .querySelectorAll("input, select, textarea")
        .forEach((field) => {
            field.disabled = bloquear;
        });
}

// ==============================
// SISTEMA DE ROLAGENS
// ==============================

const attributeNames = {
    agi: "AGILIDADE",
    for: "FORÇA",
    int: "INTELECTO",
    pre: "PRESENÇA",
    vig: "VIGOR"
};


let rollResultTimer = null;


// ==============================
// ROLAR D20
// ==============================

// ==============================
// ROLAR PERÍCIA
// ==============================

function rollSkill(button) {

    const row =
        button.closest(
            ".skill-row"
        );


    if (!row) {
        return;
    }


    const skillName =
        button.dataset.rollSkill;


    const attributeSelect =
        row.querySelector(
            ".skill-attribute"
        );


    const skillInput =
        row.querySelector(
            "[data-skill]"
        );


    if (
        !attributeSelect ||
        !skillInput
    ) {
        return;
    }


    const attribute =
        attributeSelect.value;


    const attributeValue =
        numberValue(
            attribute
        );


    const skillBonus =
        Math.max(
            0,
            Number(
                skillInput.value
            ) || 0
        );


    // Ordem Paranormal:
    // valor do atributo = quantidade de d20

    const rollData =
    window.NythraOrdemParanormalDice.rollAttributeDice(
        attributeValue
    );

const total =
    rollData.selectedRoll +
    skillBonus;


    showRollResult({
        skillName,
        attribute,
        attributeValue,
        skillBonus,
        rolls: rollData.rolls,
selectedRoll: rollData.selectedRoll,
hasPenalty: rollData.hasPenalty,
total
    });

}

function rollAttribute(attribute) {
    const attributeValue =
        numberValue(attribute);

    const rollData =
        window.NythraOrdemParanormalDice.rollAttributeDice(
            attributeValue
        );

    showRollResult({
        skillName: `Teste de ${attributeNames[attribute]}`,
        attribute,
        attributeValue,
        skillBonus: 0,
        rolls: rollData.rolls,
        selectedRoll: rollData.selectedRoll,
        hasPenalty: rollData.hasPenalty,
        total: rollData.selectedRoll
    });
}

// ==============================
// MOSTRAR RESULTADO
// ==============================

function showRollResult({
    skillName,
    attribute,
    attributeValue,
    skillBonus,
    rolls,
    selectedRoll,
    hasPenalty,
    total
}) {

    const result =
        get(
            "roll-result"
        );


    const skillNameElement =
        get(
            "roll-skill-name"
        );


    const attributeElement =
        get(
            "roll-attribute"
        );


    const diceElement =
        get(
            "roll-dice"
        );


    const totalElement =
        get(
            "roll-total"
        );


    if (
        !result ||
        !skillNameElement ||
        !attributeElement ||
        !diceElement ||
        !totalElement
    ) {
        return;
    }


    skillNameElement.textContent =
        skillName;


    attributeElement.textContent =
    hasPenalty
        ? `${attributeNames[attribute]} · 2d20 (pior resultado) · +${skillBonus}`
        : `${attributeNames[attribute]} · ${attributeValue}d20 · +${skillBonus}`;


    diceElement.innerHTML = "";


    let selectedAlreadyMarked = false;


    rolls.forEach(
        (roll) => {

            const die =
                document.createElement(
                    "span"
                );


            die.className =
                "roll-die";


            die.textContent =
                roll;


            if (
    roll === selectedRoll &&
    !selectedAlreadyMarked
) {
    die.classList.add("best");

    selectedAlreadyMarked = true;
}


            diceElement.appendChild(
                die
            );

        }
    );


    totalElement.textContent =
        total;


    result.setAttribute(
        "aria-hidden",
        "false"
    );


    // Reinicia animação caso o jogador
    // role várias perícias rapidamente.

    result.classList.remove(
        "show"
    );


    requestAnimationFrame(
        () => {

            result.classList.add(
                "show"
            );

        }
    );


    clearTimeout(
        rollResultTimer
    );


    rollResultTimer =
        setTimeout(
            hideRollResult,
            5000
        );

}


// ==============================
// ESCONDER RESULTADO
// ==============================

function hideRollResult() {

    const result =
        get(
            "roll-result"
        );


    if (!result) {
        return;
    }


    result.classList.remove(
        "show"
    );


    result.setAttribute(
        "aria-hidden",
        "true"
    );

}


// ==============================
// EVENTOS DAS PERÍCIAS
// ==============================

document
    .querySelectorAll(
        "[data-roll-skill]"
    )
    .forEach(
        (button) => {

            button.addEventListener(
                "click",
                () => {

                    rollSkill(
                        button
                    );

                }
            );

        }
    );

    document
    .querySelectorAll("[data-roll-attribute]")
    .forEach((card) => {
        card.addEventListener("click", () => {
            if (sheetMode !== "play") {
                return;
            }

            rollAttribute(
                card.dataset.rollAttribute
            );
        });
    });


    // ==============================
// ABAS DOS DETALHES
// ==============================

const detailsTabs =
    document.querySelectorAll("[data-details-tab]");

const detailsPanels =
    document.querySelectorAll("[data-details-panel]");

function changeDetailsTab(tabName) {
    detailsTabs.forEach((tab) => {
        const isActive =
            tab.dataset.detailsTab === tabName;

        tab.classList.toggle(
            "active",
            isActive
        );

        tab.setAttribute(
            "aria-selected",
            String(isActive)
        );
    });

    detailsPanels.forEach((panel) => {
        const isActive =
            panel.dataset.detailsPanel === tabName;

        panel.classList.toggle(
            "active",
            isActive
        );

        panel.hidden = !isActive;
    });
}

detailsTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
        changeDetailsTab(
            tab.dataset.detailsTab
        );
    });
});

// ==============================
// MINIMIZAR DETALHES DA FICHA
// ==============================

const detailsCollapseButton =
    get("details-collapse-button");

const detailsContent =
    get("details-content");

function toggleDetailsCard() {
    const isCollapsed =
        detailsContent.hidden;

    detailsContent.hidden =
        !isCollapsed;

    detailsCollapseButton.setAttribute(
        "aria-expanded",
        String(isCollapsed)
    );

    detailsCollapseButton.textContent =
        isCollapsed ? "−" : "+";

    detailsCollapseButton.title =
        isCollapsed
            ? "Minimizar detalhes da ficha"
            : "Expandir detalhes da ficha";
}

detailsCollapseButton.addEventListener(
    "click",
    toggleDetailsCard
);

const skillsCollapseButton =
    get("skills-collapse-button");

const skillsContent =
    get("skills-content");

function toggleSkillsCard() {
    const isCollapsed =
        skillsContent.hidden;

    skillsContent.hidden =
        !isCollapsed;

    skillsCollapseButton.setAttribute(
        "aria-expanded",
        String(isCollapsed)
    );

    skillsCollapseButton.textContent =
        isCollapsed ? "−" : "+";

    skillsCollapseButton.title =
        isCollapsed
            ? "Minimizar perícias"
            : "Expandir perícias";
}

skillsCollapseButton.addEventListener(
    "click",
    toggleSkillsCard
);

    /* =========================
   ABAS DE COMBATE
========================= */

const combatTabs =
    document.querySelectorAll("[data-combat-tab]");

const combatPanels =
    document.querySelectorAll("[data-combat-panel]");


function changeCombatTab(tabName) {

    combatTabs.forEach((tab) => {

        const isActive =
            tab.dataset.combatTab === tabName;

        tab.classList.toggle(
            "active",
            isActive
        );

        tab.setAttribute(
            "aria-selected",
            isActive
        );

    });


    combatPanels.forEach((panel) => {

        const isActive =
            panel.dataset.combatPanel === tabName;

        panel.classList.toggle(
            "active",
            isActive
        );

        panel.hidden = !isActive;

    });

}


combatTabs.forEach((tab) => {

    tab.addEventListener("click", () => {

        changeCombatTab(
            tab.dataset.combatTab
        );

    });

});

get("add-ability").addEventListener(
    "click",
    () => {

        const lista =
            get("abilities-list");

        const card =
            criarCardDeHabilidade();

        lista.appendChild(card);

        atualizarEstadoVazioDasHabilidades();

        card
            .querySelector(".ability-name")
            .focus();

        agendarSalvamento(100);

    }
);


get("abilities-list").addEventListener(
    "input",
    () => {

        agendarSalvamento(650);

    }
);

get("add-ritual").addEventListener(
    "click",
    () => {

        const lista =
            get("rituals-list");

        const card =
            criarCardDeRitual();

        lista.appendChild(card);

        atualizarEstadoVazioDosRituais();

        card
            .querySelector(".ritual-name")
            .focus();

        agendarSalvamento(100);

    }
);


get("rituals-list").addEventListener(
    "input",
    () => {

        agendarSalvamento(650);

    }
);


get("rituals-list").addEventListener(
    "change",
    () => {

        agendarSalvamento(100);

    }
);

get("add-weapon").addEventListener(
    "click",
    () => {

        const lista =
            get("weapons-list");

        const card =
            criarCardDeArma();

        lista.appendChild(card);

        atualizarEstadoVazioDasArmas();

        card
            .querySelector(".weapon-name")
            .focus();

        agendarSalvamento(100);

    }
);


get("weapons-list").addEventListener(
    "input",
    () => {

        agendarSalvamento(650);

    }
);

get("add-move").addEventListener(
    "click",
    () => {

        const lista =
            get("moves-list");

        const card =
            criarCardDeGolpe();

        lista.appendChild(card);

        atualizarEstadoVazioDosGolpes();

        card
            .querySelector(".move-name")
            .focus();

        agendarSalvamento(100);

    }
);


get("moves-list").addEventListener(
    "input",
    () => {

        agendarSalvamento(650);

    }
);


get("moves-list").addEventListener(
    "change",
    () => {

        agendarSalvamento(100);

    }
);


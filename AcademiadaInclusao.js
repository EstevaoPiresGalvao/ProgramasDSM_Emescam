let VariacaoPontos = 0;
let PontosTotais = 0;
let HeroiSelecionado = "";
let TempoInicioResposta = 0;
let acaoAoFecharBalao = null;
let ultimoTextoNarrado = "";
let ultimoAudioChave = null;

const personagens = ["Caua", "Osana", "Ramirez", "Miqueias", "Maya"];
const personagensPontuaveis = ["Caua", "Osana", "Ramirez"];

const personagensRespondidos = {
    Caua: false,
    Osana: false,
    Ramirez: false,
    Miqueias: false,
    Maya: false
};

const bonusVelocidadePorPersonagem = {
    Caua: 0,
    Osana: 0,
    Ramirez: 0
};

const etapaDialogoSimples = {
    Miqueias: 1,
    Maya: 1
};

/* =========================================
   MOTOR DE ACESSIBILIDADE, VOZ NEURAL E MP3
   ========================================= */
const configA11y = {
    narracaoAtiva: localStorage.getItem("a11y_narracao") !== "false",
    altoContraste: localStorage.getItem("a11y_contraste") === "true",
    fonteLegivel: localStorage.getItem("a11y_dislexia") === "true",
    semAnimacao: localStorage.getItem("a11y_animacao") === "true",
    escalaFonte: parseFloat(localStorage.getItem("a11y_escala")) || 1
};

/*
 * MAPA OPCIONAL DE DUBLAGEM GRAVADA (MP3):
 * Se você quiser usar dublagem humana ou gerada em estúdio, basta salvar
 * os arquivos na pasta "audios/" com esses nomes. Se o arquivo não existir,
 * o jogo usa automaticamente a voz neural natural do navegador.
 */
const arquivosDublagem = {
    boas_vindas: "audios/boas_vindas.mp3",
    milly_selecao: "audios/milly_selecao.mp3",
    lucas_selecao: "audios/lucas_selecao.mp3",
    sala_inicio: "audios/sala_inicio.mp3",
    caua_fala: "audios/caua_fala.mp3",
    osana_fala: "audios/osana_fala.mp3",
    ramirez_fala: "audios/ramirez_fala.mp3",
    miqueias_fala1: "audios/miqueias_fala1.mp3",
    miqueias_fala2: "audios/miqueias_fala2.mp3",
    maya_fala1: "audios/maya_fala1.mp3",
    maya_fala2: "audios/maya_fala2.mp3"
};

let playerAudioAtual = null;
let vozesDisponiveis = [];

function carregarVozesNavegador() {
    if (!("speechSynthesis" in window)) return;
    vozesDisponiveis = window.speechSynthesis.getVoices();
}

if ("speechSynthesis" in window) {
    carregarVozesNavegador();
    window.speechSynthesis.onvoiceschanged = carregarVozesNavegador;
}

function PararTodaNarracao() {
    if (playerAudioAtual) {
        playerAudioAtual.pause();
        playerAudioAtual.currentTime = 0;
        playerAudioAtual = null;
    }
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
}

function limparHtmlParaFala(texto) {
    const temp = document.createElement("div");
    temp.innerHTML = texto;
    return (temp.textContent || temp.innerText || "")
        .replace(/[*~#]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function AnunciarLeitorTela(texto) {
    const live = document.getElementById("anunciadorLeitorTela");
    if (!live) return;
    live.textContent = "";
    setTimeout(() => {
        live.textContent = texto;
    }, 40);
}

function selecionarMelhorVozNeural(preferenciaGenero = "feminino") {
    if (vozesDisponiveis.length === 0 && "speechSynthesis" in window) {
        vozesDisponiveis = window.speechSynthesis.getVoices();
    }

    const vozesPt = vozesDisponiveis.filter(
        (v) => v.lang && (v.lang.toLowerCase().includes("pt-br") || v.lang.toLowerCase().startsWith("pt"))
    );

    if (vozesPt.length === 0) return null;

    // 1º: Prioridade máxima para vozes neurais naturais (Edge Online / Chrome Neural)
    const neurais = vozesPt.filter((v) =>
        /natural|neural|online|francisca|thalita|antonio|google português/i.test(v.name)
    );

    if (neurais.length > 0) {
        if (preferenciaGenero === "masculino") {
            const mascNeural = neurais.find((v) => /antonio|fabio|donato|humberto|nicolau|valerio/i.test(v.name));
            if (mascNeural) return mascNeural;
        } else {
            const femNeural = neurais.find((v) => /francisca|thalita|brenda|elza|giovanna|leila|leticia|manuela|yara|google português/i.test(v.name));
            if (femNeural) return femNeural;
        }
        return neurais[0];
    }

    // 2º: Fallback para vozes padrão do sistema sem forçar distorção
    if (preferenciaGenero === "masculino") {
        const mascLocal = vozesPt.find((v) => /daniel|antonio|ricardo|felipe/i.test(v.name));
        if (mascLocal) return mascLocal;
    } else {
        const femLocal = vozesPt.find((v) => /maria|luciana|fernanda/i.test(v.name));
        if (femLocal) return femLocal;
    }

    return vozesPt[0];
}

function falarComVozNeural(textoLimpo, personagem = "Narrador") {
    if (!("speechSynthesis" in window)) return;

    const personagensMasculinos = ["Lucas", "Caua", "Ramirez", "Miqueias"];
    const genero = personagensMasculinos.includes(personagem) ? "masculino" : "feminino";
    const vozEscolhida = selecionarMelhorVozNeural(genero);

    // Divide em frases curtas para evitar fala corrida e manter entonação humana
    const blocos = textoLimpo.match(/[^.!?]+[.!?]*/g) || [textoLimpo];

    blocos.forEach((bloco) => {
        const trecho = bloco.trim();
        if (!trecho) return;

        const utterance = new SpeechSynthesisUtterance(trecho);
        utterance.lang = "pt-BR";
        if (vozEscolhida) {
            utterance.voice = vozEscolhida;
        }

        // Mantém pitch em 1.0 (valores diferentes de 1.0 são o que deixa a voz robótica!)
        utterance.pitch = 1.0;
        utterance.rate = 1.02;

        window.speechSynthesis.speak(utterance);
    });
}

function NarrarTexto(texto, personagem = "Narrador", chaveAudio = null) {
    const textoLimpo = limparHtmlParaFala(texto);
    if (!textoLimpo) return;

    ultimoTextoNarrado = textoLimpo;
    ultimoAudioChave = chaveAudio;
    AnunciarLeitorTela(textoLimpo);

    if (!configA11y.narracaoAtiva) return;

    PararTodaNarracao();

    // Se houver arquivo MP3 mapeado para essa fala, tenta tocar o áudio real primeiro
    if (chaveAudio && arquivosDublagem[chaveAudio]) {
        const audio = new Audio(arquivosDublagem[chaveAudio]);
        playerAudioAtual = audio;

        audio.play().catch(() => {
            // Se o MP3 ainda não existir na pasta "audios/", cai automaticamente na voz neural
            playerAudioAtual = null;
            falarComVozNeural(textoLimpo, personagem);
        });
        return;
    }

    falarComVozNeural(textoLimpo, personagem);
}

function RepetirNarracaoBalao() {
    const titulo = document.getElementById("tituloBalaoAviso")?.textContent || "";
    const corpo = document.getElementById("textoBalaoAviso")?.innerHTML || "";
    NarrarTexto(`${titulo}. ${corpo}`, "Narrador");
}

function RepetirFalaAtual(nomePersonagem) {
    const falaEl = document.getElementById("fala" + nomePersonagem);
    if (!falaEl) return;
    NarrarTexto(falaEl.innerHTML, nomePersonagem, ultimoAudioChave);
}

function AplicarPreferenciasAcessibilidade() {
    document.documentElement.style.setProperty("--escala-fonte", configA11y.escalaFonte);
    document.body.classList.toggle("a11y-alto-contraste", configA11y.altoContraste);
    document.body.classList.toggle("a11y-fonte-legivel", configA11y.fonteLegivel);
    document.body.classList.toggle("a11y-sem-animacao", configA11y.semAnimacao);

    const btnVoz = document.getElementById("btnA11yVoz");
    if (btnVoz) {
        btnVoz.setAttribute("aria-pressed", String(configA11y.narracaoAtiva));
        btnVoz.textContent = configA11y.narracaoAtiva ? "🔊 Voz: ON" : "🔇 Voz: OFF";
    }

    const btnContraste = document.getElementById("btnA11yContraste");
    if (btnContraste) {
        btnContraste.setAttribute("aria-pressed", String(configA11y.altoContraste));
    }

    const btnDislexia = document.getElementById("btnA11yDislexia");
    if (btnDislexia) {
        btnDislexia.setAttribute("aria-pressed", String(configA11y.fonteLegivel));
    }

    const btnAnimacao = document.getElementById("btnA11yAnimacao");
    if (btnAnimacao) {
        btnAnimacao.setAttribute("aria-pressed", String(configA11y.semAnimacao));
    }
}

function AlternarNarracao() {
    configA11y.narracaoAtiva = !configA11y.narracaoAtiva;
    localStorage.setItem("a11y_narracao", String(configA11y.narracaoAtiva));
    AplicarPreferenciasAcessibilidade();

    if (configA11y.narracaoAtiva) {
        NarrarTexto("Narração ativada.");
    } else {
        PararTodaNarracao();
    }
}

function AlternarAltoContraste() {
    configA11y.altoContraste = !configA11y.altoContraste;
    localStorage.setItem("a11y_contraste", String(configA11y.altoContraste));
    AplicarPreferenciasAcessibilidade();
    NarrarTexto(configA11y.altoContraste ? "Modo alto contraste ativado." : "Modo alto contraste desativado.");
}

function AlterarTamanhoFonte(delta) {
    configA11y.escalaFonte = Math.min(1.4, Math.max(0.88, Number((configA11y.escalaFonte + delta).toFixed(2))));
    localStorage.setItem("a11y_escala", String(configA11y.escalaFonte));
    AplicarPreferenciasAcessibilidade();
    NarrarTexto(`Tamanho do texto ajustado para ${Math.round(configA11y.escalaFonte * 100)} por cento.`);
}

function AlternarFonteLegivel() {
    configA11y.fonteLegivel = !configA11y.fonteLegivel;
    localStorage.setItem("a11y_dislexia", String(configA11y.fonteLegivel));
    AplicarPreferenciasAcessibilidade();
    NarrarTexto(configA11y.fonteLegivel ? "Modo leitura fácil ativado." : "Modo leitura fácil desativado.");
}

function AlternarAnimacoes() {
    configA11y.semAnimacao = !configA11y.semAnimacao;
    localStorage.setItem("a11y_animacao", String(configA11y.semAnimacao));
    AplicarPreferenciasAcessibilidade();
    NarrarTexto(configA11y.semAnimacao ? "Redução de movimento ativada." : "Animações restauradas.");
}

function NarrarResumoTelaAtual() {
    if (document.getElementById("formCadastro")) {
        NarrarTexto(
            "Tela inicial do jogo Academia da Inclusão. Primeiro, escolha seu herói: Milly ou Lucas. Depois, selecione seu curso entre INFO, PRO ou DES, digite seu nome completo e toque em Confirmar e Jogar."
        );
        return;
    }

    const pendentes = personagens.filter((p) => !personagensRespondidos[p]);
    const listaNomes = pendentes.length > 0 ? pendentes.join(", ") : "nenhum colega pendente";
    NarrarTexto(
        `Você está na sala de aula. Sua pontuação atual é ${PontosTotais} pontos. Na frente à esquerda está Osana em sua cadeira de rodas. Na frente à direita está Cauã sentado à carteira. No meio à esquerda está Miqueias. Ao fundo perto da lousa está Ramirez. Ao fundo à direita está Maya. Colegas disponíveis para conversar: ${listaNomes}.`
    );
}

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        const aviso = document.getElementById("balaoAvisoOverlay");
        if (aviso && aviso.classList.contains("ativo")) {
            FecharBalaoAviso(false);
            return;
        }
        FecharDialogo();
    }
});

/* =========================================
   BALÕES DE AVISO E CARREGAMENTO
   ========================================= */
function MostrarBalaoAviso(titulo, mensagem, textoBotao = "BORA!", callback = null, mostrarCancelar = false) {
    const overlay = document.getElementById("balaoAvisoOverlay");
    const tituloEl = document.getElementById("tituloBalaoAviso");
    const textoEl = document.getElementById("textoBalaoAviso");
    const acoesEl = document.getElementById("acoesBalaoAviso");
    const botaoEl = document.getElementById("botaoBalaoAviso");

    if (!overlay || !tituloEl || !textoEl) return;

    tituloEl.textContent = titulo;
    textoEl.innerHTML = mensagem;
    acaoAoFecharBalao = callback;

    if (acoesEl) {
        if (mostrarCancelar) {
            acoesEl.innerHTML = `
                <button type="button" class="BotaoBalaoAviso voz" onclick="RepetirNarracaoBalao()">🔊 OUVIR</button>
                <button type="button" class="BotaoBalaoAviso secundario" onclick="FecharBalaoAviso(false)">VOLTAR</button>
                <button type="button" id="botaoBalaoAviso" class="BotaoBalaoAviso" onclick="FecharBalaoAviso(true)">${textoBotao}</button>
            `;
        } else {
            acoesEl.innerHTML = `
                <button type="button" class="BotaoBalaoAviso voz" onclick="RepetirNarracaoBalao()">🔊 OUVIR</button>
                <button type="button" id="botaoBalaoAviso" class="BotaoBalaoAviso" onclick="FecharBalaoAviso(true)">${textoBotao}</button>
            `;
        }
    } else if (botaoEl) {
        botaoEl.textContent = textoBotao;
    }

    overlay.classList.add("ativo");
    NarrarTexto(`${titulo}. ${mensagem}`, "Narrador");

    setTimeout(() => {
        const btnPrincipal = document.getElementById("botaoBalaoAviso");
        if (btnPrincipal) btnPrincipal.focus();
    }, 60);
}

function FecharBalaoAviso(confirmado = true) {
    const overlay = document.getElementById("balaoAvisoOverlay");
    if (overlay) {
        overlay.classList.remove("ativo");
    }

    PararTodaNarracao();

    if (confirmado && typeof acaoAoFecharBalao === "function") {
        const executar = acaoAoFecharBalao;
        acaoAoFecharBalao = null;
        executar();
    } else {
        acaoAoFecharBalao = null;
    }
}

function ControlarCarregamentoPagina(idTela, idBarra, imagensExtras = [], duracaoMinimaMs = 450, idPorcentagem = null, aoConcluir = null) {
    const tela = document.getElementById(idTela);
    const barra = document.getElementById(idBarra);
    const textoPct = idPorcentagem ? document.getElementById(idPorcentagem) : null;
    if (!tela) return;

    const imgsDOM = Array.from(document.querySelectorAll("img"));
    const totalRecursos = imgsDOM.length + imagensExtras.length + 1;
    const inicioCarregamento = Date.now();
    let carregados = 0;
    let finalizado = false;
    let progressoVisual = 0;

    function atualizarInterface(pct) {
        if (barra) barra.style.width = pct + "%";
        if (textoPct) textoPct.textContent = pct + "%";
    }

    const intervaloAnimacao = setInterval(() => {
        const pctReal = Math.min(100, Math.round((carregados / totalRecursos) * 100));
        const tempoPassado = Date.now() - inicioCarregamento;
        const pctTempo = Math.min(100, Math.round((tempoPassado / duracaoMinimaMs) * 100));
        const alvo = Math.min(pctReal, pctTempo);

        if (progressoVisual < alvo) {
            progressoVisual = Math.min(alvo, progressoVisual + 8);
            atualizarInterface(progressoVisual);
        }

        if (carregados >= totalRecursos && tempoPassado >= duracaoMinimaMs) {
            concluirCarregamento();
        }
    }, 50);

    function registrarRecursoCarregado() {
        carregados++;
    }

    function concluirCarregamento() {
        if (finalizado) return;
        finalizado = true;
        clearInterval(intervaloAnimacao);
        atualizarInterface(100);
        setTimeout(() => {
            tela.classList.add("oculta");
            if (typeof aoConcluir === "function") aoConcluir();
        }, 300);
    }

    imgsDOM.forEach((img) => {
        if (img.complete) {
            registrarRecursoCarregado();
        } else {
            img.addEventListener("load", registrarRecursoCarregado, { once: true });
            img.addEventListener("error", registrarRecursoCarregado, { once: true });
        }
    });

    imagensExtras.forEach((src) => {
        const preImg = new Image();
        preImg.onload = registrarRecursoCarregado;
        preImg.onerror = registrarRecursoCarregado;
        preImg.src = src;
    });

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(registrarRecursoCarregado).catch(registrarRecursoCarregado);
    } else {
        registrarRecursoCarregado();
    }

    setTimeout(concluirCarregamento, Math.max(3500, duracaoMinimaMs + 1500));
}

document.addEventListener("DOMContentLoaded", () => {
    AplicarPreferenciasAcessibilidade();

    if (document.getElementById("telaCarregamentoInicial")) {
        ControlarCarregamentoPagina(
            "telaCarregamentoInicial",
            "barraProgressoInicial",
            ["saladeAula.png", "CauaInicial.png", "Osana.png", "Ramirez.png", "Miqueias.png", "Maya.png"],
            1200,
            "porcentagemLoaderInicial",
            () => {
                NarrarTexto(
                    "Bem-vindo à Academia da Inclusão! Escolha seu herói, informe seu curso e seu nome para jogar.",
                    "Narrador",
                    "boas_vindas"
                );
            }
        );
    }

    if (document.getElementById("top1")) {
        CarregarRanking();
    }

    if (document.getElementById("telaCarregamentoSala")) {
        ControlarCarregamentoPagina(
            "telaCarregamentoSala",
            "barraProgressoSala",
            ["saladeAula.png", "Miqueias.png", "Maya.png"],
            600,
            null,
            () => {
                NarrarTexto(
                    "Sala de aula carregada. Alguns colegas não saíram para o intervalo. Toque em um colega para conversar e descobrir o porquê.",
                    "Narrador",
                    "sala_inicio"
                );
            }
        );
    }

    const hudJogador = document.getElementById("hudJogador");
    if (hudJogador) {
        const nome = localStorage.getItem("jogadorNome") || "Visitante";
        const curso = localStorage.getItem("jogadorCurso") || "---";
        const heroi = localStorage.getItem("jogadorHeroi") || "Milly";
        hudJogador.textContent = `${nome} (${curso}) • Herói: ${heroi}`;
        AtualizarHUD();
        PreencherFalasPersonagens(heroi);
    }
});

/* =========================================
   TELA INICIAL: SELEÇÃO DE HERÓI E CADASTRO
   ========================================= */
function SelecionarHeroi(nomeHeroi) {
    HeroiSelecionado = nomeHeroi;

    const btnMilly = document.getElementById("Milly");
    const btnLucas = document.getElementById("Lucas");
    const inputHeroi = document.getElementById("heroiEscolhido");

    if (btnMilly) {
        btnMilly.classList.remove("selecionado");
        btnMilly.setAttribute("aria-pressed", "false");
    }
    if (btnLucas) {
        btnLucas.classList.remove("selecionado");
        btnLucas.setAttribute("aria-pressed", "false");
    }

    const escolhido = document.getElementById(nomeHeroi);
    if (escolhido) {
        escolhido.classList.add("selecionado");
        escolhido.setAttribute("aria-pressed", "true");
    }

    if (inputHeroi) {
        inputHeroi.value = nomeHeroi;
    }

    const falaHeroi =
        nomeHeroi === "Milly"
            ? "Olá! Eu sou a Milly. Vamos praticar a inclusão juntos!"
            : "E aí! Eu sou o Lucas. Bora ajudar nossos colegas na sala!";
    const chave = nomeHeroi === "Milly" ? "milly_selecao" : "lucas_selecao";
    NarrarTexto(falaHeroi, nomeHeroi, chave);
}

function PrepararInicio(event) {
    event.preventDefault();

    if (!HeroiSelecionado) {
        MostrarBalaoAviso(
            "Escolha seu Herói!",
            "Toque na <strong>Milly</strong> ou no <strong>Lucas</strong> lá em cima antes de começar!"
        );
        return;
    }

    const cursoSelecionado = document.querySelector('input[name="curso"]:checked');
    if (!cursoSelecionado) {
        MostrarBalaoAviso(
            "Informe seu Curso!",
            "Selecione uma das opções de curso (<strong>INFO</strong>, <strong>PRO</strong> ou <strong>DES</strong>) para continuar."
        );
        return;
    }

    const nome = document.getElementById("nomeCompleto").value.trim();
    if (!nome) {
        MostrarBalaoAviso(
            "Informe seu Nome!",
            "Toque no campo de texto e digite seu nome completo para entrar no ranking."
        );
        return;
    }

    const curso = cursoSelecionado.value;

    localStorage.setItem("jogadorNome", nome);
    localStorage.setItem("jogadorCurso", curso);
    localStorage.setItem("jogadorHeroi", HeroiSelecionado);

    IniciarTransicaoParaSala(nome, HeroiSelecionado);
}

function IniciarTransicaoParaSala(nomeJogador, heroi) {
    const telaTransicao = document.getElementById("telaTransicaoJogo");
    const tituloEl = document.getElementById("tituloTransicaoJogo");
    const textoEl = document.getElementById("textoTransicaoJogo");
    const barraEl = document.getElementById("barraProgressoJogo");

    if (!telaTransicao) {
        window.location.href = "AcademiadaInclusao.html";
        return;
    }

    if (tituloEl) {
        tituloEl.textContent = `VAMOS LÁ, ${heroi.toUpperCase()}!`;
    }
    if (textoEl) {
        textoEl.textContent = `Preparando a Sala de Aula para ${nomeJogador}...`;
    }

    telaTransicao.classList.remove("oculta");
    NarrarTexto(
        `Vamos lá, ${heroi}! Preparando a sala de aula para ${nomeJogador}. Dica de inclusão: sempre pergunte antes de ajudar e converse diretamente com o colega.`
    );

    const assetsSala = ["saladeAula.png", "CauaInicial.png", "Osana.png", "Ramirez.png", "Miqueias.png", "Maya.png"];
    let carregados = 0;
    let redirecionado = false;

    function avancarParaJogo() {
        if (redirecionado) return;
        redirecionado = true;
        if (barraEl) barraEl.style.width = "100%";
        setTimeout(() => {
            window.location.href = "AcademiadaInclusao.html";
        }, 450);
    }

    assetsSala.forEach((arquivo) => {
        const img = new Image();
        img.onload = img.onerror = () => {
            carregados++;
            if (barraEl) {
                barraEl.style.width = Math.round((carregados / assetsSala.length) * 100) + "%";
            }
            if (carregados >= assetsSala.length) {
                avancarParaJogo();
            }
        };
        img.src = arquivo;
    });

    setTimeout(avancarParaJogo, 2500);
}

function CarregarRanking() {
    const rankingSalvo = JSON.parse(localStorage.getItem("rankingAcademia")) || [];

    for (let i = 0; i < 3; i++) {
        const item = document.getElementById("top" + (i + 1));
        if (!item) continue;

        const dadosSpan = item.querySelector(".DadosAluno");
        const pontosSpan = item.querySelector(".PontosAluno");

        if (rankingSalvo[i]) {
            dadosSpan.textContent = `${rankingSalvo[i].nome} (${rankingSalvo[i].curso})`;
            pontosSpan.textContent = `${rankingSalvo[i].pontos} pts`;
        }
    }
}

/* =========================================
   DIÁLOGOS E DUBLAGEM NA SALA DE AULA
   ========================================= */
function PreencherFalasPersonagens(heroi) {
    const falaCaua = document.getElementById("falaCaua");
    const falaOsana = document.getElementById("falaOsana");
    const falaRamirez = document.getElementById("falaRamirez");
    const falaMiqueias = document.getElementById("falaMiqueias");
    const falaMaya = document.getElementById("falaMaya");

    if (falaCaua) {
        falaCaua.innerHTML = `"E aí, <span class="DestaqueHeroi">${heroi}</span>! Tá livre? O sinal do recreio já bateu, mas estou com receio de esbarrar nas carteiras porque minha bengala quebrou. Pode me guiar até a porta?"`;
    }

    if (falaOsana) {
        falaOsana.innerHTML = `"Opa, <span class="DestaqueHeroi">${heroi}</span>! Dá uma mãozinha aqui? Umas cordas enroscaram na roda da minha cadeira e ela travou!"`;
    }

    if (falaRamirez) {
        falaRamirez.innerHTML = `*Ramirez parece distraído, ele não notou sua presença*`;
    }

    if (falaMiqueias) {
        falaMiqueias.innerHTML = `"Fala, <span class="DestaqueHeroi">${heroi}</span>! Tô quase pegando 3 coroas no Clash aqui"`;
    }

    if (falaMaya) {
        falaMaya.innerHTML = `"Ah, oi <span class="DestaqueHeroi">${heroi}</span>! Esse romance está tão fofo, daqui a pouco eu saio"`;
    }
}

function MontarDialogoSimples(nomePersonagem, etapa) {
    const heroi = localStorage.getItem("jogadorHeroi") || "Milly";
    const falaEl = document.getElementById("fala" + nomePersonagem);
    const instrucaoEl = document.getElementById("instrucaoMenu" + nomePersonagem);
    const opcoesEl = document.getElementById("opcoes" + nomePersonagem);

    if (!falaEl || !instrucaoEl || !opcoesEl) return;

    etapaDialogoSimples[nomePersonagem] = etapa;

    const roteirosSimples = {
        Miqueias: {
            1: {
                fala: `"Fala, <span class="DestaqueHeroi">${heroi}</span>! Tô quase pegando 3 coroas no Clash aqui"`,
                instrucao: "O que você diz?",
                chave: "miqueias_fala1",
                opcoes: [
                    "O sinal já bateu! Ganha logo isso e vai comer mano!",
                    "Vai ficar aí o recreio todo?"
                ]
            },
            2: {
                fala: `"Tô quase ganhando, calma ai"`,
                instrucao: "Despeça-se do colega:",
                chave: "miqueias_fala2",
                opcoes: [
                    "Beleza então! Até mais tarde no intervalo, Miqueias!",
                    "Sem problemas! Bom descanso, a gente se vê depois!"
                ]
            }
        },
        Maya: {
            1: {
                fala: `"Ah, oi <span class="DestaqueHeroi">${heroi}</span>! Esse romance está tão fofo, daqui a pouco eu saio"`,
                instrucao: "O que você pergunta?",
                chave: "maya_fala1",
                opcoes: [
                    "O sinal do recreio já tocou! Não dá pra ler isso lá fora?",
                    "Ei Maya, esse livro deve estar bom mesmo! Mas você não vai comer então?"
                ]
            },
            2: {
                fala: `"O clima já está acabando, daqui a pouco eu saio."`,
                instrucao: "Despeça-se da colega:",
                chave: "maya_fala2",
                opcoes: [
                    "Combinado! Boa leitura e até mais, Maya!",
                    "Até daqui a pouco no intervalo, Maya! Tchau!"
                ]
            }
        }
    };

    const dadosEtapa = roteirosSimples[nomePersonagem]?.[etapa];
    if (!dadosEtapa) return;

    falaEl.innerHTML = dadosEtapa.fala;
    instrucaoEl.textContent = dadosEtapa.instrucao;
    opcoesEl.innerHTML = dadosEtapa.opcoes
        .map(
            (textoOpcao, index) => `
            <button type="button" onclick="AvancarDialogoSimples('${nomePersonagem}', ${etapa})" class="BalaodeFalaNormal">
                ${index + 1}. ${textoOpcao}
            </button>
        `
        )
        .join("");

    NarrarTexto(dadosEtapa.fala, nomePersonagem, dadosEtapa.chave);
}

function AvancarDialogoSimples(nomePersonagem, etapaAtual) {
    if (personagensRespondidos[nomePersonagem]) return;

    if (etapaAtual === 1) {
        MontarDialogoSimples(nomePersonagem, 2);
        return;
    }

    FecharDialogo();
    personagensRespondidos[nomePersonagem] = true;

    const botaoPersonagem = document.getElementById(nomePersonagem);
    if (botaoPersonagem) {
        botaoPersonagem.classList.add("respondido");
        botaoPersonagem.setAttribute("aria-label", `${nomePersonagem}, conversa já concluída`);
    }

    const heroi = localStorage.getItem("jogadorHeroi") || "Milly";
    const despedidas = {
        Miqueias: `<strong>Miqueias:</strong> "Obrigado por avisar, <span class="DestaqueHeroi">${heroi}</span>! Até logo!"`,
        Maya: `<strong>Maya:</strong> "Obrigada, <span class="DestaqueHeroi">${heroi}</span>! Até mais tarde!"`
    };

    MostrarBalaoAviso(
        "Até logo!",
        despedidas[nomePersonagem] || `Até mais, ${heroi}!`,
        "CONTINUAR"
    );
}

function CalcularBonusVelocidade(segundos) {
    if (segundos <= 4) return 10;
    if (segundos <= 8) return 7;
    if (segundos <= 12) return 4;
    if (segundos <= 18) return 2;
    return 0;
}

function ObterReacaoPersonagem(nomePersonagem, pontos, heroi, bonusVelocidade = 0) {
    const textoBonus =
        bonusVelocidade > 0
            ? ` (+20 pts + ${bonusVelocidade} pts bônus de velocidade!)<br><span class="DestaqueVelocidade">Que dedo veloz! +${bonusVelocidade} pts extras!</span>`
            : ` (+20 pts com bônus de ajuda!)`;

    const reacoes = {
        Caua: {
            10: `<strong>Cauã:</strong> "Valeu mesmo, <span class="DestaqueHeroi">${heroi}</span>! Me guiar desviando das carteiras com calma faz toda a diferença!"${textoBonus}`,
            "-5": `<strong>Cauã:</strong> "Ah, tudo bem, <span class="DestaqueHeroi">${heroi}</span>... vou tentar ir bem devagar com a minha bengala quebrada." (-5 pts)`,
            "-10": `<strong>Cauã:</strong> "Poxa, <span class="DestaqueHeroi">${heroi}</span>... não precisava responder assim, eu só pedi uma ajuda." (-10 pts)`
        },
        Osana: {
            10: `<strong>Osana:</strong> "Muito obrigada, <span class="DestaqueHeroi">${heroi}</span>! Perguntar antes e desenrolar as cordas da roda respeita minha autonomia!"${textoBonus}`,
            "-5": `<strong>Osana:</strong> "Ei, <span class="DestaqueHeroi">${heroi}</span>! Nunca empurre a cadeira de rodas sem pedir antes, isso pode me desequilibrar!" (-5 pts)`,
            "-10": `<strong>Osana:</strong> "Que chato ouvir isso, <span class="DestaqueHeroi">${heroi}</span>... eu tenho tanto direito de ir ao recreio quanto qualquer colega." (-10 pts)`
        },
        Ramirez: {
            10: `<strong>Ramirez:</strong> "Obrigado por tocar no meu ombro e fazer os sinais de frente, <span class="DestaqueHeroi">${heroi}</span>! Entendi direitinho que já é hora do recreio!"${textoBonus}`,
            "-5": `<strong>Ramirez:</strong> "Ai! Gritar de costas não ajuda a me fazer ouvir, <span class="DestaqueHeroi">${heroi}</span>... o ideal é falar de frente!" (-5 pts)`,
            "-10": `<strong>Ramirez:</strong> "Que pena, <span class="DestaqueHeroi">${heroi}</span>... incluir é justamente buscar formas de conversar com todos." (-10 pts)`
        }
    };

    return reacoes[nomePersonagem]?.[String(pontos)] || `Obrigado pela interação, ${heroi}!`;
}

function AbrirDialogo(nomePersonagem) {
    if (personagensRespondidos[nomePersonagem]) {
        MostrarBalaoAviso(
            "Colega já atendido!",
            "Você já conversou com este colega. Experimente bater papo com os outros alunos!"
        );
        return;
    }

    FecharDialogo();

    const heroi = localStorage.getItem("jogadorHeroi") || "Milly";
    PreencherFalasPersonagens(heroi);

    if (nomePersonagem === "Miqueias" || nomePersonagem === "Maya") {
        MontarDialogoSimples(nomePersonagem, 1);
    } else {
        TempoInicioResposta = Date.now();
        const falaAtual = document.getElementById("fala" + nomePersonagem)?.innerHTML || "";
        const chaveFala = `${nomePersonagem.toLowerCase()}_fala`;
        NarrarTexto(falaAtual, nomePersonagem, chaveFala);
    }

    const overlay = document.getElementById("overlayFoco");
    const setor = document.getElementById("setor" + nomePersonagem);
    const menu = document.getElementById("menu" + nomePersonagem);

    if (overlay && setor && menu) {
        overlay.style.display = "block";
        setor.classList.add("em-destaque");
        menu.style.display = "flex";

        setTimeout(() => {
            const primeiraOpcao = menu.querySelector(".BalaodeFalaNormal");
            if (primeiraOpcao) primeiraOpcao.focus();
        }, 60);
    }
}

function FecharDialogo() {
    const overlay = document.getElementById("overlayFoco");
    if (overlay) {
        overlay.style.display = "none";
    }

    personagens.forEach((nome) => {
        const setor = document.getElementById("setor" + nome);
        const menu = document.getElementById("menu" + nome);

        if (setor) setor.classList.remove("em-destaque");
        if (menu) menu.style.display = "none";
    });
}

function Responder(nomePersonagem, pontos) {
    if (personagensRespondidos[nomePersonagem]) return;

    const tempoDecorrido = (Date.now() - TempoInicioResposta) / 1000;
    FecharDialogo();

    if (pontos > 0) {
        const bonusVelocidade = CalcularBonusVelocidade(tempoDecorrido);
        bonusVelocidadePorPersonagem[nomePersonagem] = bonusVelocidade;
        VariacaoPontos = pontos + bonusVelocidade;
        AtualizarPontos();
        IniciarMiniGame(nomePersonagem);
        return;
    }

    personagensRespondidos[nomePersonagem] = true;
    const botaoPersonagem = document.getElementById(nomePersonagem);
    if (botaoPersonagem) {
        botaoPersonagem.classList.add("respondido");
        botaoPersonagem.setAttribute("aria-label", `${nomePersonagem}, interação já concluída`);
    }

    VariacaoPontos = pontos;
    AtualizarPontos();
    ExibirConclusaoInteracao(nomePersonagem, pontos, 0);
}

function ExibirConclusaoInteracao(nomePersonagem, pontosBase, bonusVelocidade = 0) {
    const heroi = localStorage.getItem("jogadorHeroi") || "Milly";
    const mensagemReacao = ObterReacaoPersonagem(nomePersonagem, pontosBase, heroi, bonusVelocidade);
    const todosRespondidos = personagensPontuaveis.every((nome) => personagensRespondidos[nome]);

    MostrarBalaoAviso(
        pontosBase > 0 ? "Ajuda Concluída!" : "Atenção na inclusão!",
        mensagemReacao,
        todosRespondidos ? "VER RESULTADO FINAL" : "CONTINUAR",
        () => {
            if (todosRespondidos) {
                MostrarBalaoAviso(
                    "Rodada Concluída!",
                    `Parabéns, <strong>${heroi}</strong>! Você ajudou todos os colegas da sala.<br><br>Pontuação final: <strong>${PontosTotais} pts</strong>.`,
                    "SALVAR RESULTADO",
                    () => FinalizarJogo()
                );
            }
        }
    );
}

/* =========================================
   MINI-GAMES COM SUPORTE A ACESSIBILIDADE
   ========================================= */
function IniciarMiniGame(nomePersonagem) {
    const overlay = document.getElementById("miniGameOverlay");
    const feedback = document.getElementById("feedbackMiniGame");
    const rodape = document.getElementById("rodapeMiniGame");

    if (!overlay) return;

    if (feedback) {
        feedback.textContent = "";
        feedback.className = "FeedbackMiniGame";
    }
    if (rodape) {
        rodape.innerHTML = "";
    }

    overlay.classList.add("ativo");

    if (nomePersonagem === "Caua") {
        MontarMiniGameCaua();
    } else if (nomePersonagem === "Osana") {
        MontarMiniGameOsana();
    } else if (nomePersonagem === "Ramirez") {
        MontarMiniGameRamirez();
    }
}

function ConcluirMiniGame(nomePersonagem) {
    const overlay = document.getElementById("miniGameOverlay");
    if (overlay) {
        overlay.classList.remove("ativo");
    }

    personagensRespondidos[nomePersonagem] = true;
    const botaoPersonagem = document.getElementById(nomePersonagem);
    if (botaoPersonagem) {
        botaoPersonagem.classList.add("respondido");
        botaoPersonagem.setAttribute("aria-label", `${nomePersonagem}, ajuda concluída`);
    }

    VariacaoPontos = 10;
    AtualizarPontos();

    const bonusVelocidade = bonusVelocidadePorPersonagem[nomePersonagem] || 0;
    ExibirConclusaoInteracao(nomePersonagem, 10, bonusVelocidade);
}

function MontarMiniGameCaua() {
    const titulo = document.getElementById("tituloMiniGame");
    const badge = document.getElementById("badgeProgressoMiniGame");
    const instrucao = document.getElementById("instrucaoMiniGame");
    const conteudo = document.getElementById("conteudoMiniGame");
    const feedback = document.getElementById("feedbackMiniGame");
    const rodape = document.getElementById("rodapeMiniGame");
    const heroi = localStorage.getItem("jogadorHeroi") || "Milly";

    titulo.textContent = "Guie o Cauã até a Porta";
    badge.textContent = "Trajeto";
    instrucao.innerHTML = `Desenhe com o dedo um caminho livre pelos corredores, levando o <strong>Cauã</strong> (verde) e <strong>${heroi}</strong> (amarelo) até a <strong>PORTA</strong> sem bater nas carteiras!`;

    NarrarTexto(`${titulo.textContent}. ${instrucao.innerHTML}`, "Narrador");

    conteudo.innerHTML = `<canvas id="canvasCaua" width="600" height="440" class="CanvasMiniGame" role="img" aria-label="Mapa da sala de aula com cinco carteiras e uma porta verde no topo à direita. Arraste do ponto do Cauã até a porta ou use o botão Guia Automático Acessível abaixo."></canvas>`;
    rodape.innerHTML = `
        <button type="button" id="btnLimparTrajeto" class="BotaoAcaoMiniGame">LIMPAR TRAJETO</button>
        <button type="button" id="btnGuiaAcessivelCaua" class="BotaoAcaoMiniGame acessivel">♿ GUIA AUTOMÁTICO</button>
    `;

    const canvas = document.getElementById("canvasCaua");
    const ctx = canvas.getContext("2d");

    const inicio = { x: 95, y: 375 };
    const porta = { x: 420, y: 0, w: 125, h: 42 };
    const carteiras = [
        { x: 65,  y: 105, w: 100, h: 68, erro: false },
        { x: 245, y: 105, w: 100, h: 68, erro: false },
        { x: 65,  y: 245, w: 100, h: 68, erro: false },
        { x: 245, y: 245, w: 100, h: 68, erro: false },
        { x: 425, y: 245, w: 100, h: 68, erro: false }
    ];

    let pontosTrajeto = [];
    let desenhando = false;
    let animando = false;
    let posCaua = { x: inicio.x, y: inicio.y };

    function desenharMapa() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = configA11y.altoContraste ? "#000000" : "#cbd5e1";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = configA11y.altoContraste ? "#ffff00" : "#1e293b";
        ctx.lineWidth = 12;
        ctx.strokeRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#22c55e";
        ctx.fillRect(porta.x, porta.y, porta.w, porta.h);
        ctx.strokeStyle = "#14532d";
        ctx.lineWidth = 3;
        ctx.strokeRect(porta.x, porta.y, porta.w, porta.h);

        ctx.fillStyle = "#ffffff";
        ctx.font = "800 18px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("PORTA ▲", porta.x + porta.w / 2, 27);

        carteiras.forEach((c) => {
            ctx.fillStyle = c.erro ? "#991b1b" : "#78350f";
            ctx.fillRect(c.x + 14, c.y + c.h - 4, c.w - 28, 12);

            ctx.fillStyle = c.erro ? "#ef4444" : "#b45309";
            ctx.beginPath();
            ctx.roundRect(c.x, c.y, c.w, c.h, 8);
            ctx.fill();

            ctx.strokeStyle = c.erro ? "#fecaca" : "#ffffff";
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = "#fef3c7";
            ctx.font = "700 13px Inter, sans-serif";
            ctx.fillText("Carteira", c.x + c.w / 2, c.y + c.h / 2 + 5);
        });

        if (pontosTrajeto.length > 1) {
            ctx.save();
            ctx.strokeStyle = "#f59e0b";
            ctx.lineWidth = 10;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.setLineDash([14, 10]);
            ctx.beginPath();
            ctx.moveTo(pontosTrajeto[0].x, pontosTrajeto[0].y);
            for (let i = 1; i < pontosTrajeto.length; i++) {
                ctx.lineTo(pontosTrajeto[i].x, pontosTrajeto[i].y);
            }
            ctx.stroke();
            ctx.restore();
        }

        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(posCaua.x + 34, posCaua.y + 6, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#111111";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = configA11y.altoContraste ? "#ffffff" : "#111111";
        ctx.font = "800 12px Inter, sans-serif";
        ctx.fillText(heroi, posCaua.x + 34, posCaua.y + 36);

        ctx.fillStyle = "#16a34a";
        ctx.beginPath();
        ctx.arc(posCaua.x, posCaua.y, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = configA11y.altoContraste ? "#ffff00" : "#0f172a";
        ctx.font = "800 13px Inter, sans-serif";
        ctx.fillText("Cauã", posCaua.x, posCaua.y + 34);
    }

    function obterPosicaoToque(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    function colidiuCarteira(pt) {
        const margem = 10;
        for (const c of carteiras) {
            if (
                pt.x >= c.x - margem &&
                pt.x <= c.x + c.w + margem &&
                pt.y >= c.y - margem &&
                pt.y <= c.y + c.h + margem
            ) {
                return c;
            }
        }
        return null;
    }

    function chegouNaPorta(pt) {
        return (
            pt.x >= porta.x - 10 &&
            pt.x <= porta.x + porta.w + 10 &&
            pt.y <= porta.h + 18
        );
    }

    function resetarTrajeto(mensagem = "", erro = false) {
        if (animando) return;
        pontosTrajeto = [];
        posCaua = { x: inicio.x, y: inicio.y };
        carteiras.forEach((c) => (c.erro = false));
        feedback.textContent = mensagem;
        feedback.className = erro ? "FeedbackMiniGame erro" : "FeedbackMiniGame";
        if (mensagem) NarrarTexto(mensagem);
        desenharMapa();
    }

    function animarCaminhada() {
        animando = true;
        badge.textContent = "Guiando...";
        feedback.textContent = "Caminho livre! Acompanhando o Cauã até a porta...";
        feedback.className = "FeedbackMiniGame sucesso";
        NarrarTexto(feedback.textContent);

        let indice = 0;
        function passo() {
            if (indice < pontosTrajeto.length) {
                posCaua = pontosTrajeto[indice];
                indice += 2;
                desenharMapa();
                requestAnimationFrame(passo);
            } else {
                posCaua = { x: porta.x + porta.w / 2 - 15, y: 26 };
                desenharMapa();
                badge.textContent = "Concluído!";
                setTimeout(() => ConcluirMiniGame("Caua"), 550);
            }
        }
        requestAnimationFrame(passo);
    }

    document.getElementById("btnGuiaAcessivelCaua").addEventListener("click", () => {
        if (animando) return;
        pontosTrajeto = [
            { x: 95, y: 375 },
            { x: 205, y: 375 },
            { x: 205, y: 210 },
            { x: 385, y: 210 },
            { x: 385, y: 70 },
            { x: 475, y: 26 }
        ];
        desenharMapa();
        animarCaminhada();
    });

    canvas.addEventListener("pointerdown", (e) => {
        if (animando) return;
        canvas.setPointerCapture(e.pointerId);
        const pt = obterPosicaoToque(e);
        const distInicio = Math.hypot(pt.x - inicio.x, pt.y - inicio.y);

        if (distInicio <= 75) {
            desenhando = true;
            carteiras.forEach((c) => (c.erro = false));
            pontosTrajeto = [{ x: inicio.x, y: inicio.y }, pt];
            feedback.textContent = "Continue arrastando até a PORTA lá em cima!";
            feedback.className = "FeedbackMiniGame";
            desenharMapa();
        } else {
            feedback.textContent = "Toque perto da bolinha do Cauã para começar a desenhar!";
            feedback.className = "FeedbackMiniGame erro";
            NarrarTexto(feedback.textContent);
        }
    });

    canvas.addEventListener("pointermove", (e) => {
        if (!desenhando || animando) return;
        const pt = obterPosicaoToque(e);

        const carteiraHit = colidiuCarteira(pt);
        if (carteiraHit) {
            desenhando = false;
            carteiraHit.erro = true;
            desenharMapa();
            feedback.textContent = "Ops! Encostou na carteira. Tente contornar pelo corredor!";
            feedback.className = "FeedbackMiniGame erro";
            NarrarTexto(feedback.textContent);
            setTimeout(() => resetarTrajeto("Desenhe novamente a partir do Cauã."), 900);
            return;
        }

        const ultimo = pontosTrajeto[pontosTrajeto.length - 1];
        if (!ultimo || Math.hypot(pt.x - ultimo.x, pt.y - ultimo.y) >= 6) {
            pontosTrajeto.push(pt);
            desenharMapa();
        }

        if (chegouNaPorta(pt)) {
            desenhando = false;
            animarCaminhada();
        }
    });

    canvas.addEventListener("pointerup", () => {
        if (!desenhando || animando) return;
        desenhando = false;
        const ultimo = pontosTrajeto[pontosTrajeto.length - 1];
        if (ultimo && !chegouNaPorta(ultimo)) {
            feedback.textContent = "O traço parou antes da porta! Tente levar até o retângulo verde.";
            feedback.className = "FeedbackMiniGame erro";
            NarrarTexto(feedback.textContent);
        }
    });

    document.getElementById("btnLimparTrajeto").addEventListener("click", () => {
        resetarTrajeto("Trajeto limpo! Comece a partir do Cauã.");
    });

    desenharMapa();
}

function MontarMiniGameOsana() {
    const titulo = document.getElementById("tituloMiniGame");
    const badge = document.getElementById("badgeProgressoMiniGame");
    const instrucao = document.getElementById("instrucaoMiniGame");
    const conteudo = document.getElementById("conteudoMiniGame");
    const feedback = document.getElementById("feedbackMiniGame");
    const rodape = document.getElementById("rodapeMiniGame");

    titulo.textContent = "Desenrole as Cordas da Roda";
    badge.textContent = "0 / 5 Cordas";
    instrucao.innerHTML = `Arraste cada corda para fora da roda (ou toque nos nós coloridos) para liberar a cadeira da <strong>Osana</strong>!`;

    NarrarTexto(`${titulo.textContent}. ${instrucao.innerHTML}`, "Narrador");

    conteudo.innerHTML = `<canvas id="canvasOsana" width="560" height="420" class="CanvasMiniGame" role="img" aria-label="Roda da cadeira de rodas da Osana presa por 5 cordas coloridas. Você também pode usar os botões numerados abaixo para soltar cada corda."></canvas>`;
    rodape.innerHTML = `
        <button type="button" id="btnSoltarCordaAcessivel" class="BotaoAcaoMiniGame acessivel">♿ SOLTAR PRÓXIMA CORDA</button>
    `;

    const canvas = document.getElementById("canvasOsana");
    const ctx = canvas.getContext("2d");

    const centro = { x: 280, y: 215 };
    const raioRoda = 148;
    let anguloRoda = 0;
    let concluido = false;

    const cordas = [
        { id: 1, cor: "#ef4444", angulo: -0.6,  nx: 215, ny: 135, puxada: 0, removida: false },
        { id: 2, cor: "#f59e0b", angulo: 0.5,   nx: 355, ny: 145, puxada: 0, removida: false },
        { id: 3, cor: "#ec4899", angulo: 1.5,   nx: 375, ny: 265, puxada: 0, removida: false },
        { id: 4, cor: "#38bdf8", angulo: 2.5,   nx: 245, ny: 315, puxada: 0, removida: false },
        { id: 5, cor: "#a855f7", angulo: -2.1,  nx: 175, ny: 225, puxada: 0, removida: false }
    ];

    let cordaAtiva = null;
    let inicioArrasto = { x: 0, y: 0 };

    function desenharRoda() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = configA11y.altoContraste ? "#000000" : "#0f172a";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(centro.x, centro.y);
        ctx.rotate(anguloRoda);

        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.arc(0, 0, raioRoda, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#2dd4bf";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, raioRoda - 14, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 4;
        for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (raioRoda - 16), Math.sin(a) * (raioRoda - 16));
            ctx.stroke();
        }

        ctx.fillStyle = "#9333ea";
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.restore();

        cordas.forEach((c) => {
            if (c.removida) return;

            const offsetX = Math.cos(c.angulo) * c.puxada;
            const offsetY = Math.sin(c.angulo) * c.puxada;
            const noAtualX = c.nx + offsetX;
            const noAtualY = c.ny + offsetY;

            ctx.save();
            ctx.strokeStyle = c.cor;
            ctx.lineWidth = 11;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(centro.x, centro.y);
            ctx.quadraticCurveTo(
                (centro.x + noAtualX) / 2 + 28,
                (centro.y + noAtualY) / 2 - 28,
                noAtualX,
                noAtualY
            );
            ctx.lineTo(noAtualX + Math.cos(c.angulo) * 42, noAtualY + Math.sin(c.angulo) * 42);
            ctx.stroke();

            ctx.fillStyle = c.cor;
            ctx.beginPath();
            ctx.arc(noAtualX, noAtualY, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.font = "800 16px Inter, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(c.id, noAtualX, noAtualY + 6);
            ctx.restore();
        });
    }

    function obterPosicao(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left) * (canvas.width / rect.width),
            y: (e.clientY - rect.top) * (canvas.height / rect.height)
        };
    }

    function removerCorda(c) {
        if (c.removida) return;
        c.removida = true;
        const removidas = cordas.filter((item) => item.removida).length;
        badge.textContent = `${removidas} / 5 Cordas`;
        feedback.textContent = `Corda ${c.id} desenrolada! (${removidas} de 5)`;
        feedback.className = "FeedbackMiniGame sucesso";
        NarrarTexto(feedback.textContent);
        desenharRoda();

        if (removidas === cordas.length && !concluido) {
            concluido = true;
            feedback.textContent = "Roda totalmente livre! A Osana já pode se mover!";
            NarrarTexto(feedback.textContent);
            let giros = 0;
            function girarRodaLivre() {
                anguloRoda += 0.14;
                giros++;
                desenharRoda();
                if (giros < 38) {
                    requestAnimationFrame(girarRodaLivre);
                } else {
                    ConcluirMiniGame("Osana");
                }
            }
            requestAnimationFrame(girarRodaLivre);
        }
    }

    document.getElementById("btnSoltarCordaAcessivel").addEventListener("click", () => {
        if (concluido) return;
        const proxima = cordas.find((c) => !c.removida);
        if (proxima) removerCorda(proxima);
    });

    canvas.addEventListener("pointerdown", (e) => {
        if (concluido) return;
        canvas.setPointerCapture(e.pointerId);
        const pt = obterPosicao(e);

        for (let i = cordas.length - 1; i >= 0; i--) {
            const c = cordas[i];
            if (c.removida) continue;
            if (Math.hypot(pt.x - c.nx, pt.y - c.ny) <= 42) {
                cordaAtiva = c;
                inicioArrasto = pt;
                break;
            }
        }
    });

    canvas.addEventListener("pointermove", (e) => {
        if (!cordaAtiva || concluido) return;
        const pt = obterPosicao(e);
        const dist = Math.hypot(pt.x - inicioArrasto.x, pt.y - inicioArrasto.y);
        cordaAtiva.puxada = Math.min(70, dist);
        desenharRoda();

        if (dist >= 55) {
            const alvo = cordaAtiva;
            cordaAtiva = null;
            removerCorda(alvo);
        }
    });

    canvas.addEventListener("pointerup", () => {
        if (!cordaAtiva || concluido) return;
        const alvo = cordaAtiva;
        cordaAtiva = null;
        removerCorda(alvo);
    });

    desenharRoda();
}

function MontarMiniGameRamirez() {
    const titulo = document.getElementById("tituloMiniGame");
    const badge = document.getElementById("badgeProgressoMiniGame");
    const instrucao = document.getElementById("instrucaoMiniGame");
    const conteudo = document.getElementById("conteudoMiniGame");
    const feedback = document.getElementById("feedbackMiniGame");
    const rodape = document.getElementById("rodapeMiniGame");

    titulo.textContent = "Comunique-se com Sinais";

    const etapas = [
        {
            progresso: "Etapa 1 / 2",
            pergunta: "Você tocou no ombro do Ramirez e ele olhou para você. Qual sinal de mão você faz primeiro para cumprimentá-lo?",
            opcoes: [
                {
                    texto: "Acenar com a mão aberta sorrindo (Oi / Tudo bem?)",
                    correta: true,
                    dica: "Perfeito! Um aceno claro e acolhedor inicia bem a conversa.",
                    svg: `<svg aria-hidden="true" viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="52" fill="#dbeafe"/>
                            <path d="M42 78 V42 a6 6 0 0 1 12 0 v20 V34 a6 6 0 0 1 12 0 v28 V38 a6 6 0 0 1 12 0 v26 V48 a6 6 0 0 1 11 0 v28 c0 16-11 26-26 26 H52 c-10 0-17-7-19-16 l-5-16 a6 6 0 0 1 11-4 l3 12z" fill="#fbbf24" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
                            <path d="M22 36 Q16 48 22 60 M98 36 Q104 48 98 60" fill="none" stroke="#2563eb" stroke-width="4" stroke-linecap="round"/>
                          </svg>`
                },
                {
                    texto: "Apontar o dedo indicador na cara dele",
                    correta: false,
                    dica: "Apontar o dedo diretamente no rosto pode parecer agressivo. Tente outro sinal!",
                    svg: `<svg aria-hidden="true" viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="52" fill="#fee2e2"/>
                            <path d="M52 65 V26 a7 7 0 0 1 14 0 v39 h14 a8 8 0 0 1 8 8 v14 c0 13-10 21-24 21 H52 c-12 0-20-8-20-20 V72 a8 8 0 0 1 8-8 z" fill="#f87171" stroke="#1e293b" stroke-width="4"/>
                          </svg>`
                },
                {
                    texto: "Fazer sinal de 'Pare' com a mão rígida",
                    correta: false,
                    dica: "Esse gesto indica para ele parar, não é um cumprimento. Tente novamente!",
                    svg: `<svg aria-hidden="true" viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="52" fill="#fef3c7"/>
                            <rect x="38" y="34" width="44" height="54" rx="14" fill="#fb923c" stroke="#1e293b" stroke-width="4"/>
                            <line x1="30" y1="30" x2="90" y2="90" stroke="#dc2626" stroke-width="6" stroke-linecap="round"/>
                          </svg>`
                }
            ]
        },
        {
            progresso: "Etapa 2 / 2",
            pergunta: "Ótimo! Agora o Ramirez está atento. Qual gesto você faz para avisar que é hora do recreio e convidá-lo para sair?",
            opcoes: [
                {
                    texto: "Mãos juntas ao lado do rosto (Sinal de Dormir)",
                    correta: false,
                    dica: "Esse sinal significa dormir/descansar, não hora do recreio!",
                    svg: `<svg aria-hidden="true" viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="52" fill="#e0e7ff"/>
                            <path d="M44 42 c10-8 24-4 30 8 l8 24 c3 9-3 18-12 20 l-16 3 c-9 2-18-4-20-13 l-6-22 c-2-9 5-16 16-20z" fill="#a5b4fc" stroke="#1e293b" stroke-width="4"/>
                            <text x="76" y="38" font-size="18" font-weight="800" fill="#312e81">Zzz</text>
                          </svg>`
                },
                {
                    texto: "Sinal de 'Vamos / Recreio' (chamar para frente e apontar a porta)",
                    correta: true,
                    dica: "Excelente! O Ramirez entendeu perfeitamente o convite para o recreio!",
                    svg: `<svg aria-hidden="true" viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="52" fill="#dcfce7"/>
                            <path d="M32 72 c0-14 10-24 24-24 h22 l-8-10 a6 6 0 0 1 9-8 l20 22 a6 6 0 0 1 0 8 L79 82 a6 6 0 0 1-9-8 l8-10 H56 c-6 0-10 4-10 10 v14 a7 7 0 0 1-14 0 z" fill="#4ade80" stroke="#14532d" stroke-width="4" stroke-linejoin="round"/>
                          </svg>`
                },
                {
                    texto: "Polegar para baixo (Sinal de Negativo)",
                    correta: false,
                    dica: "Polegar para baixo significa 'não'. Escolha o sinal que convida para o recreio!",
                    svg: `<svg aria-hidden="true" viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="52" fill="#fee2e2"/>
                            <path d="M54 56 v34 a7 7 0 0 0 14 0 V56 h12 a8 8 0 0 0 8-8 V34 c0-12-10-20-23-20 H52 c-11 0-19 8-19 19 v15 a8 8 0 0 0 8 8 z" fill="#f87171" stroke="#1e293b" stroke-width="4"/>
                          </svg>`
                }
            ]
        }
    ];

    let etapaAtual = 0;
    let bloqueado = false;

    function renderizarEtapa() {
        const dados = etapas[etapaAtual];
        bloqueado = false;
        badge.textContent = dados.progresso;
        instrucao.textContent = dados.pergunta;
        feedback.textContent = "";
        feedback.className = "FeedbackMiniGame";

        conteudo.innerHTML = `
            <div class="GradeSinais">
                ${dados.opcoes
                    .map(
                        (op, idx) => `
                    <button type="button" class="CardSinal" data-indice="${idx}">
                        ${op.svg}
                        <span class="TituloCardSinal">Opção ${idx + 1}: ${op.texto}</span>
                    </button>
                `
                    )
                    .join("")}
            </div>
        `;

        rodape.innerHTML = `
            <button type="button" id="btnOuvirOpcoesSinais" class="BotaoAcaoMiniGame acessivel">🔊 OUVIR PERGUNTA E OPÇÕES</button>
        `;

        const textoCompletoEtapa = `${dados.pergunta}. Opção 1: ${dados.opcoes[0].texto}. Opção 2: ${dados.opcoes[1].texto}. Opção 3: ${dados.opcoes[2].texto}.`;
        NarrarTexto(textoCompletoEtapa, "Narrador");

        document.getElementById("btnOuvirOpcoesSinais").addEventListener("click", () => {
            NarrarTexto(textoCompletoEtapa, "Narrador");
        });

        conteudo.querySelectorAll(".CardSinal").forEach((card) => {
            card.addEventListener("click", () => {
                if (bloqueado) return;
                const idx = Number(card.getAttribute("data-indice"));
                const opcao = dados.opcoes[idx];

                if (opcao.correta) {
                    bloqueado = true;
                    card.classList.add("correto");
                    feedback.textContent = opcao.dica;
                    feedback.className = "FeedbackMiniGame sucesso";
                    NarrarTexto(opcao.dica, "Narrador");

                    setTimeout(() => {
                        etapaAtual++;
                        if (etapaAtual < etapas.length) {
                            renderizarEtapa();
                        } else {
                            ConcluirMiniGame("Ramirez");
                        }
                    }, 1200);
                } else {
                    card.classList.remove("errado");
                    void card.offsetWidth;
                    card.classList.add("errado");
                    feedback.textContent = opcao.dica;
                    feedback.className = "FeedbackMiniGame erro";
                    NarrarTexto(opcao.dica, "Narrador");
                }
            });
        });
    }

    renderizarEtapa();
}

/* =========================================
   PONTUAÇÃO E FINALIZAÇÃO
   ========================================= */
function AtualizarPontos() {
    PontosTotais = Number(PontosTotais) + VariacaoPontos;
    VariacaoPontos = 0;
    AtualizarHUD();
}

function AtualizarHUD() {
    const hudPontos = document.getElementById("hudPontos");
    if (hudPontos) {
        hudPontos.textContent = `Pontos: ${PontosTotais}`;
    }
}

function ConfirmarFinalizacao() {
    MostrarBalaoAviso(
        "Finalizar Rodada?",
        `Sua pontuação atual é de <strong>${PontosTotais} pts</strong>. Deseja encerrar agora e salvar no ranking?`,
        "FINALIZAR",
        () => FinalizarJogo(),
        true
    );
}

function FinalizarJogo() {
    const nome = localStorage.getItem("jogadorNome") || "Visitante";
    const curso = localStorage.getItem("jogadorCurso") || "GERAL";

    const rankingSalvo = JSON.parse(localStorage.getItem("rankingAcademia")) || [];
    rankingSalvo.push({
        nome: nome,
        curso: curso,
        pontos: PontosTotais
    });

    rankingSalvo.sort((a, b) => b.pontos - a.pontos);
    localStorage.setItem("rankingAcademia", JSON.stringify(rankingSalvo.slice(0, 3)));

    window.location.href = "index.html";
}

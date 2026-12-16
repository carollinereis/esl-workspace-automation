const GEMINI_API_KEY = 'COLE_SUA_CHAVE_AQUI';

// Níveis específicos por aluno (padrão: INTERMEDIARIO)
const NIVEIS_ALUNOS = {
  'Daniel': 'A1',
  'Murilo': 'B2'
};

function onOpen() {
  DocumentApp.getUi()
    .createMenu('✨ Automação Aula')
    .addItem('1. Gerar Quiz de Vocabulário (Forms)', 'criarExercicioDaAbaAtiva')
    .addItem('2. Gerar Exercício de Gramática (Forms)', 'criarExercicioGramaticaDaAbaAtiva')
    .addToUi();
}

// ============================================================================
// MÓDULO 01: GERADOR DE QUIZ DE VOCABULÁRIO
// ============================================================================
function criarExercicioDaAbaAtiva() {
  const ui = DocumentApp.getUi();
  const doc = DocumentApp.getActiveDocument();

  const abaAtiva = doc.getActiveTab();
  const nomeAluno = abaAtiva.getTitle().trim();
  const nivelAluno = NIVEIS_ALUNOS[nomeAluno] || 'INTERMEDIARIO';
  const body = abaAtiva.asDocumentTab().getBody();

  const textoCompleto = body.getText();
  const partes = textoCompleto.split('---');
  const vocabulario = partes.at(0).trim();

  if (!vocabulario) {
    ui.alert(`Nenhuma palavra encontrada acima de "---" na aba "${nomeAluno}".`);
    return;
  }

  const idTurma = buscarIdTurmaPorNome(nomeAluno);
  if (!idTurma) {
    ui.alert(`Não encontrei nenhuma turma ativa no Classroom chamada "${nomeAluno}".`);
    return;
  }

  const questoes = gerarQuestoesComGemini(vocabulario, nivelAluno);

  const dataHoje = new Date().toLocaleDateString('pt-BR');
  const titulo = `Vocabulary Practice (${nomeAluno} - ${nivelAluno}) - ${dataHoje}`;
  const form = FormApp.create(titulo);
  form.setIsQuiz(true);

  questoes.forEach((q, index) => {
    const item = form.addMultipleChoiceItem();
    item.setTitle(`${index + 1}. ${q.pergunta}`);
    item.setPoints(1);
    const opcoes = q.opcoes.map(opt => item.createChoice(opt, opt === q.correta));
    item.setChoices(opcoes);
  });

  const atividade = {
    title: titulo,
    description: 'Complete the vocabulary quiz based on our last class.',
    materials: [{ link: { url: form.getPublishedUrl() } }],
    workType: 'ASSIGNMENT',
    state: 'PUBLISHED'
  };
  Classroom.Courses.CourseWork.create(atividade, idTurma);

  body.insertParagraph(0, '---');
  ui.alert(`Sucesso! Exercício nível ${nivelAluno} enviado para "${nomeAluno}".`);
}

function buscarIdTurmaPorNome(nomeProcurado) {
  const response = Classroom.Courses.list({ courseStates: ['ACTIVE'] });
  const turmas = response.courses || [];
  const turmaEncontrada = turmas.find(
    t => t.name.trim().toLowerCase() === nomeProcurado.toLowerCase()
  );
  return turmaEncontrada ? turmaEncontrada.id : null;
}

function gerarQuestoesComGemini(palavras, nivel) {
  const subdominio = 'generativelanguage.';
  const dominio = 'googleapis.com';
  const caminho = '/v1beta/models/gemini-3.5-flash-lite:generateContent';
  const url = 'https://' + subdominio + dominio + caminho;

  let regraNivel = '';
  if (nivel === 'A1') {
    regraNivel = `Nível do aluno: A1 (Iniciante absoluto). Escreva os enunciados em PORTUGUÊS claro e simples, mantendo apenas as palavras-alvo e alternativas em inglês.`;
  } else if (nivel === 'B2') {
    regraNivel = `Nível do aluno: B2 (Upper-Intermediate). Escreva tudo 100% em INGLÊS natural, sem português, com definições sofisticadas e nuances de uso.`;
  } else {
    regraNivel = `Nível do aluno: B1 (Intermediário). Escreva tudo 100% em INGLÊS claro e acessível, sem tradução para o português.`;
  }

  const prompt = `Você é um professor de inglês especialista em níveis CEFR. Crie questões de múltipla escolha (4 alternativas cada) para praticar este vocabulário: ${palavras}. Siga rigorosamente estas diretrizes de nível: ${regraNivel} Responda APENAS com um JSON válido neste formato exato, sem crases ou texto extra: [{"pergunta": "Exemplo de pergunta", "opcoes": ["opcao 1", "opcao 2", "opcao 3", "opcao 4"], "correta": "opcao 1"}]`;

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' }
  };

  const options = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': GEMINI_API_KEY },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  let response;
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    response = UrlFetchApp.fetch(url, options);
    if (response.getResponseCode() === 200) break;
    Utilities.sleep(3000);
  }

  if (response.getResponseCode() !== 200) {
    throw new Error('Falha ao comunicar com o Gemini: ' + response.getContentText());
  }

  const json = JSON.parse(response.getContentText());
  const textoResposta = json.candidates.at(0).content.parts.at(0).text;
  return JSON.parse(textoResposta);
}

// ============================================================================
// MÓDULO 02: GERADOR DE EXERCÍCIOS DE GRAMÁTICA (DOCS -> GEMINI -> FORMS -> CLASSROOM)
// ============================================================================
function criarExercicioGramaticaDaAbaAtiva() {
  const ui = DocumentApp.getUi();
  const doc = DocumentApp.getActiveDocument();

  const abaAtiva = doc.getActiveTab();
  const nomeAluno = abaAtiva.getTitle().trim();
  const nivelAluno = NIVEIS_ALUNOS[nomeAluno] || 'INTERMEDIARIO';
  const body = abaAtiva.asDocumentTab().getBody();

  const textoCompleto = body.getText();
  const partes = textoCompleto.split('---');
  const comando = (partes[0] || '').trim();

  if (!comando.toLowerCase().startsWith('gramatica:') && !comando.toLowerCase().startsWith('gramática:')) {
    ui.alert('Escreva acima de "---" no padrão:\nGRAMATICA: Present Perfect vs Past Simple | Contexto: trabalho | Qtd: 8');
    return;
  }

  const semPrefixo = comando.replace(/^gram[aá]tica:\s*/i, '').trim();
  const pedacos = semPrefixo.split('|');
  const topicoGramatica = (pedacos[0] || '').trim();

  let contexto = 'situações reais do dia a dia';
  let qtdQuestoes = 8;

  for (let i = 1; i < pedacos.length; i++) {
    const item = pedacos[i].trim();
    if (/^contexto:/i.test(item)) {
      contexto = item.replace(/^contexto:/i, '').trim() || contexto;
    } else if (/^qtd:/i.test(item)) {
      const numero = parseInt(item.replace(/^qtd:/i, '').trim(), 10);
      if (numero >= 3 && numero <= 20) qtdQuestoes = numero;
    }
  }

  const idTurma = buscarIdTurmaPorNome(nomeAluno);
  if (!idTurma) {
    ui.alert(`Não encontrei nenhuma turma ativa no Classroom chamada "${nomeAluno}".`);
    return;
  }

  const questoes = gerarQuestoesGramaticaGemini(topicoGramatica, nivelAluno, contexto, qtdQuestoes);

  const dataHoje = new Date().toLocaleDateString('pt-BR');
  const titulo = `Grammar Practice: ${topicoGramatica} (${nomeAluno} - ${nivelAluno}) - ${dataHoje}`;
  const form = FormApp.create(titulo);
  form.setIsQuiz(true);

  questoes.forEach((q, index) => {
    const item = form.addMultipleChoiceItem();
    item.setTitle(`${index + 1}. ${q.pergunta}`);
    item.setPoints(1);
    const opcoes = q.opcoes.map(opt => item.createChoice(opt, opt === q.correta));
    item.setChoices(opcoes);

    if (q.explicacao) {
      const feedback = FormApp.createFeedback().setText(q.explicacao).build();
      item.setFeedbackForIncorrect(feedback);
      item.setFeedbackForCorrect(feedback);
    }
  });

  const atividade = {
    title: titulo,
    description: `Grammar practice on "${topicoGramatica}" (${contexto}). Check the feedback after submitting!`,
    materials: [{ link: { url: form.getPublishedUrl() } }],
    workType: 'ASSIGNMENT',
    state: 'PUBLISHED'
  };
  Classroom.Courses.CourseWork.create(atividade, idTurma);

  body.insertParagraph(0, '---');
  ui.alert(`Sucesso! ${questoes.length} questões de "${topicoGramatica}" (${nivelAluno}) enviadas para "${nomeAluno}".`);
}

function gerarQuestoesGramaticaGemini(topico, nivel, contexto, qtd) {
  const subdominio = 'generativelanguage.';
  const dominio = 'googleapis.com';
  const caminho = '/v1beta/models/gemini-3.5-flash-lite:generateContent';
  const url = 'https://' + subdominio + dominio + caminho;

  let regraNivel = '';
  if (nivel === 'A1') {
    regraNivel = 'Nível A1 (Iniciante). Escreva enunciados e o campo "explicacao" em PORTUGUÊS leve, gentil e bem explícito. Use frases curtas em inglês nas alternativas e exemplos.';
  } else if (nivel === 'B2') {
    regraNivel = 'Nível B2 (Upper-Intermediate). Escreva tudo 100% em INGLÊS natural, incluindo o campo "explicacao" (tom leve, gentil e direto). Inclua nuances de uso real e contrações comuns.';
  } else {
    regraNivel = 'Nível B1 (Intermediário). Escreva tudo 100% em INGLÊS claro e cotidiano, incluindo o campo "explicacao" (tom leve, gentil e fácil de entender).';
  }

  const prompt = `Você é um professor particular de inglês acolhedor e prático. Crie exatamente ${qtd} questões de múltipla escolha (4 alternativas cada) para praticar este tópico gramatical: "${topico}".
  Contexto das frases: ${contexto}.
  ${regraNivel}

  Varie os formatos entre:
  1. Completar diálogos curtos e naturais do dia a dia (ex: A: "..." / B: "...").
  2. Escolher a frase gramaticalmente correta e mais natural.
  3. Identificar qual opção corrige um erro típico de brasileiros nesse tópico.

  Para cada questão, inclua também "explicacao" explicando de forma leve, gentil e explícita por que a resposta correta funciona. Garanta que o texto de "correta" seja 100% idêntico a uma das strings dentro de "opcoes".

  Responda APENAS com um JSON válido neste formato exato, sem crases ou texto extra:
  [{"pergunta": "A: Have you ever ___ to Curitiba? B: Yes, I went there last year.", "opcoes": ["been", "went", "go", "going"], "correta": "been", "explicacao": "Usamos 'been' com 'Have you ever' para falar de experiências de vida sem data definida."}]`;

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' }
  };

  const options = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': GEMINI_API_KEY },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  let response;
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    response = UrlFetchApp.fetch(url, options);
    if (response.getResponseCode() === 200) break;
    Utilities.sleep(3000);
  }

  const textoBruto = response.getContentText();
  if (response.getResponseCode() !== 200) {
    throw new Error('Erro HTTP ' + response.getResponseCode() + ': ' + textoBruto);
  }

  const json = JSON.parse(textoBruto);
  if (!json.candidates || !json.candidates[0] || !json.candidates[0].content || !json.candidates[0].content.parts) {
    throw new Error('Resposta sem texto do Gemini: ' + textoBruto);
  }

  const textoResposta = json.candidates[0].content.parts[0].text;
  return JSON.parse(textoResposta);
}

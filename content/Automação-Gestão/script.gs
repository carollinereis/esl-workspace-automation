const CHAVE_PIX = 'SUA_CHAVE_PIX_AQUI';
const NOME_TITULAR_PIX = 'Seu Nome';
const LIMITE_AVISO_RENOVACAO = 2; // Avisa quando restarem 2 aulas ou menos

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('✨ Gestão Aulas')
    .addItem('1. Atualizar aulas pela Agenda', 'atualizarPacotesPelaAgenda')
    .addItem('2. Enviar aviso para a linha selecionada', 'enviarAvisoLinhaSelecionada')
    .addItem('3. Enviar avisos em lote (restantes <= 2)', 'enviarAvisosRenovacao')
    .addItem('4. Renovar pacote da linha selecionada', 'renovarPacoteLinhaSelecionada')
    .addToUi();
}

// 1. Lê eventos já encerrados na Google Agenda desde a última sincronização
function atualizarPacotesPelaAgenda() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets().shift();
  const ultimaLinha = sheet.getLastRow();

  if (ultimaLinha < 2) {
    ui.alert('Cadastre pelo menos um aluno a partir da linha 2.');
    return;
  }

  const agora = new Date();
  const calendario = CalendarApp.getDefaultCalendar();
  const dados = sheet.getRange(2, 1, ultimaLinha - 1, 7).getValues();
  let totalDescontado = 0;

  dados.forEach((linha, indice) => {
    const nomeAluno = String(linha.at(0) || '').trim();
    if (!nomeAluno) return;

    const pacoteTotal = Number(linha.at(2)) || 0;
    let aulasFeitas = Number(linha.at(3)) || 0;
    const ultimaSyncRaw = linha.at(5);

    // Na primeira vez sem data, olha os últimos 7 dias
    const inicioBusca = ultimaSyncRaw instanceof Date
      ? ultimaSyncRaw
      : new Date(agora.getTime() - 7 * 24 * 60 * 60 * 1000);

    const eventos = calendario.getEvents(inicioBusca, agora, { search: nomeAluno });
    const aulasConcluidas = eventos.filter(ev => {
      const titulo = ev.getTitle().toLowerCase();
      const terminou = ev.getEndTime() <= agora && ev.getEndTime() > inicioBusca;
      return terminou && titulo.includes(nomeAluno.toLowerCase());
    });

    aulasFeitas += aulasConcluidas.length;
    totalDescontado += aulasConcluidas.length;

    const restantes = Math.max(0, pacoteTotal - aulasFeitas);
    const numeroLinha = indice + 2;

    sheet.getRange(numeroLinha, 4).setValue(aulasFeitas);
    sheet.getRange(numeroLinha, 5).setValue(restantes);
    sheet.getRange(numeroLinha, 6).setValue(agora);
  });

  ui.alert(`Sincronização concluída! ${totalDescontado} aula(s) descontada(s) pela Agenda.`);
}

// 2. Envia e-mail leve de renovação apenas para quem está com poucas aulas e ainda não foi avisado
function enviarAvisosRenovacao() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets().shift();
  const ultimaLinha = sheet.getLastRow();

  if (ultimaLinha < 2) return;

  const dados = sheet.getRange(2, 1, ultimaLinha - 1, 7).getValues();
  const seuEmail = Session.getActiveUser().getEmail();
  let enviados = 0;

  dados.forEach((linha, indice) => {
    const nomeAluno = String(linha.at(0) || '').trim();
    const emailAluno = String(linha.at(1) || '').trim();
    const pacoteTotal = Number(linha.at(2)) || 0;
    const aulasFeitas = Number(linha.at(3)) || 0;
    const restantes = Math.max(0, pacoteTotal - aulasFeitas);
    const avisoEnviado = String(linha.at(6) || '').trim();

    if (!nomeAluno || !emailAluno) return;
    if (restantes > LIMITE_AVISO_RENOVACAO || avisoEnviado === 'SIM') return;

    const assunto = `Renovação do seu pacote de aulas de inglês (${restantes} restante(s))`;
    const corpo =
      `Oi, ${nomeAluno}! Tudo bem?\n\n` +
      `Passando só para avisar com calma que restam ${restantes} aula(s) no seu pacote atual de ${pacoteTotal} aulas.\n\n` +
      `Quando quiser renovar para mantermos nossos horários certinhos, segue a chave Pix:\n` +
      `Chave Pix: ${CHAVE_PIX}\n` +
      `Titular: ${NOME_TITULAR_PIX}\n\n` +
      `Qualquer dúvida ou ajuste de horário, é só me chamar!`;

    GmailApp.sendEmail(emailAluno, assunto, corpo, { bcc: seuEmail });
    sheet.getRange(indice + 2, 7).setValue('SIM');
    enviados++;
  });

  ui.alert(`${enviados} aviso(s) de renovação enviado(s).`);
}

// 3. Zera as aulas feitas e libera novo aviso quando o aluno renovar o pacote
function renovarPacoteLinhaSelecionada() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const linha = sheet.getActiveRange().getRow();

  if (linha < 2) {
    ui.alert('Clique primeiro na linha do aluno (a partir da linha 2).');
    return;
  }

  const nomeAluno = String(sheet.getRange(linha, 1).getValue() || '').trim();
  const pacoteTotal = Number(sheet.getRange(linha, 3).getValue()) || 0;

  sheet.getRange(linha, 4).setValue(0);
  sheet.getRange(linha, 5).setValue(pacoteTotal);
  sheet.getRange(linha, 6).setValue(new Date());
  sheet.getRange(linha, 7).setValue('');

  ui.alert(`Pacote de ${nomeAluno} renovado (${pacoteTotal} aulas disponíveis).`);
}

function enviarAvisoLinhaSelecionada() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const linha = sheet.getActiveRange().getRow();

  if (linha < 2) {
    ui.alert('Clique primeiro na linha do aluno (a partir da linha 2).');
    return;
  }

  const valores = sheet.getRange(linha, 1, 1, 7).getValues().at(0);
  const nomeAluno = String(valores.at(0) || '').trim();
  const emailAluno = String(valores.at(1) || '').trim();
  const pacoteTotal = Number(valores.at(2)) || 0;
  const aulasFeitas = Number(valores.at(3)) || 0;
  const restantes = Math.max(0, pacoteTotal - aulasFeitas);

  if (!nomeAluno || !emailAluno || pacoteTotal <= 0) {
    ui.alert('Preencha Aluno, Email e Pacote Total nessa linha antes de enviar.');
    return;
  }

  const seuEmail = Session.getActiveUser().getEmail();
  const assunto = `Renovação do seu pacote de aulas de inglês (${restantes} restante(s))`;
  const corpo =
    `Oi, ${nomeAluno}! Tudo bem?\n\n` +
    `Passando só para avisar com calma que restam ${restantes} aula(s) no seu pacote atual de ${pacoteTotal} aulas.\n\n` +
    `Quando quiser renovar para mantermos nossos horários certinhos, segue a chave Pix:\n` +
    `Chave Pix: ${CHAVE_PIX}\n` +
    `Titular: ${NOME_TITULAR_PIX}\n\n` +
    `Qualquer dúvida ou ajuste de horário, é só me chamar!`;

  GmailApp.sendEmail(emailAluno, assunto, corpo, { bcc: seuEmail });
  sheet.getRange(linha, 7).setValue('SIM');
  ui.alert(`Aviso enviado apenas para ${nomeAluno}.`);
}
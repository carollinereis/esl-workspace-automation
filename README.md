# ✨ Automação de Aulas de Inglês com Google Workspace + Gemini

Ecossistema de automações desenvolvido em **Google Apps Script** integrado à **API do Gemini** (`gemini-3.5-flash-lite`) para automatizar tarefas pedagógicas e operacionais de aulas particulares de inglês usando **Docs, Forms, Sheets, Agenda, Gmail e Classroom**.

---

## Módulos Implementados

| Módulo | Onde roda | Fluxo |
| :--- | :--- | :--- |
| **1. Quiz de Vocabulário** | Google Docs (`script.js`) | `Docs (Abas)` → `Gemini (CEFR)` → `Forms` → `Classroom` |
| **2. Exercícios de Gramática** | Google Docs (`script.js`) | `Docs (Abas)` → `Gemini (CEFR)` → `Forms + feedback` → `Classroom` |
| **3. Gestão Operacional e Pacotes** | Google Sheets (menu manual) | `Agenda` → `Sheets` → `Gmail (aviso de renovação + Pix)` |

---

## Nivelamento CEFR Automático
O mapa `NIVEIS_ALUNOS` adapta idioma, complexidade e tom das respostas usando o nome da aba ativa no Google Docs:
* **`A1` (Iniciante):** Enunciados e explicações em português claro, leve e explícito, mantendo exemplos e alternativas em inglês.
* **`INTERMEDIARIO` (padrão / B1):** Conteúdo 100% em inglês acessível, com definições diretas e foco em contexto cotidiano (sem tradução direta).
* **`B2` (Upper-Intermediate):** Conteúdo 100% em inglês natural, com nuances de uso, contrações comuns e expressões do dia a dia.

---

## Pré-requisitos
* **Conta Google pessoal (`@gmail.com`):** Recomendada no lugar de contas institucionais/educacionais para evitar bloqueios administrativos na API do Classroom.
* **Chave de API do Google AI Studio:** Gerada gratuitamente em `https://google.com` (usada apenas nos Módulos 1 e 2; o Módulo 3 não utiliza API externa).
* **Turmas no Google Classroom:** Uma turma ativa por aluno, com o mesmo nome da aba correspondente no Google Docs.
* **Eventos na Google Agenda:** O nome cadastrado na coluna `Aluno` da planilha precisa aparecer no título do evento da aula na Agenda.

---

## Passo a Passo de Configuração

### 1. Gerar a Chave de API do Gemini (Módulos 1 e 2)
1. Acesse `https://google.com` com a mesma conta `@gmail.com` onde estão seus arquivos e turmas.
2. Clique em **Create API key** > **Create API key in new project**.
3. Copie a chave gerada (começa com `AQ.` ou `AIza`).

> **Segurança:** Nunca suba sua chave de API real nem sua chave Pix real para repositórios públicos no GitHub. Mantenha os placeholders `'COLE_SUA_CHAVE_AQUI'` e `'SUA_CHAVE_PIX_AQUI'` nos arquivos versionados.

### 2. Preparar o Google Docs e o Script Pedagógico (Módulos 1 e 2)
1. Crie um documento no Google Docs (ex: `Vocabulário Alunos`).
2. Na barra lateral esquerda, crie uma **Aba (Document Tab)** para cada aluno com o **nome exato da turma** dele no Google Classroom.
3. Dentro de cada aba, deixe uma linha divisória com três traços: `---`.
4. No menu superior do Docs, acesse **Extensões > Apps Script**, cole o código de `script.js` em um único arquivo `.gs` e preencha `GEMINI_API_KEY` e `NIVEIS_ALUNOS`.
5. No menu lateral esquerdo do editor, clique em **Serviços (`+`)**, selecione **Google Classroom API** e clique em **Adicionar**.
6. Salve (`Ctrl + S`), recarregue o Google Docs (`F5`) e aceite as permissões na primeira execução (**Continuar > Avançado > Acessar projeto (não seguro) > Permitir**).

### 3. Preparar a Planilha de Gestão de Pacotes (Módulo 3)
1. Crie uma planilha no Google Sheets (ex: `Gestão de Pacotes - Aulas de Inglês`) com estes cabeçalhos na linha 1 (colunas `A` até `G`):
   `Aluno` | `Email` | `Pacote Total` | `Aulas Feitas` | `Restantes` | `Ultima Sincronizacao` | `Aviso Enviado`
2. Cadastre seus alunos da linha 2 em diante preenchendo `Aluno`, `Email`, `Pacote Total` e `Aulas Feitas`.
3. Na planilha, acesse **Extensões > Apps Script**, cole o script de gestão e preencha `CHAVE_PIX` e `NOME_TITULAR_PIX` (não requer chave de API).
4. Salve (`Ctrl + S`), recarregue a planilha (`F5`) e autorize o acesso a Planilhas, Agenda e Gmail na primeira execução.

---

## Guia de Uso no Dia a Dia

Os **Módulos 1 e 2** ficam no Google Docs, no menu **✨ Automação Aula**, lendo apenas o que está **acima da primeira linha `---`** na aba ativa:

* **1. Gerar Quiz de Vocabulário (Forms):** Cole até **20 palavras/expressões** (divida listas maiores em blocos com `---`) e clique na opção `1.` do menu. As questões saem numeradas (`1.`, `2.`, ...) em modo Teste no Classroom.
* **2. Gerar Exercício de Gramática (Forms):** Escreva:
  `GRAMATICA: Present Perfect vs Past Simple | Contexto: viagens | Qtd: 8`
  Clique na opção `2.` do menu (`Contexto` e `Qtd` de 3 a 20 são opcionais). Cada questão já inclui explicação automática no feedback do Forms.

O **Módulo 3** fica na planilha do Google Sheets, no menu manual **✨ Gestão Aulas**:

* **1. Atualizar aulas pela Agenda:** Conta apenas eventos já encerrados desde `Ultima Sincronizacao`, evitando descontar a mesma aula em dobro.
* **2. Enviar aviso para a linha selecionada:** Envia o e-mail de renovação com chave Pix (e cópia oculta `bcc` para você) apenas para o aluno da linha clicada.
* **3. Enviar avisos em lote (restantes <= 2):** Dispara o aviso para quem estiver com 2 aulas ou menos e ainda não tiver `SIM` em `Aviso Enviado` (mantenha a trava `if (pacoteTotal <= 0) return;` para ignorar linhas sem pacote preenchido).
* **4. Renovar pacote da linha selecionada:** Zera `Aulas Feitas`, restaura `Restantes` para `Pacote Total` e limpa `Aviso Enviado`.

---

## Solução de Problemas Comuns
* **Erro 404 (Modelo indisponível ou URL incompleta):** Confira se a URL completa aponta para `https://googleapis.com` e se não há chaves `{}` fechando funções antes da hora.
* **Erro 503 (High Demand):** Pico temporário nos servidores da API. O código tenta novamente até 3 vezes com intervalo de 3 segundos; se persistir, aguarde 1 minuto e rode de novo.
* **Turma não encontrada:** Confira se o nome da aba no Google Docs está escrito exatamente igual ao nome da turma ativa no Google Classroom.
* **Aula não descontada na planilha:** Verifique se o texto da coluna `Aluno` aparece no título do evento da Google Agenda e se o horário de término do evento já passou.


import { BookOpen, CalendarDays, ChevronDown, ClipboardCheck, FileText } from "lucide-react";
import type { MouseEvent } from "react";

export type GuideDestination = "capacitacoes" | "historico" | "cronograma" | "relatorios";

export function UsageGuide({ onNavigate }: { onNavigate: (view: GuideDestination) => void }) {
  function follow(event: MouseEvent<HTMLAnchorElement>, view: GuideDestination) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(view);
  }

  return <div className="usage-guide">
    <section aria-labelledby="guide-steps">
      <h2 id="guide-steps">Tarefas do dia a dia</h2>
      <div className="guide-grid">
        <article className="panel guide-card">
          <BookOpen className="guide-icon" size={22} aria-hidden="true" />
          <h3>Cadastrar um tema</h3>
          <ol>
            <li>Em <strong>Capacitações</strong>, selecione <strong>Nova capacitação</strong>.</li>
            <li>Informe o nome do tema, a frequência, o público-alvo e o conteúdo programático. Depois, selecione <strong>Salvar</strong>.</li>
          </ol>
          <a className="button guide-link" href="#capacitacoes" onClick={event => follow(event, "capacitacoes")}>Abrir Capacitações</a>
        </article>
        <article className="panel guide-card">
          <ClipboardCheck className="guide-icon" size={22} aria-hidden="true" />
          <h3>Registrar um treinamento realizado</h3>
          <ol>
            <li>Em <strong>Histórico</strong>, selecione <strong>Registrar treinamento</strong>.</li>
            <li>Escolha o tema, confirme a situação <strong>Realizado</strong> e informe a data em que o treinamento ocorreu.</li>
            <li>Preencha os dados que tiver, como instrutor, participantes e carga horária. Selecione <strong>Salvar</strong>.</li>
          </ol>
          <a className="button guide-link" href="#historico" onClick={event => follow(event, "historico")}>Abrir Histórico</a>
        </article>
        <article className="panel guide-card">
          <CalendarDays className="guide-icon" size={22} aria-hidden="true" />
          <h3>Acompanhar os próximos prazos</h3>
          <ol>
            <li>Em <strong>Cronograma</strong>, filtre por <strong>Próximos 30 dias</strong> ou <strong>Em atraso</strong>.</li>
            <li>Use <strong>Agendar</strong> para confirmar uma data prevista. Quando a data chegar, use <strong>Registrar</strong> ou marque <strong>Não realizado</strong> e salve o registro.</li>
          </ol>
          <a className="button guide-link" href="#cronograma" onClick={event => follow(event, "cronograma")}>Abrir Cronograma</a>
        </article>
        <article className="panel guide-card">
          <FileText className="guide-icon" size={22} aria-hidden="true" />
          <h3>Gerar um relatório em PDF</h3>
          <ol>
            <li>Em <strong>Relatórios</strong>, escolha <strong>Treinamento específico</strong> ou <strong>Intervalo de datas</strong>.</li>
            <li>Selecione o treinamento ou preencha o intervalo e escolha <strong>Gerar PDF</strong>.</li>
            <li>Com o arquivo pronto, você pode baixá-lo, imprimi-lo ou usar <strong>Compartilhar PDF</strong> em dispositivos compatíveis.</li>
          </ol>
          <a className="button guide-link" href="#relatorios" onClick={event => follow(event, "relatorios")}>Abrir Relatórios</a>
        </article>
      </div>
    </section>
    <section aria-labelledby="guide-questions">
      <h2 id="guide-questions">Dúvidas frequentes</h2>
      <div className="panel guide-questions">
        <details>
          <summary>Como o site calcula a próxima data?<ChevronDown size={18} aria-hidden="true" /></summary>
          <p>O site soma a frequência à data da última realização. Por exemplo, se um tema bimestral foi realizado em 10 de outubro, a próxima previsão é 10 de dezembro, mesmo sem agendar essa data. Até a primeira realização, o site usa como referência a data mais antiga registrada em um agendamento ou como não realizada.</p>
        </details>
        <details>
          <summary>Por que uma capacitação está sem previsão?<ChevronDown size={18} aria-hidden="true" /></summary>
          <p>Abra os <strong>Detalhes</strong> da capacitação. Em <strong>Editar tema</strong>, confira se a frequência está preenchida. Para dar início ao cálculo, use <strong>Registrar realização</strong> se você já tem uma data, ou <strong>Agendar</strong> se for marcar o primeiro treinamento.</p>
        </details>
        <details>
          <summary>O que acontece ao marcar “Não realizado”?<ChevronDown size={18} aria-hidden="true" /></summary>
          <p>O registro aparece no <strong>Histórico</strong> como <strong>Não realizado</strong>. Se já houver algum treinamento realizado para aquele tema, a data da última realização continua sendo a referência das previsões.</p>
        </details>
        <details>
          <summary>Como corrijo um tema, um registro ou um agendamento?<ChevronDown size={18} aria-hidden="true" /></summary>
          <p>Para corrigir um tema, abra <strong>Detalhes</strong> em <strong>Capacitações</strong> e selecione <strong>Editar tema</strong>. Para corrigir uma realização ou falta, use <strong>Ver registro</strong> no <strong>Histórico</strong>. Para corrigir uma data agendada, use <strong>Editar agenda</strong> no <strong>Cronograma</strong>. Depois de corrigir, selecione <strong>Salvar</strong>.</p>
        </details>
      </div>
    </section>
  </div>;
}

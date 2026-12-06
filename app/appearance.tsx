import { Check } from "lucide-react";

export const appearances = {
  compacto: {
    name: "Painel compacto",
    description: "Verde-escuro, menu lateral e próximos prazos em destaque.",
    start: "inicio",
    startLabel: "visão geral",
  },
  agenda: {
    name: "Agenda em foco",
    description: "Tons de ameixa, menu superior e calendário mensal na abertura.",
    start: "cronograma",
    startLabel: "cronograma",
  },
  azul: {
    name: "Quadro de prazos",
    description: "Cartões em três colunas, dos treinamentos atrasados aos compromissos mais distantes.",
    start: "inicio",
    startLabel: "quadro de prazos",
  },
  terracota: {
    name: "Catálogo em cartões",
    description: "Abre na lista de temas em cartões com público-alvo, frequência e próxima data.",
    start: "capacitacoes",
    startLabel: "catálogo",
  },
  grafite: {
    name: "Linha do tempo",
    description: "Abre no histórico, com realizações e faltas agrupadas por mês em uma linha vertical.",
    start: "historico",
    startLabel: "linha do tempo",
  },
} as const;

const options = Object.keys(appearances) as Appearance[];
export type Appearance = keyof typeof appearances;
export const appearanceKey = "capacitacoes-uan.aparencia";

export function isAppearance(value: string | null): value is Appearance {
  return value !== null && Object.hasOwn(appearances, value);
}

export function AppearanceSettings({ value, onChange, onOpen }: {
  value: Appearance;
  onChange: (value: Appearance) => void;
  onOpen: () => void;
}) {
  return <section className="appearance-settings" aria-labelledby="appearance-title">
    <div className="appearance-heading">
      <div><h2 id="appearance-title">Aparência</h2>
        <p>Escolha a organização das telas e a página inicial. A preferência fica salva neste navegador.</p></div>
      <button className="button" onClick={onOpen}>Abrir {appearances[value].startLabel}</button>
    </div>
    <fieldset className="appearance-options">
      <legend className="sr-only">Layout do site</legend>
      {options.map(id => {
        const option = appearances[id];
        return <label key={id} className="appearance-option">
          <input type="radio" name="appearance" value={id} checked={value === id}
            onChange={() => onChange(id)} aria-labelledby={`appearance-${id}`}
            aria-describedby={`appearance-info-${id}`} />
          <span className="appearance-preview" data-appearance={id} aria-hidden="true">
            <span className="preview-menu"><i /><i /><i /><i /></span>
            <span className="preview-content">
              <span className="preview-heading"><i /><i /></span>
              {id === "azul" ? <span className="preview-board">
                <span><i /><i /></span><span><i /><i /><i /></span><span><i /></span>
              </span> : id === "terracota" ? <span className="preview-catalog">
                <i /><i /><i /><i />
              </span> : id === "grafite" ? <span className="preview-timeline">
                <span><i /></span><span><i /></span><span><i /></span>
              </span> : <>
                <span className="preview-tiles"><i /><i /><i /></span>
                <span className="preview-table"><i /><i /><i /></span>
              </>}
            </span>
          </span>
          <span className="appearance-option-text">
            <span className="appearance-option-title">
              <strong id={`appearance-${id}`}>{option.name}</strong>
              <span className="appearance-indicator" aria-hidden="true">{value === id && <Check size={13} />}</span>
            </span>
            <span id={`appearance-info-${id}`}>{option.description}</span>
          </span>
        </label>;
      })}
    </fieldset>
  </section>;
}

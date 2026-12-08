import { useState } from "react";
import { HelpCircle, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * PENDENTE DE APROVAÇÃO (Marcus / Roger - Ata 03/12/2026)
 * Texto explicativo obrigatório junto aos campos de última nota fiscal emitida e série.
 */
export function LastInvoiceNotice() {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed flex items-start gap-2 mb-3">
      <Info className="h-3.5 w-3.5 text-slate-500 mt-0.5 shrink-0" />
      <p className="min-w-0 break-words">
        Informe o número da última nota fiscal emitida e a série. Esses dados são obrigatórios: sem
        eles, a SEFAZ pode rejeitar as próximas notas por duplicidade ou divergência de chave.
      </p>
    </div>
  );
}

export type ConceptHelpItem = {
  title: string;
  shortTip: string;
  fullText: string;
  pendingApproval: true;
};

/**
 * RASCUNHOS PENDENTES DE APROVAÇÃO (Marcus / Roger - Ata 03/12/2026)
 * Nenhum texto abaixo é definitivo até validação na reunião de alinhamento.
 */
export const REFORMA_TRIB_HELP: Record<
  | "cst_cbs"
  | "cbs_ibs_nfse"
  | "c_class_trib"
  | "aliquota_cbs"
  | "aliquota_ibs_uf"
  | "aliquota_ibs_mun"
  | "diferimento_ibs"
  | "reducao_ibs"
  | "credito_presumido"
  | "percentual_credito_cbs"
  | "percentual_credito_ibs"
  | "codigo_indicador_operacao",
  ConceptHelpItem
> = {
  cst_cbs: {
    title: "CST CBS / IBS",
    shortTip: "Código de Situação Tributária da CBS e do IBS (LC 214/2025) aplicável à operação.",
    fullText:
      "Define o tratamento tributário da operação no padrão nacional (CBS/IBS), indicando se há tributação integral, alíquota zero, isenção, imunidade ou regime diferenciado conforme a LC 214/2025.",
    pendingApproval: true,
  },
  cbs_ibs_nfse: {
    title: "Enquadramento CBS / IBS da NFS-e",
    shortTip: "Enquadramento tributário do serviço para CBS e IBS no padrão nacional da NFS-e.",
    fullText:
      "Indica como o serviço prestado será classificado na apuração da CBS (federal) e do IBS (estadual/municipal) segundo a Lei Complementar nº 214/2025.",
    pendingApproval: true,
  },
  c_class_trib: {
    title: "Classificação Tributária (cClassTrib)",
    shortTip:
      "Código da tabela nacional que detalha a regra de tributação de CBS/IBS do item ou serviço.",
    fullText:
      "Código complementar ao CST CBS/IBS que identifica a hipótese específica de tributação, redução de alíquota ou benefício previsto na LC 214/2025.",
    pendingApproval: true,
  },
  aliquota_cbs: {
    title: "Alíquota CBS (%)",
    shortTip: "Percentual da Contribuição sobre Bens e Serviços (tributo federal) aplicável.",
    fullText:
      "Alíquota incidente sobre a base de cálculo da CBS (contribuição federal que substitui PIS/COFINS na transição da Reforma Tributária).",
    pendingApproval: true,
  },
  aliquota_ibs_uf: {
    title: "Alíquota IBS UF (%)",
    shortTip: "Percentual do Imposto sobre Bens e Serviços referente ao Estado (UF).",
    fullText:
      "Parcela estadual do IBS aplicável à operação, conforme tabela vigente da UF de destino/operação na transição tributária.",
    pendingApproval: true,
  },
  aliquota_ibs_mun: {
    title: "Alíquota IBS Município (%)",
    shortTip: "Percentual do Imposto sobre Bens e Serviços referente ao Município.",
    fullText:
      "Parcela municipal do IBS aplicável à operação, conforme alíquota definida para o município.",
    pendingApproval: true,
  },
  diferimento_ibs: {
    title: "Diferimento IBS (%)",
    shortTip: "Percentual do IBS cujo recolhimento é postergado para etapa posterior da cadeia.",
    fullText:
      "Indica o percentual do IBS diferido quando a legislação autoriza o adiamento do pagamento do imposto para outro momento ou contribuinte.",
    pendingApproval: true,
  },
  reducao_ibs: {
    title: "Redução IBS (%)",
    shortTip:
      "Percentual de redução aplicado sobre a alíquota padrão do IBS conforme benefício legal.",
    fullText:
      "Informe o percentual de redução previsto na LC 214/2025 para operações com alíquota reduzida (ex.: 30%, 60% ou 100%). Use 0 quando não houver redução.",
    pendingApproval: true,
  },
  credito_presumido: {
    title: "Crédito Presumido (CBS / IBS) — LC 214/2025",
    shortTip: "Hipóteses legais em que a empresa tem direito a crédito presumido de CBS/IBS.",
    fullText:
      "Marque apenas se a operação se enquadrar em alguma das 13 hipóteses previstas na LC 214/2025 (como produtor rural não contribuinte, resíduos recicláveis, transporte autônomo, entre outras). Se não se aplicar, deixe desmarcado.",
    pendingApproval: true,
  },
  percentual_credito_cbs: {
    title: "Percentual Crédito Presumido CBS (%)",
    shortTip: "Percentual de crédito presumido aplicável à CBS quando habilitado.",
    fullText:
      "Percentual utilizado para calcular o valor do crédito presumido de CBS nas hipóteses selecionadas acima.",
    pendingApproval: true,
  },
  percentual_credito_ibs: {
    title: "Percentual Crédito Presumido IBS (%)",
    shortTip: "Percentual de crédito presumido aplicável ao IBS quando habilitado.",
    fullText:
      "Percentual utilizado para calcular o valor do crédito presumido de IBS nas hipóteses selecionadas acima.",
    pendingApproval: true,
  },
  codigo_indicador_operacao: {
    title: "Código Indicador da Operação de Fornecimento",
    shortTip:
      "Código que identifica o tipo de operação de fornecimento exigido no layout nacional.",
    fullText:
      "Código indicador exigido no leiaute da nota fiscal para classificar a natureza da operação de fornecimento conforme tabela técnica da SEFAZ / NFS-e Nacional.",
    pendingApproval: true,
  },
};

export function ConceptHelpButton({
  item,
  open,
  onToggle,
}: {
  item: ConceptHelpItem;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 hover:underline font-normal cursor-pointer shrink-0"
            aria-label={`Ajuda sobre ${item.title}`}
            aria-expanded={open}
          >
            <HelpCircle className="h-3.5 w-3.5 text-slate-400" />
            <span>Ajuda</span>
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs leading-relaxed">
          <p>{item.shortTip}</p>
          <p className="text-[10px] opacity-75 mt-1">(Rascunho — clique para ver detalhes)</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function ConceptHelpPanel({
  item,
  open,
  onClose,
}: {
  item: ConceptHelpItem;
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="region"
      aria-label={`Ajuda sobre ${item.title}`}
      className="rounded-lg border border-slate-200 bg-slate-50/90 p-3 text-xs text-slate-600 space-y-1.5 mt-1.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-slate-800">{item.title}</span>
          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 font-medium">
            Pendente de aprovação
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-500 hover:text-slate-800 text-xs underline cursor-pointer"
        >
          Fechar
        </button>
      </div>
      <p className="leading-relaxed break-words">{item.fullText}</p>
    </div>
  );
}

export function ConceptHelpFieldWrapper({
  item,
  children,
}: {
  item: ConceptHelpItem;
  children: (helpTrigger: React.ReactNode) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-w-0 space-y-1">
      {children(<ConceptHelpButton item={item} open={open} onToggle={() => setOpen((v) => !v)} />)}
      <ConceptHelpPanel item={item} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

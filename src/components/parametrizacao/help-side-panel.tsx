import { useEffect, useState } from "react";
import { BookOpen, ChevronRight, HelpCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

/**
 * PAINEL DE AJUDA LATERAL — RASCUNHOS PENDENTES DE APROVAÇÃO (Marcus / Roger)
 * Nenhum texto abaixo é definitivo até validação. O painel é somente exibição:
 * não cria campo, não altera validação, não trava botão e não entra no pacote enviado.
 */

export type HelpModule = "nfe" | "mdfe" | "nfse" | "cte" | "boleto";

export type HelpEntry = {
  title: string;
  paraQue: string;
  porQue: string;
  ondeAchar: string;
  exemplo: string;
  erroComum: string;
  /** Conceito em linguagem simples (ex.: crédito presumido, CSOSN, CFOP). */
  conceito?: string;
  /** Onde o conteúdo preenchido aparece depois (ex.: tela final). */
  ondeAparece?: string;
  /** Roteiro curto de preenchimento. */
  checklist?: string[];
};

export type HelpContext = { regime?: string };

const CREDITO_PRESUMIDO_CONCEITO =
  "Crédito presumido é um “desconto” de imposto que a lei permite em algumas compras, mesmo quando o fornecedor não cobrou o imposto na nota. Exemplo de quando se aplica: a empresa compra de um produtor rural que não é contribuinte — uma das hipóteses da LC 214/2025.";

const REFORMA_BASE: Omit<HelpEntry, "title" | "exemplo"> = {
  paraQue:
    "Definir como o documento vai tratar os novos tributos da Reforma Tributária: a CBS (federal) e o IBS (estados e municípios), criados pela LC 214/2025.",
  porQue:
    "Esses códigos e percentuais saem em cada documento emitido. Se estiverem errados, o imposto informado fica errado em todas as emissões.",
  ondeAchar:
    "Com o contador responsável, a partir da atividade da empresa e das tabelas oficiais de CST e cClassTrib da Reforma. Use o botão “Ajuda” ao lado de cada campo para ver o significado.",
  erroComum:
    "Marcar uma hipótese de crédito presumido “por precaução”. Só marque se a operação se encaixar exatamente em uma das hipóteses; se não se aplica, deixe desmarcado.",
  conceito: CREDITO_PRESUMIDO_CONCEITO,
};

function regrasFiscaisEntry(regime?: string): HelpEntry {
  const normal = regime === "normal";
  return {
    title: "Regras fiscais (CSOSN / CST e CFOP)",
    paraQue:
      "Criar uma regra para cada tipo de operação (venda dentro do estado, venda para outro estado, devolução…). Cada regra diz quais códigos a nota vai usar.",
    porQue:
      "São esses códigos que informam à SEFAZ como o ICMS, o PIS e a COFINS são tratados em cada venda. Código errado gera imposto errado ou rejeição da nota.",
    conceito: normal
      ? "CST de ICMS: código que diz como o ICMS é tratado na venda (tributado, isento, com redução…). CFOP: código de 4 dígitos que diz o tipo da operação — começa com 5 dentro do estado e com 6 para outro estado."
      : "CSOSN: código que diz como o ICMS é tratado numa empresa do Simples Nacional (no Simples usa-se CSOSN, não CST de ICMS). CFOP: código de 4 dígitos que diz o tipo da operação — começa com 5 dentro do estado e com 6 para outro estado.",
    ondeAchar:
      "Numa nota de venda recente da empresa (XML ou DANFE mostram CSOSN/CST e CFOP de cada item) e com o contador responsável.",
    exemplo: normal
      ? "Regime Normal, venda tributada de mercadoria de terceiros: CST ICMS 00, CFOP 5102 (no estado) e 6102 (outro estado). (Exemplo fictício — confirme com o contador.)"
      : `${regime ? "Simples Nacional (escolhido na aba 2)" : "Exemplo para Simples Nacional — escolha o regime na aba 2"}, venda de mercadoria comprada de terceiros: CSOSN 102, CFOP 5102 (no estado) e 6102 (outro estado), CST PIS e COFINS 49. (Exemplo fictício — confirme com o contador.)`,
    erroComum: normal
      ? "Usar CFOP começando com 5 para cliente de outro estado (o certo começa com 6), ou copiar o CSOSN de uma empresa do Simples."
      : "Usar CST de ICMS numa empresa do Simples (o certo é CSOSN), ou CFOP começando com 5 para cliente de outro estado (o certo começa com 6).",
  };
}

function veiculoEntry(doc: "MDF-e" | "CT-e"): HelpEntry {
  return {
    title: `Veículo (${doc})`,
    paraQue: `Identificar o veículo que faz o transporte: placa, RENAVAM, RNTRC, UF da placa, tipo de rodado e de carroceria.`,
    porQue: `O ${doc} identifica o veículo da operação. Dados divergentes do documento do veículo podem causar rejeição ou problema em fiscalização na estrada.`,
    ondeAchar:
      "Placa, RENAVAM e UF: no documento do veículo (CRLV). RNTRC: no cadastro do transportador na ANTT.",
    exemplo: "Placa ABC1D23, UF da placa SP, rodado Truck, carroceria Baú. (Valores fictícios.)",
    erroComum:
      "Informar a UF onde a empresa fica em vez da UF da placa, ou digitar a placa com letra e número trocados.",
  };
}

function propriedadeEntry(doc: "MDF-e" | "CT-e"): HelpEntry {
  return {
    title: `Propriedade & Tipo (${doc})`,
    paraQue:
      "Dizer se o veículo é da própria empresa ou de terceiros e, se for de terceiros, quem é o proprietário.",
    porQue: `Quando o veículo é de terceiros, o ${doc} precisa identificar o proprietário corretamente.`,
    ondeAchar:
      "Nome e CPF/CNPJ do proprietário: no CRLV do veículo. Endereço: no cadastro do proprietário ou contrato de agregamento/locação.",
    exemplo:
      "Veículo de terceiros — Proprietário: Transportes Exemplo Ltda, CNPJ fictício. (Dados fictícios.)",
    erroComum:
      "Marcar “Próprio” para um veículo alugado ou de agregado — nesse caso o veículo é de terceiros.",
  };
}

function numeracaoEntry(doc: "MDF-e" | "CT-e"): HelpEntry {
  return {
    title: `Numeração do ${doc}`,
    paraQue: `Informar o número e a série do último ${doc} autorizado e as chaves de acesso dos últimos documentos vinculados.`,
    porQue: `O sistema continua a numeração a partir daí. Repetir um número já autorizado faz a SEFAZ rejeitar o novo ${doc} por duplicidade.`,
    ondeAchar: `No emissor atual: abra a lista de ${doc} e pegue o último com situação “Autorizado”. As chaves de acesso (44 dígitos) estão no XML e no documento impresso de cada nota.`,
    exemplo: `Último ${doc} nº 87, série 1; uma chave de 44 dígitos por linha. (Valores fictícios.)`,
    erroComum:
      "Informar o próximo número em vez do último, ou colar a chave de acesso com espaços ou faltando dígitos (são 44).",
  };
}

const NFE: Record<string, HelpEntry | ((ctx: HelpContext) => HelpEntry)> = {
  cadastrais: {
    title: "Numeração da NF-e",
    paraQue:
      "Informar o número e a série da última NF-e que a empresa emitiu e que foi autorizada pela SEFAZ.",
    porQue:
      "O sistema continua a numeração a partir dessa nota. Se o número repetir uma nota já autorizada, a SEFAZ rejeita a nova nota por duplicidade.",
    ondeAchar:
      "No emissor fiscal que a empresa usa hoje: na lista de notas, pegue a última NF-e com situação “Autorizada”. O número e a série também aparecem no XML e no DANFE dessa nota.",
    exemplo: "Última NF-e autorizada nº 1520, série 1 → informe 1520 e 1. (Valores fictícios.)",
    erroComum:
      "Informar o número da próxima nota (1521) em vez da última, ou trocar a série (por exemplo, usar a série de testes/homologação).",
  },
  regime: {
    title: "Regime tributário",
    paraQue:
      "Dizer em qual regime a empresa está: Simples Nacional, MEI ou Regime Normal (Lucro Presumido ou Lucro Real).",
    porQue:
      "O regime decide quais campos aparecem nas próximas abas: no Simples e no MEI usa-se CSOSN; no Regime Normal, CST de ICMS.",
    ondeAchar:
      "Com a contabilidade da empresa. A opção pelo Simples Nacional pode ser conferida na consulta de optantes do Portal do Simples Nacional, pelo CNPJ.",
    exemplo:
      "Comércio optante pelo Simples Nacional → marque “Simples Nacional”. (Exemplo fictício.)",
    erroComum:
      "Confundir porte com regime: uma ME ou EPP pode estar no Lucro Presumido. Vale o regime de tributação, não o tamanho da empresa.",
  },
  reforma: {
    ...REFORMA_BASE,
    title: "Qualificação tributária (CBS / IBS) e crédito presumido",
    exemplo:
      "CST CBS/IBS 000 (Tributação integral), Redução IBS 0,00%, crédito presumido desmarcado quando a empresa não se enquadra em nenhuma hipótese. (Valores fictícios.)",
  },
  regras: (ctx) => regrasFiscaisEntry(ctx.regime),
  nfce: {
    title: "NFC-e (cupom fiscal eletrônico)",
    paraQue:
      "Configurar a NFC-e, usada nas vendas ao consumidor final no balcão ou no caixa (PDV).",
    porQue:
      "Sem o CSC e o ID do Token corretos, a NFC-e não é autorizada e o QR Code do cupom não funciona.",
    ondeAchar:
      "CSC e ID do Token: gerados no portal da SEFAZ do estado da empresa. Número e série: no sistema de caixa atual, no último cupom autorizado.",
    exemplo:
      "ID do Token 000001, série 1, última NFC-e 350, CSOSN 102, CFOP 5102. (Valores fictícios.)",
    erroComum:
      "Usar o CSC do ambiente de testes (homologação) no ambiente de produção, ou o contrário.",
  },
  final: {
    title: "Final — considerações e assinatura",
    paraQue:
      "Registrar observações para a equipe Certifica+ e assinar o envio no Termo de Responsabilidade.",
    porQue:
      "As considerações explicam exceções do cliente. A assinatura registra quem revisou: nome, CPF, data/hora e IP.",
    ondeAchar:
      "As observações vêm do seu conhecimento do cliente. Para assinar, use seu nome completo e o seu CPF (do profissional responsável).",
    exemplo:
      "“Cliente vende só no varejo; devoluções são raras.” Assinatura: nome e sobrenome + CPF válido. (Exemplo fictício.)",
    erroComum:
      "Digitar o CPF com um dígito errado — o botão “Assinar e Enviar” só é liberado com CPF válido.",
    ondeAparece:
      "As considerações aparecem na tela final, no bloco “Considerações Finais” (linha NF-e), e no comprovante em PDF.",
  },
};

const MDFE: Record<string, HelpEntry> = {
  numeracao: numeracaoEntry("MDF-e"),
  veiculo: {
    ...veiculoEntry("MDF-e"),
    paraQue:
      "Identificar o veículo e o transportador: placa, RENAVAM, RNTRC, UF, rodado, carroceria e, quando houver autônomo (TAC), os dados do CIOT e do pagamento do frete.",
  },
  propriedade: {
    ...propriedadeEntry("MDF-e"),
    paraQue:
      "Dizer se o veículo é próprio ou de terceiros, quem é o proprietário e quem é o motorista.",
  },
  seguro: {
    title: "Seguro · Final — considerações finais e observações",
    paraQue:
      "Informar seguradora e apólice (opcional), os CFOPs da operação, as chaves referenciadas e as considerações finais: observações livres sobre a operação de transporte para a equipe Certifica+.",
    porQue:
      "As observações registram o que não cabe nos campos (rotas fixas, exceções, combinados com o embarcador) e evitam retrabalho na configuração.",
    ondeAchar:
      "Seguradora e apólice: na apólice de seguro de carga. As observações vêm do seu conhecimento da operação do cliente.",
    exemplo:
      "“Rotas fixas São Paulo–Campinas; seguro de carga contratado pelo embarcador.” (Exemplo fictício.)",
    erroComum:
      "Colocar nas observações um dado que tem campo próprio (placa, apólice, chave de acesso). Observação é para exceções — os dados vão no campo certo.",
    ondeAparece:
      "Na tela final, as considerações do MDF-e aparecem no bloco “Considerações Finais” (linha MDF-e) e também no “Resumo MDF-e”.",
  },
};

const NFSE: Record<string, HelpEntry> = {
  reforma: {
    ...REFORMA_BASE,
    title: "Qualificação tributária (CBS / IBS) da NFS-e e crédito presumido",
    exemplo:
      "Enquadramento CBS/IBS de tributação integral, Redução IBS 0,00%, código de tributação do município conforme a prefeitura. (Valores fictícios.)",
  },
  codigos: {
    title: "Numeração & Códigos da NFS-e",
    paraQue:
      "Informar a última NFS-e/RPS emitida e a série, e os códigos que descrevem o serviço: NBS, CNAE, item da lista de serviço e código de tributação nacional.",
    porQue:
      "A numeração evita duplicidade. Os códigos dizem à prefeitura e ao ambiente nacional que serviço foi prestado — e isso define o ISS.",
    ondeAchar:
      "Numeração: no portal da prefeitura ou no emissor nacional, na última nota emitida. CNAE: no Cartão CNPJ. Item da lista: no cadastro da empresa na prefeitura ou com o contador.",
    exemplo: "Última NFS-e 210, série 1, CNAE 6201-5/01. (Valores fictícios.)",
    erroComum:
      "Usar um item da lista de serviço que não corresponde ao serviço realmente prestado, ou um CNAE secundário no lugar do principal.",
  },
  aliquotas: {
    title: "Alíquotas & ISS",
    paraQue:
      "Informar a alíquota do ISS e os percentuais do valor aproximado dos tributos (Lei da Transparência).",
    porQue:
      "A alíquota do ISS define o imposto municipal da nota. Os percentuais aproximados aparecem na nota para informar o tomador.",
    ondeAchar:
      "Alíquota do ISS: na legislação do município ou com o contador. Valor aproximado dos tributos: na tabela do IBPT para o código do serviço.",
    exemplo:
      "ISS 2,00%; tributos aproximados Nacional 13,45%, Municipal 2,00%. (Valores fictícios.)",
    erroComum: "Usar a alíquota de outro município ou de outro serviço.",
  },
  enquadramento: {
    title: "Regime & Enquadramento",
    paraQue:
      "Definir como o ISS é tratado: natureza da operação, tipo de tributação, exigibilidade, regime especial e situação tributária.",
    porQue:
      "Essas escolhas dizem se o ISS é devido, retido pelo tomador ou isento — um erro aqui muda quem paga o imposto.",
    ondeAchar: "Nas regras da prefeitura do município e com o contador responsável.",
    exemplo:
      "Natureza: tributação no município; exigibilidade: exigível; sem regime especial. (Exemplo fictício.)",
    erroComum: "Marcar ISS retido quando o tomador não faz a retenção, ou o contrário.",
  },
  final: {
    title: "NFS-e — aba 5: preenchimento e considerações finais",
    paraQue:
      "Última etapa da NFS-e: revisar as abas 1 a 4 e registrar o que for particular do município (regras de retenção, prazos, exceções). Depois, assinar o Termo de Responsabilidade abaixo.",
    porQue:
      "As observações orientam a equipe Certifica+ em regras municipais que não têm campo próprio.",
    ondeAchar:
      "Nas regras da prefeitura e no seu conhecimento do cliente. Para a assinatura: seu nome completo e o seu CPF.",
    exemplo:
      "“Prefeitura exige retenção de ISS para tomadores órgãos públicos.” (Exemplo fictício.)",
    erroComum:
      "Deixar campo obrigatório vazio nas abas anteriores — o envio aponta a aba que falta.",
    checklist: [
      "1 · Reforma: CBS/IBS e código de tributação do município.",
      "2 · Numeração & Códigos: última NFS-e/RPS, série, NBS, CNAE e item da lista.",
      "3 · Alíquotas & ISS: alíquota do ISS e tributos aproximados.",
      "4 · Regime & Enquadramento: natureza, exigibilidade e situação tributária.",
      "5 · Final: observações e assinatura (nome + CPF).",
    ],
    ondeAparece:
      "As considerações aparecem na tela final, no bloco “Considerações Finais” (linha NFS-e).",
  },
};

const CTE: Record<string, HelpEntry> = {
  numeracao: numeracaoEntry("CT-e"),
  reforma: {
    ...REFORMA_BASE,
    title: "Qualificação tributária (CBS / IBS) do CT-e e crédito presumido",
    exemplo:
      "CST CBS/IBS 000 (Tributação integral), Redução IBS 0,00%, crédito presumido desmarcado quando não se aplica. (Valores fictícios.)",
  },
  veiculo: veiculoEntry("CT-e"),
  propriedade: propriedadeEntry("CT-e"),
  tributacao: {
    title: "Tributação ICMS do transporte",
    paraQue:
      "Definir o regime da transportadora, quem é o tomador do serviço, os CFOPs de prestação e o ICMS do transporte; e registrar considerações.",
    porQue:
      "O ICMS do frete depende de quem contrata o transporte e de onde ele acontece. Código errado gera imposto errado ou rejeição do CT-e.",
    ondeAchar: "Num CT-e recente da transportadora (XML ou DACTE) e com o contador responsável.",
    exemplo:
      "Tomador contribuinte; CFOP de prestação começando com 5 dentro do estado e com 6 para outro estado. (Exemplo fictício — confirme com o contador.)",
    erroComum:
      "Usar o mesmo CFOP para tomador contribuinte e não contribuinte, ou CFOP de dentro do estado para transporte interestadual.",
    ondeAparece:
      "As considerações desta aba aparecem na tela final, no bloco “Considerações Finais” (linha CT-e).",
  },
  final: {
    title: "Final — revisão do CT-e",
    paraQue:
      "Conferir as abas anteriores do CT-e antes de assinar. Os dados são salvos automaticamente.",
    porQue:
      "Depois da assinatura o formulário é travado; a revisão evita enviar numeração, veículo ou tributação incompletos.",
    ondeAchar:
      "Volte a cada aba pelo número no topo. Para assinar, use seu nome completo e o seu CPF no Termo de Responsabilidade.",
    exemplo:
      "Numeração conferida, veículo e proprietário preenchidos, CFOP e CST do tomador revisados → assinar. (Exemplo fictício.)",
    erroComum:
      "Assinar sem revisar a aba Tributação ICMS — é onde ficam os códigos que definem o imposto do frete.",
    checklist: [
      "1 · Numeração CT-e: último número, série e chaves referenciadas.",
      "2 · Reforma: CST CBS/IBS e percentuais.",
      "3 · Veículo: placa, RENAVAM, RNTRC e UF.",
      "4 · Propriedade & Tipo: próprio ou de terceiros.",
      "5 · Tributação ICMS: tomador, CFOP, CST e considerações.",
    ],
  },
};

const BOLETO: HelpEntry = {
  title: "Boleto — dados de cobrança",
  paraQue:
    "Configurar a emissão de boletos: banco, agência, conta, convênio, carteira, padrão CNAB, último nosso número e regras de multa e juros.",
  porQue:
    "Sem esses dados corretos o banco não registra os boletos, e o arquivo de remessa/retorno não é aceito.",
  ondeAchar:
    "No contrato de cobrança com o banco, no internet banking da empresa ou com o gerente da conta.",
  exemplo:
    "Agência 0001, conta 12345-6, carteira 1, CNAB 240, último nosso número 1000. (Valores fictícios.)",
  erroComum:
    "Informar um “último nosso número” menor que o já usado — o banco recusa boletos com número repetido.",
};

const FALLBACK: HelpEntry = {
  title: "Ajuda desta etapa",
  paraQue: "Preencha os campos desta aba com os dados do cliente.",
  porQue: "Os dados são usados para configurar a emissão dos documentos fiscais.",
  ondeAchar: "No emissor atual da empresa e com o contador responsável.",
  exemplo: "Use os botões “Ajuda” ao lado dos campos para ver exemplos.",
  erroComum: "Pular campos marcados com * (obrigatórios).",
};

export function getHelpEntry(module: HelpModule, tab: string, ctx: HelpContext = {}): HelpEntry {
  if (module === "boleto") return BOLETO;
  const map = module === "nfe" ? NFE : module === "mdfe" ? MDFE : module === "nfse" ? NFSE : CTE;
  const item = map[tab];
  if (!item) return FALLBACK;
  return typeof item === "function" ? item(ctx) : item;
}

function PendingApprovalBadge() {
  return (
    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 font-medium">
      Pendente de aprovação
    </span>
  );
}

function HelpBlock({
  n,
  label,
  children,
}: {
  n: number;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-0.5">
      <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
        <span className="h-4 w-4 rounded-full bg-primary/10 text-primary text-[10px] font-semibold flex items-center justify-center shrink-0">
          {n}
        </span>
        {label}
      </p>
      <div className="text-xs text-slate-600 leading-relaxed break-words pl-[22px]">{children}</div>
    </div>
  );
}

export function HelpPanelBody({ entry }: { entry: HelpEntry }) {
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <p className="font-medium text-sm text-slate-800 leading-snug">{entry.title}</p>
        <PendingApprovalBadge />
      </div>
      {entry.conceito && (
        <p className="rounded-md bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs text-slate-700 leading-relaxed break-words">
          <strong className="font-medium">Em poucas palavras:</strong> {entry.conceito}
        </p>
      )}
      <HelpBlock n={1} label="Para que serve">
        {entry.paraQue}
      </HelpBlock>
      <HelpBlock n={2} label="Por que importa">
        {entry.porQue}
      </HelpBlock>
      <HelpBlock n={3} label="Onde encontrar">
        {entry.ondeAchar}
      </HelpBlock>
      <HelpBlock n={4} label="Exemplo preenchido">
        {entry.exemplo}
      </HelpBlock>
      <HelpBlock n={5} label="Erro mais comum">
        {entry.erroComum}
      </HelpBlock>
      {entry.checklist && (
        <div className="rounded-md border border-slate-200 px-2.5 py-2 space-y-1">
          <p className="text-[11px] font-semibold text-slate-700">Roteiro de preenchimento</p>
          <ul className="text-xs text-slate-600 space-y-0.5 leading-relaxed">
            {entry.checklist.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {entry.ondeAparece && (
        <p className="text-xs text-slate-600 leading-relaxed break-words border-t border-slate-100 pt-2">
          <strong className="font-medium text-slate-700">Onde aparece depois:</strong>{" "}
          {entry.ondeAparece}
        </p>
      )}
    </div>
  );
}

const COLLAPSE_KEY = "sc-help-panel-collapsed";

/** Painel lateral fixo (telas ≥ 1280px). Recolhível. Somente exibição. */
export function HelpSideRail({ entry }: { entry: HelpEntry }) {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* armazenamento indisponível: mantém aberto */
    }
  }, []);
  const toggle = (v: boolean) => {
    setCollapsed(v);
    try {
      window.localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
    } catch {
      /* armazenamento indisponível */
    }
  };

  if (collapsed) {
    return (
      <aside
        aria-label="Ajuda da etapa (recolhida)"
        className="hidden xl:block shrink-0 pt-10 sticky top-0"
      >
        <button
          type="button"
          onClick={() => toggle(false)}
          aria-expanded={false}
          aria-label="Abrir painel de ajuda"
          className="flex flex-col items-center gap-2 rounded-xl border bg-card px-2 py-3 shadow-sm text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
        >
          <HelpCircle className="h-4 w-4" />
          <span className="text-[11px] font-medium [writing-mode:vertical-rl]">Ajuda</span>
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Ajuda da etapa"
      className="hidden xl:block w-72 shrink-0 pt-10 sticky top-0 self-start"
    >
      <div className="rounded-2xl border bg-card shadow-sm max-h-[calc(100vh-9rem)] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b sticky top-0 bg-card rounded-t-2xl">
          <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-primary" /> Como preencher esta etapa
          </p>
          <button
            type="button"
            onClick={() => toggle(true)}
            aria-expanded
            aria-label="Recolher painel de ajuda"
            className="h-6 w-6 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">
          <HelpPanelBody entry={entry} />
        </div>
      </div>
    </aside>
  );
}

/** Botão “?” para telas < 1280px: abre o mesmo conteúdo numa gaveta. Somente exibição. */
export function HelpMobileTrigger({ entry }: { entry: HelpEntry }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1.5 xl:hidden"
        aria-label="Abrir ajuda desta etapa"
      >
        <HelpCircle className="h-3.5 w-3.5" />?
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto p-4 xl:hidden">
          <SheetHeader className="text-left">
            <SheetTitle className="text-sm flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-primary" /> Como preencher esta etapa
            </SheetTitle>
            <SheetDescription className="text-xs">
              Ajuda de leitura — não altera o formulário.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-3">
            <HelpPanelBody entry={entry} />
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              className="gap-1.5"
            >
              <X className="h-3.5 w-3.5" /> Fechar ajuda
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
